// Strava disconnect on the back end, through the connections function: a member with more than a year of Strava
// workouts (600, some read through Health Connect, some with no cardio row) disconnects, and none of the Strava
// connection's data is left. Once through Strava's deauthorise webhook (no call to Strava: the event is posted here,
// as Strava would), once through Disconnect in the app (no tokens are held, so nothing is revoked at Strava). Run by
// test:functions, with its own members, deleted at the end. Every id-list read here is a page at a time, and never
// sends the ids back, so the test itself stays clear of the URL limit it is checking.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { TEST_DATA } from "@4core/core/moderation";
import { functionsFetch } from "./local-functions";

type Check = (name: string, pass: boolean, detail?: unknown) => void;

const STRAVA_WORKOUTS = 600;
const VIA_HC = 30;
const NO_CARDIO = 20;

async function every<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const { data, error } = await page(out.length, out.length + 999);
    if (error) throw new Error(error.message);
    if (!data?.length) return out;
    out.push(...data);
  }
}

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

  /** 600 Strava workouts over 600 days, the first `viaHc` read through Health Connect, the last 20 with no cardio row. */
  const seed = async (userId: string, athlete: string, viaHc: number, tokens: boolean) => {
    const day = (i: number) => new Date(Date.UTC(2025, 0, 1) + i * 86_400_000).toISOString().slice(0, 10);
    const workouts = Array.from({ length: STRAVA_WORKOUTS }, (_, i) => ({ id: crypto.randomUUID(), user_id: userId, programme_id: "imported", day_id: "imported", title: `Strava run ${i}`, performed_on: day(i), imported_from: "Strava", finished_at: `${day(i)}T08:00:00Z` }));
    const own = { id: crypto.randomUUID(), user_id: userId, programme_id: "p", day_id: "d", title: "Own run", performed_on: day(1), imported_from: null, finished_at: `${day(1)}T09:00:00Z` };
    const google = { id: crypto.randomUUID(), user_id: userId, programme_id: "imported", day_id: "imported", title: "Google Health walk", performed_on: day(2), imported_from: "Google Health", finished_at: `${day(2)}T10:00:00Z` };
    for (let i = 0; i < workouts.length; i += 200) {
      const { error } = await admin.from("workouts").insert(workouts.slice(i, i + 200));
      if (error) throw new Error(error.message);
    }
    const { error: oe } = await admin.from("workouts").insert([own, google]);
    if (oe) throw new Error(oe.message);
    const cardio: Array<Record<string, unknown>> = workouts.slice(0, STRAVA_WORKOUTS - NO_CARDIO).map((w, i) => ({
      user_id: userId, workout_id: w.id, performed_on: w.performed_on, duration_sec: 1800, tracking_type: "cardio", activity: "run", source: "Strava",
      external_id: i < viaHc ? `hc:s${i}` : String(9_000_000 + i),
    }));
    cardio.push(
      { user_id: userId, workout_id: own.id, performed_on: own.performed_on, duration_sec: 1800, tracking_type: "cardio", activity: "run", source: "GPS", external_id: null },
      { user_id: userId, workout_id: google.id, performed_on: google.performed_on, duration_sec: 1800, tracking_type: "cardio", activity: "walk", source: "Google Health", external_id: "g1" },
      // A Strava cardio row whose workout is already gone.
      { user_id: userId, workout_id: null, performed_on: day(3), duration_sec: 600, tracking_type: "cardio", activity: "run", source: "Strava", external_id: "8000001" },
    );
    for (let i = 0; i < cardio.length; i += 200) {
      const { error } = await admin.from("cardio_sessions").insert(cardio.slice(i, i + 200));
      if (error) throw new Error(error.message);
    }
    const conn = await admin.from("health_connections").insert({ user_id: userId, provider: "strava", status: "connected", external_user_id: athlete, connected_at: new Date().toISOString() });
    if (conn.error) throw new Error(conn.error.message);
    if (tokens) {
      const t = await admin.from("health_tokens").insert({ user_id: userId, provider: "strava", access_token: `fake-${run}`, refresh_token: `fake-${run}` });
      if (t.error) throw new Error(t.error.message);
    }
    return { own: own.id, google: google.id };
  };

  const left = async (userId: string) => {
    const workouts = await every<{ id: string; imported_from: string | null; cardio_sessions: Array<{ external_id: string | null; source: string }> }>((from, to) =>
      admin.from("workouts").select("id, imported_from, cardio_sessions(external_id, source)").eq("user_id", userId).order("id").range(from, to)
    );
    const cardio = await every<{ source: string; external_id: string | null; workout_id: string | null }>((from, to) =>
      admin.from("cardio_sessions").select("source, external_id, workout_id").eq("user_id", userId).order("id").range(from, to)
    );
    const xp = await every<{ workout_id: string | null }>((from, to) => admin.from("xp_events").select("workout_id").eq("user_id", userId).not("workout_id", "is", null).order("id").range(from, to));
    const tokens = (await admin.from("health_tokens").select("provider").eq("user_id", userId)).data ?? [];
    const conns = (await admin.from("health_connections").select("provider").eq("user_id", userId)).data ?? [];
    return { workouts, cardio, xp, tokens, conns };
  };

  try {
    // 1. Strava's deauthorise webhook, for a member who also reads Strava through Health Connect.
    const a = await member("hook");
    const athleteA = String(800_000_000 + Math.floor(Math.random() * 99_000_000));
    const keptA = await seed(a.id, athleteA, VIA_HC, true);
    const before = await left(a.id);
    check("Strava disconnect: the member starts with 600 Strava workouts", before.workouts.filter((w) => w.imported_from === "Strava").length === STRAVA_WORKOUTS, before.workouts.length);

    const hook = await functionsFetch(`${url}/functions/v1/connections/strava/webhook`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ object_type: "athlete", object_id: Number(athleteA), aspect_type: "update", owner_id: Number(athleteA), updates: { authorized: "false" } }),
    });
    check("Strava disconnect: the webhook answers at once", hook.status === 200, hook.status);
    // The work carries on after the answer: wait for the connection to go (it goes last).
    let after = await left(a.id);
    for (let i = 0; i < 60 && after.conns.length; i++) {
      await Bun.sleep(500);
      after = await left(a.id);
    }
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
    const keptB = await seed(b.id, String(700_000_000 + Math.floor(Math.random() * 99_000_000)), 0, false);
    const { data, error } = await b.client.functions.invoke("connections", { body: { action: "disconnect", provider: "strava" } });
    check("Strava disconnect: the app's disconnect succeeds", !error && (data as { disconnected?: boolean } | null)?.disconnected === true, error?.message ?? data);
    const afterB = await left(b.id);
    check("Strava disconnect: none of 600 Strava workouts is left", afterB.workouts.filter((w) => w.imported_from === "Strava").length === 0, afterB.workouts.filter((w) => w.imported_from === "Strava").length);
    check("Strava disconnect: no Strava cardio row is left, even one with no workout", afterB.cardio.filter((c) => c.source === "Strava").length === 0, afterB.cardio.filter((c) => c.source === "Strava").length);
    check("Strava disconnect: the connection is gone, the member's own run and Google Health's walk stay", afterB.conns.length === 0 && afterB.workouts.some((w) => w.id === keptB.own) && afterB.workouts.some((w) => w.id === keptB.google));
  } finally {
    for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  }
}
