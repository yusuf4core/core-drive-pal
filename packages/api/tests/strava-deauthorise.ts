// Strava's deauthorise webhook can be forged (no signature, and athlete ids are public), so the connections function
// removes nothing until Strava confirms the member's access is gone. Checked here through the function, with the fake
// Strava that test accounts get (supabase/functions/connections/strava.ts): a token starting "revoked" is refused,
// "down" gets a 503, "limited" a 429, anything else works. Also the hourly sweep (POST /connections/strava/sweep, with
// STRAVA_SWEEP_SECRET; skipped where the run has no secret) and the fences against a reconnect. Run by test:functions,
// with its own members, deleted at the end. The rule itself is packages/core/src/strava-deauthorise.ts.
import type { SupabaseClient } from "@supabase/supabase-js";
import { TEST_DATA } from "@4core/core/moderation";
import { DEAUTHORISE_CHECK, DEAUTHORISED } from "@4core/core/strava-deauthorise";
import { functionsFetch } from "./local-functions";
import { subscription } from "./strava-disconnect";

type Check = (name: string, pass: boolean, detail?: unknown) => void;

export async function stravaDeauthoriseChecks(url: string, admin: SupabaseClient, check: Check): Promise<void> {
  const run = Date.now().toString(36);
  const users: string[] = [];
  const sweepSecret = process.env["STRAVA_SWEEP_SECRET"];
  const ourSubscription = process.env["STRAVA_SUBSCRIPTION_ID"];

  const member = async (label: string) => {
    const { data, error } = await admin.auth.admin.createUser({ email: `fn-deauth-${label}-${run}@example.com`, password: `Fn-${run}-${crypto.randomUUID()}`, email_confirm: true, app_metadata: TEST_DATA, user_metadata: { first_name: label, date_of_birth: "1990-01-01" } });
    if (error) throw error;
    users.push(data.user.id);
    return data.user.id;
  };
  const athlete = () => String(100_000_000 + Math.floor(Math.random() * 899_000_000));

  /** Five Strava runs and one of the member's own, a connected Strava connection, and tokens. */
  const seed = async (userId: string, owner: string, tokens: { access: string; refresh: string; expiresAt?: string | null }) => {
    const day = (i: number) => new Date(Date.UTC(2021, 0, 1) + i * 86_400_000).toISOString().slice(0, 10);
    const runs = Array.from({ length: 5 }, (_, i) => ({ id: crypto.randomUUID(), user_id: userId, programme_id: "imported", day_id: "imported", title: `Strava run ${i}`, performed_on: day(i), imported_from: "Strava", finished_at: `${day(i)}T08:00:00Z` }));
    const own = { id: crypto.randomUUID(), user_id: userId, programme_id: "p", day_id: "d", title: "Own run", performed_on: day(9), imported_from: null, finished_at: `${day(9)}T09:00:00Z` };
    const w = await admin.from("workouts").insert([...runs, own]);
    if (w.error) throw new Error(w.error.message);
    const c = await admin.from("cardio_sessions").insert(runs.map((r, i) => ({ user_id: userId, workout_id: r.id, performed_on: r.performed_on, duration_sec: 1800, tracking_type: "cardio", activity: "run", source: "Strava", external_id: String(7_000_000 + i) })));
    if (c.error) throw new Error(c.error.message);
    const conn = await admin.from("health_connections").insert({ user_id: userId, provider: "strava", status: "connected", external_user_id: owner, connected_at: new Date().toISOString() }).select("id").single();
    if (conn.error) throw new Error(conn.error.message);
    const t = await admin.from("health_tokens").insert({ user_id: userId, provider: "strava", access_token: `${tokens.access}-${run}`, refresh_token: `${tokens.refresh}-${run}`, expires_at: tokens.expiresAt ?? new Date(Date.now() + 3_600_000).toISOString() });
    if (t.error) throw new Error(t.error.message);
    return { connection: conn.data.id as string, own: own.id };
  };

  const state = async (userId: string) => {
    const conn = (await admin.from("health_connections").select("id, status, last_error, last_synced_at").eq("user_id", userId).eq("provider", "strava").maybeSingle()).data as { id: string; status: string; last_error: string | null; last_synced_at: string | null } | null;
    const tokens = (await admin.from("health_tokens").select("access_token").eq("user_id", userId).eq("provider", "strava").maybeSingle()).data as { access_token: string } | null;
    const { count: strava } = await admin.from("workouts").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("imported_from", "Strava");
    const { count: own } = await admin.from("workouts").select("id", { count: "exact", head: true }).eq("user_id", userId).is("imported_from", null);
    return { conn, tokens, strava: strava ?? 0, own: own ?? 0 };
  };

  /** Waits until the check under way has settled: the mark is no longer DEAUTHORISE_CHECK, or the time is up. */
  const settle = async (userId: string, until: (s: Awaited<ReturnType<typeof state>>) => boolean, ms = 10_000) => {
    const end = Date.now() + ms;
    for (;;) {
      const s = await state(userId);
      if (until(s) || Date.now() > end) return s;
      await Bun.sleep(250);
    }
  };

  const post = (body: Record<string, unknown>) =>
    functionsFetch(`${url}/functions/v1/connections/strava/webhook`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const deauthorise = (owner: string, extra: Record<string, unknown> = {}) =>
    post({ object_type: "athlete", object_id: Number(owner), aspect_type: "update", owner_id: Number(owner), updates: { authorized: "false" }, ...subscription(), ...extra });
  const sweep = (body: Record<string, unknown>, secret: string | undefined = sweepSecret) =>
    functionsFetch(`${url}/functions/v1/connections/strava/sweep`, { method: "POST", headers: { "Content-Type": "application/json", ...(secret ? { "x-sweep-secret": secret } : {}) }, body: JSON.stringify(body) });
  const sweepFor = async (userId: string, minAgeMs = 0) => {
    const res = await sweep({ users: [userId], minAgeMs });
    return { status: res.status, out: (await res.json().catch(() => ({}))) as { removed?: number; kept?: number; waiting?: number; fenced?: number; failed?: number } };
  };
  const untouched = (s: Awaited<ReturnType<typeof state>>, own = 1) => s.conn?.status === "connected" && s.conn.last_error === null && s.strava === 5 && s.own === own && !!s.tokens;

  try {
    // 1. A forged event carrying a real member's athlete id: their token still works, so nothing is removed.
    {
      const m = await member("forged");
      const owner = athlete();
      await seed(m, owner, { access: "live", refresh: "live" });
      const res = await deauthorise(owner);
      const after = await settle(m, (s) => s.conn?.last_error !== DEAUTHORISE_CHECK);
      check("Strava deauthorise, forged with a valid athlete id: the webhook answers", res.status === 200, res.status);
      check("Strava deauthorise, forged with a valid athlete id: nothing is removed, the connection stays connected", untouched(after), after);
    }

    // 2. A real event: Strava refuses the token and its refresh, so everything goes.
    let realOwner = "";
    let realMember = "";
    {
      realMember = await member("real");
      realOwner = athlete();
      await seed(realMember, realOwner, { access: "revoked", refresh: "revoked" });
      const res = await deauthorise(realOwner);
      const after = await settle(realMember, (s) => !s.conn);
      check("Strava deauthorise, real: the webhook answers", res.status === 200, res.status);
      check("Strava deauthorise, real: the Strava data, tokens and connection are gone, the member's own run stays", !after.conn && !after.tokens && after.strava === 0 && after.own === 1, after);
    }

    // 3. A replay of that real event after the removal: nothing to do, and no error.
    {
      const res = await deauthorise(realOwner);
      await Bun.sleep(300);
      const after = await state(realMember);
      check("Strava deauthorise, replayed after the removal: answers ok and changes nothing", res.status === 200 && !after.conn && after.own === 1, { status: res.status, after });
    }

    // 4. The same member connects Strava again; a replay of the old event then finds a working token and keeps it all.
    {
      await seed(realMember, realOwner, { access: "live", refresh: "live" });
      const res = await deauthorise(realOwner);
      const after = await settle(realMember, (s) => s.conn?.last_error !== DEAUTHORISE_CHECK);
      check("Strava deauthorise, replayed after the member reconnected: the new connection and its data stay", res.status === 200 && untouched(after, 2), after);
    }

    // 5. An event for an athlete nobody has.
    {
      const res = await deauthorise(athlete());
      check("Strava deauthorise, unknown athlete: answers ok", res.status === 200, res.status);
    }

    // 6. A token that ran out on its own (not removed): refreshed first, then it works, so nothing is removed.
    {
      const m = await member("expired");
      const owner = athlete();
      await seed(m, owner, { access: "revoked-old", refresh: "live", expiresAt: new Date(Date.now() - 3_600_000).toISOString() });
      const res = await deauthorise(owner);
      const after = await settle(m, (s) => s.conn?.last_error !== DEAUTHORISE_CHECK);
      check("Strava deauthorise, token expired but not removed: refreshed, nothing removed", res.status === 200 && untouched(after), after);
      check("Strava deauthorise, token expired but not removed: the refreshed token is kept", !!after.tokens?.access_token.startsWith("live-"), after.tokens ? "refreshed" : "no token");
    }

    // 7. From another subscription (where the run knows ours): ignored before anything is read, even with a token
    // Strava would refuse.
    if (ourSubscription) {
      const m = await member("other-sub");
      const owner = athlete();
      await seed(m, owner, { access: "revoked", refresh: "revoked" });
      const res = await deauthorise(owner, { subscription_id: Number(ourSubscription) + 1 });
      await Bun.sleep(1_500);
      const after = await state(m);
      check("Strava deauthorise from another subscription: answers ok, nothing marked or removed", res.status === 200 && untouched(after), after);
      const none = await deauthorise(owner, { subscription_id: undefined });
      await Bun.sleep(1_000);
      check("Strava deauthorise with no subscription id: nothing marked or removed", none.status === 200 && untouched(await state(m)));
    }

    // 8. Strava down, then rate-limited: nothing removed, the check is kept for the sweep, and a sync-style write (an
    // activity event) does not erase it. The sweep then asks again: still down, then refused, and removes.
    for (const how of ["down", "limited"] as const) {
      const m = await member(how);
      const owner = athlete();
      await seed(m, owner, { access: how, refresh: how });
      const res = await deauthorise(owner);
      await Bun.sleep(1_500);
      const after = await state(m);
      check(`Strava deauthorise, Strava ${how === "down" ? "down" : "rate-limited"}: answers ok, nothing removed, the check waits`, res.status === 200 && after.conn?.last_error === DEAUTHORISE_CHECK && after.conn.status === "connected" && after.strava === 5 && !!after.tokens, after);
      const again = await deauthorise(owner);
      check(`Strava deauthorise, Strava ${how}: a second event while the check waits answers ok`, again.status === 200, again.status);

      const activity = await post({ object_type: "activity", object_id: 7_000_004, aspect_type: "delete", owner_id: Number(owner), ...subscription() });
      const synced = await settle(m, (s) => !!s.conn?.last_synced_at);
      check(`Strava deauthorise, Strava ${how}: an activity event meanwhile writes its change but keeps the check mark`, activity.status === 200 && !!synced.conn?.last_synced_at && synced.conn.last_error === DEAUTHORISE_CHECK && synced.strava === 4, synced);

      if (sweepSecret) {
        const first = await sweepFor(m);
        const still = await state(m);
        check(`Strava sweep, Strava still ${how}: removes nothing, the check stays`, first.status === 200 && first.out.waiting === 1 && still.conn?.last_error === DEAUTHORISE_CHECK && still.strava === 4, { first, still });
        const t = await admin.from("health_tokens").update({ access_token: `revoked-${run}`, refresh_token: `revoked-${run}` }).eq("user_id", m).eq("provider", "strava");
        if (t.error) throw new Error(t.error.message);
        const second = await sweepFor(m);
        const gone = await state(m);
        check(`Strava sweep, Strava back after ${how === "down" ? "an outage" : "a rate limit"} and refusing the token: everything goes`, second.status === 200 && second.out.removed === 1 && !gone.conn && !gone.tokens && gone.strava === 0 && gone.own === 1, { second, gone });
      }
    }

    if (sweepSecret) {
      // 9. The sweep needs its secret.
      const none = await sweep({}, "");
      const wrong = await sweep({}, `${sweepSecret}x`);
      check("Strava sweep: refused without its secret, or with a wrong one", none.status === 401 && wrong.status === 401, [none.status, wrong.status]);

      // 10. A confirmed removal stopped part-way, for a member who never comes back: the sweep finishes it, once the
      // mark is five minutes old, and a second run finds nothing.
      const m = await member("sweep");
      await seed(m, athlete(), { access: "live", refresh: "live" });
      const mark = await admin.from("health_connections").update({ status: "needs_reconnect", last_error: DEAUTHORISED }).eq("user_id", m).eq("provider", "strava");
      if (mark.error) throw new Error(mark.error.message);
      const young = await sweepFor(m, 5 * 60_000);
      check("Strava sweep: leaves a mark under five minutes old to the webhook run", young.status === 200 && young.out.removed === 0 && !!(await state(m)).conn, young);
      const done = await sweepFor(m);
      const after = await state(m);
      check("Strava sweep: finishes a confirmed removal for a member who never came back", done.out.removed === 1 && !after.conn && !after.tokens && after.strava === 0 && after.own === 1, { done, after });
      const twice = await sweepFor(m);
      check("Strava sweep: safe to run again", twice.status === 200 && twice.out.removed === 0 && twice.out.failed === 0, twice);

      // 11. Two sweeps at once on the same marked member: both fine, one removal.
      const p = await member("sweep-twice");
      await seed(p, athlete(), { access: "live", refresh: "live" });
      await admin.from("health_connections").update({ status: "needs_reconnect", last_error: DEAUTHORISED }).eq("user_id", p).eq("provider", "strava");
      const [s1, s2] = await Promise.all([sweepFor(p), sweepFor(p)]);
      const afterP = await state(p);
      check("Strava sweep twice at once: both answer, everything is gone once", s1.status === 200 && s2.status === 200 && (s1.out.failed ?? 0) + (s2.out.failed ?? 0) === 0 && !afterP.conn && afterP.strava === 0, { s1, s2 });
    }

    // 12. A slow removal against a reconnect: the member connects again while a removal is still running. The last
    // step (tokens and connection) finds no mark, so the new connection and tokens stay.
    {
      const m = await member("reconnect");
      const owner = athlete();
      const seeded = await seed(m, owner, { access: "revoked", refresh: "revoked" });
      await admin.from("health_connections").update({ status: "needs_reconnect", last_error: DEAUTHORISED }).eq("id", seeded.connection);
      // What the sign-in return does: the connection first (clearing the mark), then the new tokens.
      const re = await admin.from("health_connections").upsert({ user_id: m, provider: "strava", status: "connected", external_user_id: owner, last_error: null }, { onConflict: "user_id,provider" });
      if (re.error) throw new Error(re.error.message);
      await admin.from("health_tokens").update({ access_token: `live-new-${run}`, refresh_token: `live-new-${run}` }).eq("user_id", m).eq("provider", "strava");
      const finished = await admin.rpc("strava_finish_removal", { p_user: m, p_connection: seeded.connection });
      const after = await state(m);
      check("Strava removal racing a reconnect: the last step does nothing once the mark is gone", !finished.error && finished.data === false, finished.error?.message ?? finished.data);
      check("Strava removal racing a reconnect: the new connection, its tokens and the data stay", untouched(after) && after.tokens?.access_token === `live-new-${run}`, after);
      // And while the mark is still there it does its job.
      await admin.from("health_connections").update({ status: "needs_reconnect", last_error: DEAUTHORISED }).eq("id", seeded.connection);
      const marked = await admin.rpc("strava_finish_removal", { p_user: m, p_connection: seeded.connection });
      const gone = await state(m);
      check("Strava removal's last step: removes the tokens and the connection while still marked", marked.data === true && !gone.conn && !gone.tokens, { data: marked.data, gone });
    }
  } finally {
    for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  }
}
