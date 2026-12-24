// Strava disconnect on the back end, through the connections function: a member with more than a year of Strava
// workouts (600, some read through Health Connect, some with no cardio row) disconnects, and none of the Strava
// connection's data is left. Once through Strava's deauthorise webhook (the event is posted here, as Strava would; the
// function's checks with Strava go to the fake Strava for test accounts, which refuses these "revoked" tokens, and the
// second refusal comes from the sweep, see confirmRemoval), once through Disconnect in the app (no tokens are held, so
// nothing is revoked at Strava). Then the
// same for 0, 1, 30, 600 and 2,500 workouts with none, some or all read through Health Connect, two deauthorise events
// at once, a removal stopped part-way and retried, and a member whose data must not be touched. Run by test:functions,
// with its own members, deleted at the end. Every id-list read here is a page at a time, and never sends the ids back,
// so the test itself stays clear of the URL limit it is checking.
//
// The removal may carry on after the webhook answers, and it deletes the data first and the connection last. So the
// data is read only once the connection is gone: read before that, it is a picture of a removal still running.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { TEST_DATA } from "@4core/core/moderation";
import { functionsFetch } from "./local-functions";

type Check = (name: string, pass: boolean, detail?: unknown) => void;

const STRAVA_WORKOUTS = 600;
const VIA_HC = 30;
const NO_CARDIO = 20;
/** What the connections function writes on the Strava connection while a removal Strava asked for is under way. */
const DEAUTHORISED = "deauthorised";
const DEAUTHORISE_REFUSED = "deauthorise_refused";

async function every<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const { data, error } = await page(out.length, out.length + 999);
    if (error) throw new Error(error.message);
    if (!data?.length) return out;
    out.push(...data);
  }
}

type Shape = { workouts: number; viaHc: number; noCardio: number; orphans: boolean };

/** Our Strava subscription id where the run has one (the local stack makes one up), as Strava sends it. */
export const subscription = (): { subscription_id?: number } => {
  const id = process.env["STRAVA_SUBSCRIPTION_ID"];
  return id ? { subscription_id: Number(id) } : {};
};

export async function stravaDisconnectChecks(url: string, publishable: string, admin: SupabaseClient, check: Check): Promise<void> {
  const run = Date.now().toString(36);
  const users: string[] = [];

  const member = async (label: string) => {
    const email = `fn-strava-${label}-${run}@example.com`;
    const password = `Fn-${run}-${crypto.randomUUID()}`;
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: label, date_of_birth: "1990-01-01" } });
    if (error) throw error;
    users.push(data.user.id);
    const client = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: functionsFetch } });
    const { error: e } = await client.auth.signInWithPassword({ email, password });
    if (e) throw e;
    return { id: data.user.id, client };
  };

  const insert = async (table: string, rows: Array<Record<string, unknown>>) => {
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await admin.from(table).insert(rows.slice(i, i + 500));
      if (error) throw new Error(`${table}: ${error.message}`);
    }
  };

  /**
   * `workouts` Strava workouts, one a day, the first `viaHc` read through Health Connect, the last `noCardio` with no
   * cardio row, plus the member's own run and a Google Health walk. Always one Strava cardio row with no workout; with
   * `orphans`, also one read through Health Connect with no workout (that one belongs to Health Connect and stays).
   */
  const seed = async (userId: string, athlete: string, shape: Shape, tokens: boolean) => {
    const day = (i: number) => new Date(Date.UTC(2020, 0, 1) + i * 86_400_000).toISOString().slice(0, 10);
    const workouts = Array.from({ length: shape.workouts }, (_, i) => ({ id: crypto.randomUUID(), user_id: userId, programme_id: "imported", day_id: "imported", title: `Strava run ${i}`, performed_on: day(i), imported_from: "Strava", finished_at: `${day(i)}T08:00:00Z` }));
    const own = { id: crypto.randomUUID(), user_id: userId, programme_id: "p", day_id: "d", title: "Own run", performed_on: day(1), imported_from: null, finished_at: `${day(1)}T09:00:00Z` };
    const google = { id: crypto.randomUUID(), user_id: userId, programme_id: "imported", day_id: "imported", title: "Google Health walk", performed_on: day(2), imported_from: "Google Health", finished_at: `${day(2)}T10:00:00Z` };
    await insert("workouts", [...workouts, own, google]);
    const cardio: Array<Record<string, unknown>> = workouts.slice(0, shape.workouts - shape.noCardio).map((w, i) => ({
      user_id: userId, workout_id: w.id, performed_on: w.performed_on, duration_sec: 1800, tracking_type: "cardio", activity: "run", source: "Strava",
      external_id: i < shape.viaHc ? `hc:s${i}` : String(9_000_000 + i),
    }));
    cardio.push(
      { user_id: userId, workout_id: own.id, performed_on: own.performed_on, duration_sec: 1800, tracking_type: "cardio", activity: "run", source: "GPS", external_id: null },
      { user_id: userId, workout_id: google.id, performed_on: google.performed_on, duration_sec: 1800, tracking_type: "cardio", activity: "walk", source: "Google Health", external_id: "g1" },
      // A Strava cardio row whose workout is already gone.
      { user_id: userId, workout_id: null, performed_on: day(3), duration_sec: 600, tracking_type: "cardio", activity: "run", source: "Strava", external_id: "8000001" },
    );
    if (shape.orphans) cardio.push({ user_id: userId, workout_id: null, performed_on: day(4), duration_sec: 600, tracking_type: "cardio", activity: "run", source: "Strava", external_id: "hc:orphan" });
    await insert("cardio_sessions", cardio);
    const conn = await admin.from("health_connections").insert({ user_id: userId, provider: "strava", status: "connected", external_user_id: athlete, connected_at: new Date().toISOString() });
    if (conn.error) throw new Error(conn.error.message);
    if (tokens) {
      // The fake Strava (test accounts) refuses "revoked" tokens as Strava refuses a removed grant, so the webhook's
      // check with Strava confirms these removals (strava-deauthorise.ts covers tokens that still work).
      // Unmarked, as a refresh of ours leaves them once it has cleared the mark (a new row would start marked).
      const t = await admin.from("health_tokens").insert({ user_id: userId, provider: "strava", access_token: `revoked-${run}`, refresh_token: `revoked-${run}`, refresh_unsure_at: null });
      if (t.error) throw new Error(t.error.message);
    }
    return { own: own.id, google: google.id, viaHc: new Set<string>(workouts.slice(0, shape.viaHc).map((w) => w.id)), strava: workouts.map((w): string => w.id) };
  };

  const left = async (userId: string) => {
    // The connection and tokens first: everything read after them is at least as late.
    const tokens = (await admin.from("health_tokens").select("provider").eq("user_id", userId)).data ?? [];
    const conns = (await admin.from("health_connections").select("provider, status, last_error").eq("user_id", userId)).data ?? [];
    const workouts = await every<{ id: string; imported_from: string | null; cardio_sessions: Array<{ external_id: string | null; source: string }> }>((from, to) =>
      admin.from("workouts").select("id, imported_from, cardio_sessions(external_id, source)").eq("user_id", userId).order("id").range(from, to)
    );
    const cardio = await every<{ source: string; external_id: string | null; workout_id: string | null }>((from, to) =>
      admin.from("cardio_sessions").select("source, external_id, workout_id").eq("user_id", userId).order("id").range(from, to)
    );
    const xp = await every<{ workout_id: string | null }>((from, to) => admin.from("xp_events").select("workout_id").eq("user_id", userId).not("workout_id", "is", null).order("id").range(from, to));
    return { workouts, cardio, xp, tokens, conns };
  };

  /** Waits for the Strava connection to go (it goes last, after the data), then reads what is left. */
  const settled = async (userId: string) => {
    for (let i = 0; i < 120; i++) {
      const { data, error } = await admin.from("health_connections").select("provider").eq("user_id", userId).eq("provider", "strava");
      if (!error && !data?.length) break;
      await Bun.sleep(500);
    }
    return left(userId);
  };

  const athlete = () => String(100_000_000 + Math.floor(Math.random() * 899_000_000));
  const deauthorise = (owner: string) =>
    functionsFetch(`${url}/functions/v1/connections/strava/webhook`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ object_type: "athlete", object_id: Number(owner), aspect_type: "update", owner_id: Number(owner), updates: { authorized: "false" }, ...subscription() }),
    });

  /**
   * The second refusal that removes the data. The event's check gives the first (the fake Strava refuses these
   * "revoked" tokens); the hourly sweep, at least ten minutes later, gives the second. Here the wait is skipped by moving
   * the mark's time back, and the sweep is called for this member. A run without the sweep's secret stands in for the
   * sweep by marking the removal confirmed, and Strava sending the event again finishes it.
   */
  const sweepSecret = process.env["STRAVA_SWEEP_SECRET"];
  const confirmRemoval = async (userId: string, owner: string) => {
    for (let i = 0; i < 80; i++) {
      const { data } = await admin.from("health_connections").select("last_error").eq("user_id", userId).eq("provider", "strava").maybeSingle();
      if (!data || data.last_error === DEAUTHORISE_REFUSED) break;
      await Bun.sleep(250);
    }
    if (sweepSecret) {
      const back = await admin.from("health_connections").update({ deauthorise_after: new Date(Date.now() - 1_000).toISOString() }).eq("user_id", userId).eq("provider", "strava").eq("last_error", DEAUTHORISE_REFUSED);
      if (back.error) throw new Error(back.error.message);
      await functionsFetch(`${url}/functions/v1/connections/strava/sweep`, { method: "POST", headers: { "Content-Type": "application/json", "x-sweep-secret": sweepSecret }, body: JSON.stringify({ users: [userId] }) });
    } else {
      await admin.from("health_connections").update({ status: "needs_reconnect", last_error: DEAUTHORISED }).eq("user_id", userId).eq("provider", "strava").eq("last_error", DEAUTHORISE_REFUSED);
      await deauthorise(owner);
    }
  };

  /** What a finished Strava removal leaves: exactly the Health Connect copies, the member's own run and Google's walk. */
  const removed = (label: string, after: Awaited<ReturnType<typeof left>>, kept: Awaited<ReturnType<typeof seed>>, shape: Shape) => {
    const strava = after.workouts.filter((w) => w.imported_from === "Strava");
    const stravaCardio = after.cardio.filter((c) => c.source === "Strava");
    const expectCardio = shape.viaHc + (shape.orphans ? 1 : 0);
    const gone = new Set(kept.strava.filter((id) => !kept.viaHc.has(id)));
    check(`${label}: the connection and tokens are gone`, after.conns.length === 0 && after.tokens.length === 0, { conns: after.conns, tokens: after.tokens });
    check(`${label}: only the ${shape.viaHc} read through Health Connect are left`, strava.length === shape.viaHc && strava.every((w) => kept.viaHc.has(w.id)), strava.length);
    check(`${label}: only Health Connect's Strava cardio rows are left (${expectCardio})`, stravaCardio.length === expectCardio && stravaCardio.every((c) => c.external_id?.startsWith("hc:")), stravaCardio.length);
    check(`${label}: the member's own run and Google Health's walk stay`, after.workouts.some((w) => w.id === kept.own) && after.workouts.some((w) => w.id === kept.google));
    check(`${label}: no XP event points at a deleted Strava workout`, after.xp.every((x) => !gone.has(x.workout_id!)), after.xp.length);
  };

  try {
    // 0. A member with Strava workouts of their own, whose data no one else's removal may touch.
    const bystander = await member("bystander");
    const keptBystander = await seed(bystander.id, athlete(), { workouts: STRAVA_WORKOUTS, viaHc: VIA_HC, noCardio: NO_CARDIO, orphans: true }, true);
    const bystanderBefore = await left(bystander.id);

    // 1. Strava's deauthorise webhook, for a member who also reads Strava through Health Connect.
    const a = await member("hook");
    const athleteA = athlete();
    const keptA = await seed(a.id, athleteA, { workouts: STRAVA_WORKOUTS, viaHc: VIA_HC, noCardio: NO_CARDIO, orphans: false }, true);
    const before = await left(a.id);
    check("Strava disconnect: the member starts with 600 Strava workouts", before.workouts.filter((w) => w.imported_from === "Strava").length === STRAVA_WORKOUTS, before.workouts.length);

    const hook = await deauthorise(athleteA);
    check("Strava disconnect: the webhook answers", hook.status === 200, hook.status);
    await confirmRemoval(a.id, athleteA);
    const after = await settled(a.id);
    const stravaA = after.workouts.filter((w) => w.imported_from === "Strava");
    check("Strava deauthorise: the connection and its tokens are gone", after.conns.length === 0 && after.tokens.length === 0, { conns: after.conns, tokens: after.tokens });
    check("Strava deauthorise: no workout from the Strava connection is left (600 held, 20 of them with no cardio row)", stravaA.every((w) => w.cardio_sessions[0]?.external_id?.startsWith("hc:")), stravaA.length);
    check("Strava deauthorise: the 30 Strava runs read through Health Connect stay, for that connection to remove", stravaA.length === VIA_HC, stravaA.length);
    check("Strava deauthorise: no Strava cardio row is left but those from Health Connect, even one with no workout", after.cardio.filter((c) => c.source === "Strava").every((c) => c.external_id?.startsWith("hc:")) && after.cardio.filter((c) => c.source === "Strava").length === VIA_HC, after.cardio.filter((c) => c.source === "Strava").length);
    check("Strava deauthorise: the member's own run and Google Health's walk stay", after.workouts.some((w) => w.id === keptA.own) && after.workouts.some((w) => w.id === keptA.google));
    const goneA = new Set(before.workouts.filter((w) => w.imported_from === "Strava" && !w.cardio_sessions[0]?.external_id?.startsWith("hc:")).map((w) => w.id));
    check("Strava deauthorise: no XP event points at a deleted Strava workout", after.xp.every((x) => !goneA.has(x.workout_id!)), after.xp.length);

    // 2. Disconnect in the app, with nothing read through Health Connect: every Strava workout goes.
    const b = await member("app");
    const keptB = await seed(b.id, athlete(), { workouts: STRAVA_WORKOUTS, viaHc: 0, noCardio: NO_CARDIO, orphans: false }, false);
    const { data, error } = await b.client.functions.invoke("connections", { body: { action: "disconnect", provider: "strava" } });
    check("Strava disconnect: the app's disconnect succeeds", !error && (data as { disconnected?: boolean } | null)?.disconnected === true, error?.message ?? data);
    const afterB = await left(b.id);
    check("Strava disconnect: none of 600 Strava workouts is left", afterB.workouts.filter((w) => w.imported_from === "Strava").length === 0, afterB.workouts.filter((w) => w.imported_from === "Strava").length);
    check("Strava disconnect: no Strava cardio row is left, even one with no workout", afterB.cardio.filter((c) => c.source === "Strava").length === 0, afterB.cardio.filter((c) => c.source === "Strava").length);
    check("Strava disconnect: the connection is gone, the member's own run and Google Health's walk stay", afterB.conns.length === 0 && afterB.workouts.some((w) => w.id === keptB.own) && afterB.workouts.some((w) => w.id === keptB.google));

    // 3. Every size, with none, some or all read through Health Connect, through the webhook.
    for (const n of [0, 1, 30, 600, 2500]) {
      const splits = n === 0 ? [0] : n === 1 ? [0, 1] : [0, Math.floor(n / 2), n];
      for (const viaHc of splits) {
        const shape = { workouts: n, viaHc, noCardio: Math.min(20, n - viaHc), orphans: true };
        const m = await member(`size-${n}-${viaHc}`);
        const owner = athlete();
        const kept = await seed(m.id, owner, shape, true);
        const res = await deauthorise(owner);
        check(`Strava deauthorise, ${n} workouts, ${viaHc} through Health Connect: the webhook answers`, res.status === 200, res.status);
        await confirmRemoval(m.id, owner);
        removed(`Strava deauthorise, ${n} workouts, ${viaHc} through Health Connect`, await settled(m.id), kept, shape);
      }
    }

    // 4. The app's disconnect with 2,500, half through Health Connect.
    {
      const shape = { workouts: 2500, viaHc: 1250, noCardio: 20, orphans: true };
      const m = await member("app-2500");
      const kept = await seed(m.id, athlete(), shape, false);
      const res = await m.client.functions.invoke("connections", { body: { action: "disconnect", provider: "strava" } });
      check("Strava disconnect, 2,500 workouts, 1,250 through Health Connect: the app's disconnect succeeds", !res.error, res.error?.message);
      removed("Strava disconnect, 2,500 workouts, 1,250 through Health Connect", await left(m.id), kept, shape);
    }

    // 5. A second deauthorise arriving while the first is running (Strava sends again when an answer is slow).
    {
      const shape = { workouts: 2500, viaHc: 1250, noCardio: 20, orphans: true };
      const m = await member("twice");
      const owner = athlete();
      const kept = await seed(m.id, owner, shape, true);
      const [first, second] = await Promise.all([deauthorise(owner), Bun.sleep(50).then(() => deauthorise(owner))]);
      check("Strava deauthorise twice at once: both answers are ok", first.status === 200 && second.status === 200, [first.status, second.status]);
      await confirmRemoval(m.id, owner);
      removed("Strava deauthorise twice at once", await settled(m.id), kept, shape);
    }

    // 6. A removal stopped part-way (the connection marked, 250 workouts deleted, the tokens still there), then retried:
    // once by Strava sending the event again, once by the member opening the app (any signed-in call finishes it).
    for (const how of ["webhook", "app"] as const) {
      const shape = { workouts: STRAVA_WORKOUTS, viaHc: VIA_HC, noCardio: NO_CARDIO, orphans: true };
      const m = await member(`retry-${how}`);
      const owner = athlete();
      const kept = await seed(m.id, owner, shape, true);
      const mark = await admin.from("health_connections").update({ status: "needs_reconnect", last_error: DEAUTHORISED }).eq("user_id", m.id).eq("provider", "strava");
      if (mark.error) throw new Error(mark.error.message);
      const partly = kept.strava.filter((id) => !kept.viaHc.has(id)).slice(0, 250);
      for (let i = 0; i < partly.length; i += 100) {
        const { error: e } = await admin.from("workouts").delete().eq("user_id", m.id).in("id", partly.slice(i, i + 100));
        if (e) throw new Error(e.message);
      }
      const midway = await left(m.id);
      check(`Strava deauthorise stopped part-way (${how}): the connection is still there to retry`, midway.conns.length === 1 && midway.workouts.filter((w) => w.imported_from === "Strava").length === STRAVA_WORKOUTS - 250, midway.conns);
      if (how === "webhook") {
        const res = await deauthorise(owner);
        check("Strava deauthorise retried by Strava: the webhook answers", res.status === 200, res.status);
        removed("Strava deauthorise retried by Strava", await settled(m.id), kept, shape);
      } else {
        const res = await m.client.functions.invoke("connections", { body: { action: "status" } });
        const strava = ((res.data as { providers?: Array<{ provider: string; status: string | null }> } | null)?.providers ?? []).find((p) => p.provider === "strava");
        check("Strava deauthorise finished by the member's next call: the app sees Strava not connected", !res.error && strava?.status === null, res.error?.message ?? strava);
        removed("Strava deauthorise finished by the member's next call", await left(m.id), kept, shape);
      }
    }

    // 7. None of that touched the bystander.
    const bystanderAfter = await left(bystander.id);
    check(
      "Strava disconnect: another member's Strava workouts, cardio rows and connection are untouched",
      bystanderAfter.workouts.length === bystanderBefore.workouts.length && bystanderAfter.cardio.length === bystanderBefore.cardio.length &&
        bystanderAfter.conns.length === 1 && bystanderAfter.tokens.length === 1 && bystanderAfter.workouts.filter((w) => keptBystander.strava.includes(w.id)).length === STRAVA_WORKOUTS,
      { workouts: bystanderAfter.workouts.length, cardio: bystanderAfter.cardio.length },
    );
  } finally {
    for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  }
}
