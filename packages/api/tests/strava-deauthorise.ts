// Strava's deauthorise webhook can be forged (no signature, and athlete ids are public), so the connections function
// removes nothing until Strava has refused the member's grant twice, at least ten minutes apart, the second time asked
// by the hourly sweep. Checked here through the function and the database, with the fake Strava that test accounts get
// (supabase/functions/connections/strava.ts), answering from the token's prefix: "revoked" refused, "bare" a 401 with
// no body, "down" a 503, "limited" a 429, "stale" a slow refusal, "rotating" one-time refresh tokens as Strava's,
// anything else works. Also the sweep (POST /connections/strava/sweep, with STRAVA_SWEEP_SECRET; skipped where the run
// has no secret), the health check, the claim, the check limit, the removal brake and the fences against a reconnect.
// The ten-minute wait is skipped by moving deauthorise_after back. Run by test:functions, with its own members,
// deleted at the end. The rule itself is packages/core/src/strava-deauthorise.ts.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { TEST_DATA } from "@4core/core/moderation";
import { ACTIVITY, CHECKS_PER_HOUR, MISSED_PER_MEMBER, DEAUTHORISE_CHECK, DEAUTHORISE_RECHECK, DEAUTHORISE_REFUSED, DEAUTHORISED, REMOVALS_PER_HOUR, WEBHOOK_ANSWER_MS } from "@4core/core/strava-deauthorise";
import { functionsFetch } from "./local-functions";
import { subscription } from "./strava-disconnect";

type Check = (name: string, pass: boolean, detail?: unknown) => void;
type Tokens = { access: string; refresh: string; expiresAt?: string | null } | null;

export async function stravaDeauthoriseChecks(url: string, publishable: string, admin: SupabaseClient, check: Check): Promise<void> {
  const run = Date.now().toString(36);
  const users: string[] = [];
  const passwords = new Map<string, { email: string; password: string }>();
  const sweepSecret = process.env["STRAVA_SWEEP_SECRET"];
  const ourSubscription = process.env["STRAVA_SUBSCRIPTION_ID"];
  const hourAgo = () => new Date(Date.now() - 3_600_000).toISOString();
  const inAnHour = () => new Date(Date.now() + 3_600_000).toISOString();

  /** A test account. `pool` puts its checks and removals in a rate pool of their own, counted like real members'. */
  const member = async (label: string, pool?: string) => {
    const email = `fn-deauth-${label}-${run}@example.com`;
    const password = `Fn-${run}-${crypto.randomUUID()}`;
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { ...TEST_DATA, ...(pool ? { strava_budget_pool: pool } : {}) }, user_metadata: { first_name: label, date_of_birth: "1990-01-01" } });
    if (error) throw error;
    users.push(data.user.id);
    passwords.set(data.user.id, { email, password });
    return data.user.id;
  };
  /** The member, signed in, as the app is. */
  const signedIn = async (userId: string) => {
    const who = passwords.get(userId)!;
    const client = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: functionsFetch } });
    const { error } = await client.auth.signInWithPassword(who);
    if (error) throw error;
    return client;
  };
  const athlete = () => String(100_000_000 + Math.floor(Math.random() * 899_000_000));
  const pool = (label: string) => `${label}-${run}`;

  /**
   * A rotating refresh token for the fake Strava: held as its one current token, as Strava holds it. "lost": Strava
   * rotates it and the answer never arrives; "unsaved": Strava rotates it and our save of the new pair throws.
   */
  const rotating = async (userId: string, how: "slow" | "lost" | "unsaved" = "slow") => {
    const token = `rotating-${how}-${crypto.randomUUID()}`;
    const s = await admin.from("oauth_states").insert({ state: `fake-strava:${token}`, user_id: userId, provider: "strava" });
    if (s.error) throw new Error(s.error.message);
    return token;
  };
  const isCurrent = async (userId: string, refresh: string | null | undefined) =>
    !!refresh && !!(await admin.from("oauth_states").select("state").eq("state", `fake-strava:${refresh}`).eq("user_id", userId).maybeSingle()).data;

  /** Strava runs (and one of the member's own), a Strava connection, and tokens (none for null). */
  const seed = async (userId: string, owner: string, tokens: Tokens, opts: { runs?: number; status?: string } = {}) => {
    const day = (i: number) => new Date(Date.UTC(2020, 0, 1) + i * 86_400_000).toISOString().slice(0, 10);
    const runs = Array.from({ length: opts.runs ?? 5 }, (_, i) => ({ id: crypto.randomUUID(), user_id: userId, programme_id: "imported", day_id: "imported", title: `Strava run ${i}`, performed_on: day(i), imported_from: "Strava", finished_at: `${day(i)}T08:00:00Z` }));
    const own = { id: crypto.randomUUID(), user_id: userId, programme_id: "p", day_id: "d", title: "Own run", performed_on: day(2900), imported_from: null, finished_at: `${day(2900)}T09:00:00Z` };
    for (let i = 0; i < runs.length; i += 500) {
      const w = await admin.from("workouts").insert(runs.slice(i, i + 500));
      if (w.error) throw new Error(w.error.message);
      const c = await admin.from("cardio_sessions").insert(runs.slice(i, i + 500).map((r, j) => ({ user_id: userId, workout_id: r.id, performed_on: r.performed_on, duration_sec: 1800, tracking_type: "cardio", activity: "run", source: "Strava", external_id: String(7_000_000 + i + j) })));
      if (c.error) throw new Error(c.error.message);
    }
    const o = await admin.from("workouts").insert(own);
    if (o.error) throw new Error(o.error.message);
    const conn = await admin.from("health_connections").insert({ user_id: userId, provider: "strava", status: opts.status ?? "connected", external_user_id: owner, connected_at: new Date().toISOString() }).select("id").single();
    if (conn.error) throw new Error(conn.error.message);
    if (tokens) await setTokens(userId, tokens);
    return { connection: conn.data.id as string };
  };
  /**
   * Tokens as a refresh of ours leaves them once it has cleared the refresh mark (the state in which Strava's refusal
   * can count). A new row would otherwise start marked (the column's default), as a sign-in's does.
   */
  const setTokens = async (userId: string, t: NonNullable<Tokens>) => {
    const r = await admin.from("health_tokens").upsert({ user_id: userId, provider: "strava", access_token: t.access, refresh_token: t.refresh, expires_at: t.expiresAt === undefined ? inAnHour() : t.expiresAt, refresh_unsure_at: null, refresh_attempt: null, refresh_sent_at: null });
    if (r.error) throw new Error(r.error.message);
  };
  const mark = async (userId: string, lastError: string, extra: Record<string, unknown> = {}) => {
    const r = await admin.from("health_connections").update({ last_error: lastError, deauthorise_after: hourAgo(), ...extra }).eq("user_id", userId).eq("provider", "strava");
    if (r.error) throw new Error(r.error.message);
  };
  /** Skips the wait: the mark's time moves back, so the sweep may look at it now. */
  const due = async (userId: string) => {
    const r = await admin.from("health_connections").update({ deauthorise_after: hourAgo() }).eq("user_id", userId).eq("provider", "strava").not("last_error", "is", null);
    if (r.error) throw new Error(r.error.message);
  };
  /** What the sign-in return does on a reconnect: the connection first (clearing any mark), then new tokens. */
  const reconnect = async (userId: string, owner: string, access = `live-new-${run}`) => {
    const re = await admin.from("health_connections").upsert({ user_id: userId, provider: "strava", status: "connected", external_user_id: owner, last_error: null, deauthorise_after: null }, { onConflict: "user_id,provider" });
    if (re.error) throw new Error(re.error.message);
    await setTokens(userId, { access, refresh: `live-new-${run}` });
  };

  const state = async (userId: string) => {
    const conn = (await admin.from("health_connections").select("id, status, last_error, last_synced_at, deauthorise_after").eq("user_id", userId).eq("provider", "strava").maybeSingle()).data as { id: string; status: string; last_error: string | null; last_synced_at: string | null; deauthorise_after: string | null } | null;
    const tokens = (await admin.from("health_tokens").select("access_token, refresh_token").eq("user_id", userId).eq("provider", "strava").maybeSingle()).data as { access_token: string; refresh_token: string | null } | null;
    const { count: strava } = await admin.from("workouts").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("imported_from", "Strava");
    const { count: own } = await admin.from("workouts").select("id", { count: "exact", head: true }).eq("user_id", userId).is("imported_from", null);
    return { conn, tokens, strava: strava ?? 0, own: own ?? 0 };
  };
  /** Whether the stored refresh token is marked as sent and not yet saved over (refresh_unsure_at). */
  const unsure = async (userId: string) =>
    !!((await admin.from("health_tokens").select("refresh_unsure_at").eq("user_id", userId).eq("provider", "strava").maybeSingle()).data as { refresh_unsure_at: string | null } | null)?.refresh_unsure_at;
  /** What a run that stopped after sending a refresh, before saving the answer, leaves on the token row. */
  const markSent = async (userId: string) => {
    const r = await admin.from("health_tokens").update({ refresh_unsure_at: new Date().toISOString(), refresh_attempt: crypto.randomUUID() }).eq("user_id", userId).eq("provider", "strava");
    if (r.error) throw new Error(r.error.message);
  };
  /** Kept: still there, Strava data and the member's own run, asked to reconnect, with no removal mark. */
  const keptForReconnect = (s: { conn: { status: string; last_error: string | null } | null; tokens: unknown; strava: number; own: number }) =>
    s.conn?.status === "needs_reconnect" && s.conn.last_error !== DEAUTHORISED && s.conn.last_error !== DEAUTHORISE_REFUSED && s.strava === 5 && s.own === 1 && !!s.tokens;
  type State = Awaited<ReturnType<typeof state>>;

  /** Waits until `until` holds, or the time is up. */
  const settle = async (userId: string, until: (s: State) => boolean, ms = 10_000) => {
    const end = Date.now() + ms;
    for (;;) {
      const s = await state(userId);
      if (until(s) || Date.now() > end) return s;
      await Bun.sleep(200);
    }
  };
  const checked = (s: State) => s.conn?.last_error !== DEAUTHORISE_CHECK;

  /** Checks counted for a test pool (the claim and the limits are seen through these). */
  const checks = async (name: string) => {
    const { count, error } = await admin.from("strava_deauthorise_budget").select("id", { count: "exact", head: true }).eq("pool", `test:${name}`).like("kind", "check_%");
    if (error) throw new Error(error.message);
    return count ?? 0;
  };

  const post = (body: Record<string, unknown>) =>
    functionsFetch(`${url}/functions/v1/connections/strava/webhook`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const deauthorise = (owner: string, extra: Record<string, unknown> = {}) =>
    post({ object_type: "athlete", object_id: Number(owner), aspect_type: "update", owner_id: Number(owner), updates: { authorized: "false" }, ...subscription(), ...extra });
  const activity = (owner: string, objectId: number, aspect: "create" | "delete") =>
    post({ object_type: "activity", object_id: objectId, aspect_type: aspect, owner_id: Number(owner), ...subscription() });
  const secretPost = (path: string, body: Record<string, unknown>, secret: string | undefined = sweepSecret) =>
    functionsFetch(`${url}/functions/v1/connections/strava/${path}`, { method: "POST", headers: { "Content-Type": "application/json", ...(secret ? { "x-sweep-secret": secret } : {}) }, body: JSON.stringify(body) });
  type SweepOut = { removed?: number; kept?: number; cleared?: number; refused?: number; unsure?: number; waiting?: number; capped?: number; braked?: number; fenced?: number; busy?: number; failed?: number };
  const sweepFor = async (...ids: string[]) => {
    const res = await secretPost("sweep", { users: ids });
    return { status: res.status, out: (await res.json().catch(() => ({}))) as SweepOut };
  };
  const untouched = (s: State, mark: string | null = null) => s.conn?.status === "connected" && s.conn.last_error === mark && s.strava === 5 && s.own === 1 && !!s.tokens;

  try {
    // 1. A forged event carrying a real member's athlete id: the token works, so nothing is removed. The check is
    // looked at once more by the sweep before it is cleared, and meanwhile more events do nothing (the cool-down).
    {
      const m = await member("forged");
      const owner = athlete();
      await seed(m, owner, { access: `live-${run}`, refresh: `live-${run}` });
      const res = await deauthorise(owner);
      const after = await settle(m, checked);
      check("Strava deauthorise, forged with a valid athlete id: the webhook answers", res.status === 200, res.status);
      check("Strava deauthorise, forged with a valid athlete id: nothing removed, waiting for the sweep to look once more", untouched(after, DEAUTHORISE_RECHECK), after);
      // The cool-down: with a token Strava would now refuse, another event asks nothing, so the mark stays as it was.
      await setTokens(m, { access: `revoked-${run}`, refresh: `revoked-${run}` });
      await deauthorise(owner);
      await Bun.sleep(500);
      check("Strava deauthorise, a second event soon after a passed check asks Strava nothing (cool-down)", (await state(m)).conn?.last_error === DEAUTHORISE_RECHECK);
      if (sweepSecret) {
        await setTokens(m, { access: `live-${run}`, refresh: `live-${run}` });
        const early = await sweepFor(m);
        check("Strava sweep: a passed check is not looked at again before its hour", early.status === 200 && (await state(m)).conn?.last_error === DEAUTHORISE_RECHECK, early);
        await due(m);
        const again = await sweepFor(m);
        check("Strava sweep: looks once more at a passed check, and with the token still working clears it", again.out.cleared === 1 && untouched(await state(m)), again);
      }
    }

    // 2. A real event: Strava refuses. The event only marks the first refusal; the sweep, after the wait, hears the second and removes.
    let realOwner = "";
    let realMember = "";
    {
      realMember = await member("real");
      realOwner = athlete();
      await seed(realMember, realOwner, { access: `revoked-${run}`, refresh: `revoked-${run}` });
      const res = await deauthorise(realOwner);
      const after = await settle(realMember, checked);
      check("Strava deauthorise, real: the webhook answers", res.status === 200, res.status);
      check("Strava deauthorise, real: the event alone removes nothing, Strava's first refusal is marked", after.conn?.last_error === DEAUTHORISE_REFUSED && after.strava === 5 && !!after.tokens, after);
      if (sweepSecret) {
        const early = await sweepFor(realMember);
        check("Strava sweep: the second check waits at least ten minutes after the first refusal", early.status === 200 && (early.out.removed ?? 0) === 0 && (await state(realMember)).strava === 5, early);
        await due(realMember);
        const done = await sweepFor(realMember);
        const gone = await state(realMember);
        check("Strava sweep, refused a second time: the Strava data, tokens and connection are gone, the member's own run stays", done.out.removed === 1 && !gone.conn && !gone.tokens && gone.strava === 0 && gone.own === 1, { done, gone });
      } else {
        await mark(realMember, DEAUTHORISED, { status: "needs_reconnect" });
        await deauthorise(realOwner);
        await settle(realMember, (s) => !s.conn);
      }
    }

    // 3. A replay of that real event after the removal: nothing to do, and no error.
    {
      const res = await deauthorise(realOwner);
      const after = await state(realMember);
      check("Strava deauthorise, replayed after the removal: answers ok and changes nothing", res.status === 200 && !after.conn && after.own === 1, { status: res.status, after });
    }

    // 4. The same member connects Strava again; a replay of the old event then finds a working token and keeps it all.
    {
      await seed(realMember, realOwner, { access: `live-${run}`, refresh: `live-${run}` });
      const res = await deauthorise(realOwner);
      const after = await settle(realMember, checked);
      check("Strava deauthorise, replayed after the member reconnected: the new connection and its data stay", res.status === 200 && after.conn?.status === "connected" && after.strava === 5 && after.own === 2 && !!after.tokens && after.conn.last_error === DEAUTHORISE_RECHECK, after);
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
      await seed(m, owner, { access: `revoked-old-${run}`, refresh: `live-${run}`, expiresAt: hourAgo() });
      await deauthorise(owner);
      const after = await settle(m, checked);
      check("Strava deauthorise, token expired but not removed: refreshed, nothing removed", untouched(after, DEAUTHORISE_RECHECK), after);
      check("Strava deauthorise, token expired but not removed: the refreshed token is kept", !!after.tokens?.access_token.startsWith("live-"), after.tokens ? "refreshed" : "no token");
    }

    // 7. From another subscription, or none (where the run knows ours): dropped before anything is read, even with a
    // token Strava would refuse, and answered the same way and at the same speed as an accepted event.
    if (ourSubscription) {
      const m = await member("other-sub");
      const owner = athlete();
      await seed(m, owner, { access: `revoked-${run}`, refresh: `revoked-${run}` });
      const timed = async (extra: Record<string, unknown>, who = owner) => {
        const start = performance.now();
        const res = await deauthorise(who, extra);
        return { ms: performance.now() - start, status: res.status, body: await res.text() };
      };
      const wrong = await timed({ subscription_id: Number(ourSubscription) + 1 });
      const none = await timed({ subscription_id: undefined });
      const asText = await timed({ subscription_id: `${ourSubscription}x` });
      await Bun.sleep(500);
      check("Strava deauthorise from another subscription, none, or a malformed one: nothing marked or removed", untouched(await state(m)), await state(m));
      const accepted = await timed({}, athlete());
      const same = [wrong, none, asText].every((d) => d.status === accepted.status && d.body === accepted.body && Math.abs(d.ms - accepted.ms) < 400);
      check("Strava webhook: a dropped event is answered as an accepted one, after the same fixed wait", same && [wrong, none, asText, accepted].every((d) => d.ms >= WEBHOOK_ANSWER_MS - 50), { wrong, none, asText, accepted });
    }

    // 8. Strava down, then rate-limited: nothing removed, the check waits; a second event does nothing; an activity
    // event writes its change but keeps the mark. The sweep then asks again: still down, then refused once, then again.
    for (const how of ["down", "limited"] as const) {
      const m = await member(how);
      const owner = athlete();
      await seed(m, owner, { access: `${how}-${run}`, refresh: `${how}-${run}` });
      const res = await deauthorise(owner);
      await Bun.sleep(400);
      const after = await state(m);
      check(`Strava deauthorise, Strava ${how}: answers ok, nothing removed, the check waits`, res.status === 200 && untouched(after, DEAUTHORISE_CHECK), after);
      const again = await deauthorise(owner);
      check(`Strava deauthorise, Strava ${how}: a second event while the check waits answers ok`, again.status === 200, again.status);
      const act = await activity(owner, 7_000_004, "delete");
      const synced = await settle(m, (s) => !!s.conn?.last_synced_at);
      check(`Strava deauthorise, Strava ${how}: an activity event meanwhile writes its change but keeps the check mark`, act.status === 200 && !!synced.conn?.last_synced_at && synced.conn.last_error === DEAUTHORISE_CHECK && synced.strava === 4, synced);

      if (sweepSecret) {
        await due(m);
        const first = await sweepFor(m);
        const still = await state(m);
        check(`Strava sweep, Strava still ${how}: removes nothing, the check stays`, first.status === 200 && first.out.waiting === 1 && still.conn?.last_error === DEAUTHORISE_CHECK && still.strava === 4, { first, still });
        await setTokens(m, { access: `revoked-${run}`, refresh: `revoked-${run}` });
        await due(m);
        const second = await sweepFor(m);
        const once = await state(m);
        check(`Strava sweep, Strava back after ${how === "down" ? "an outage" : "a rate limit"} and refusing: the first refusal only marks`, second.out.refused === 1 && once.conn?.last_error === DEAUTHORISE_REFUSED && once.strava === 4, { second, once });
        await due(m);
        const third = await sweepFor(m);
        const gone = await state(m);
        check(`Strava sweep, refused again after ${how}: everything goes`, third.out.removed === 1 && !gone.conn && !gone.tokens && gone.strava === 0 && gone.own === 1, { third, gone });
      }
    }

    // 9. A bare 401 (no body: a proxy or an incident, not Strava's own answer) never counts as a refusal.
    {
      const m = await member("bare");
      const owner = athlete();
      await seed(m, owner, { access: `bare-${run}`, refresh: `bare-${run}` });
      await deauthorise(owner);
      await Bun.sleep(400);
      let s = await state(m);
      if (sweepSecret) {
        for (let i = 0; i < 2; i++) {
          await due(m);
          await sweepFor(m);
        }
        s = await state(m);
      }
      check("Strava deauthorise, a bare 401: nothing removed, the check keeps waiting", untouched(s, DEAUTHORISE_CHECK), s);
    }

    // 10. No tokens on a connected connection (the moment in a sign-in between the connection and its tokens, or our own
    // failure to save them): never a refusal. The check waits, and decides once tokens are there.
    {
      const m = await member("no-tokens", pool("no-tokens"));
      const owner = athlete();
      await seed(m, owner, null);
      await deauthorise(owner);
      await Bun.sleep(400);
      let s = await state(m);
      check("Strava deauthorise, connected with no tokens yet: nothing removed, the check waits", s.conn?.status === "connected" && s.conn.last_error === DEAUTHORISE_CHECK && s.strava === 5, s);
      if (sweepSecret) {
        for (let i = 0; i < 2; i++) {
          await due(m);
          await sweepFor(m);
        }
        s = await state(m);
        check("Strava sweep, connected with no tokens: never removed, however often it looks", s.conn?.last_error === DEAUTHORISE_CHECK && s.strava === 5, s);
        await setTokens(m, { access: `live-${run}`, refresh: `live-${run}` });
        await due(m);
        await sweepFor(m);
        s = await state(m);
        check("Strava sweep, the tokens saved meanwhile: the check passes", s.conn?.last_error === DEAUTHORISE_RECHECK && s.strava === 5, s);
      }
    }

    // 11. No tokens on a connection the member has already been told to reconnect: a refusal, so twice removes.
    if (sweepSecret) {
      const m = await member("no-tokens-lost", pool("no-tokens-lost"));
      const owner = athlete();
      await seed(m, owner, null, { status: "needs_reconnect" });
      await deauthorise(owner);
      const first = await settle(m, checked);
      await due(m);
      const done = await sweepFor(m);
      const gone = await state(m);
      check("Strava deauthorise, no tokens and needing reconnect: removed only at the sweep's second look", first.conn?.last_error === DEAUTHORISE_REFUSED && first.strava === 5 && done.out.removed === 1 && !gone.conn && gone.strava === 0, { first, done, gone });
    }

    if (sweepSecret) {
      // 12. The sweep and the health check need the secret.
      const none = await secretPost("sweep", {}, "");
      const wrong = await secretPost("sweep", {}, `${sweepSecret}x`);
      const health0 = await secretPost("health", {}, "");
      check("Strava sweep and health check: refused without the secret, or with a wrong one", none.status === 401 && wrong.status === 401 && health0.status === 401, [none.status, wrong.status, health0.status]);
      // A configured subscription id that is not the one Strava holds would drop every genuine event: this fails then.
      const health = await secretPost("health", {});
      const answer = (await health.json().catch(() => ({}))) as { subscription?: string };
      check(`Strava health: the configured subscription id is not wrong (${answer.subscription})`, health.status === 200 && !!answer.subscription && answer.subscription !== "wrong", answer);

      // 13. A confirmed removal stopped part-way, for a member who never comes back: the sweep finishes it once due,
      // and a second run finds nothing.
      const m = await member("sweep");
      await seed(m, athlete(), { access: `live-${run}`, refresh: `live-${run}` });
      await mark(m, DEAUTHORISED, { status: "needs_reconnect", deauthorise_after: inAnHour() });
      const early = await sweepFor(m);
      check("Strava sweep: leaves a mark that is not yet due", early.status === 200 && (early.out.removed ?? 0) === 0 && !!(await state(m)).conn, early);
      await due(m);
      const done = await sweepFor(m);
      const after = await state(m);
      check("Strava sweep: finishes a confirmed removal for a member who never came back", done.out.removed === 1 && !after.conn && !after.tokens && after.strava === 0 && after.own === 1, { done, after });
      const twice = await sweepFor(m);
      check("Strava sweep: safe to run again", twice.status === 200 && (twice.out.removed ?? 0) === 0 && (twice.out.failed ?? 0) === 0, twice);

      // 14. Two sweeps at once on the same confirmed removal: both fine, one removal.
      const p = await member("sweep-twice");
      await seed(p, athlete(), { access: `live-${run}`, refresh: `live-${run}` });
      await mark(p, DEAUTHORISED, { status: "needs_reconnect" });
      const [s1, s2] = await Promise.all([sweepFor(p), sweepFor(p)]);
      const afterP = await state(p);
      check("Strava sweep twice at once on a removal: both answer, everything is gone once", s1.status === 200 && s2.status === 200 && (s1.out.failed ?? 0) + (s2.out.failed ?? 0) === 0 && (s1.out.removed ?? 0) + (s2.out.removed ?? 0) === 1 && !afterP.conn && afterP.strava === 0, { s1, s2 });

      // 15. Two sweeps at once on a waiting check: only one asks Strava (the claim).
      const wName = pool("waiting");
      const w = await member("sweep-waiting", wName);
      await seed(w, athlete(), { access: `live-${run}`, refresh: await rotating(w), expiresAt: hourAgo() });
      await mark(w, DEAUTHORISE_CHECK);
      const [w1, w2] = await Promise.all([sweepFor(w), sweepFor(w)]);
      const afterW = await state(w);
      check("Strava sweep twice at once on a waiting check: Strava is asked once, nothing removed", (await checks(wName)) === 1 && afterW.conn?.last_error === DEAUTHORISE_RECHECK && afterW.strava === 5 && (w1.out.failed ?? 0) + (w2.out.failed ?? 0) === 0, { w1, w2, afterW });
    }

    // 16. Two deauthorise events at once, on a token that has run out and a refresh token that rotates: one claim, one
    // check, one refresh; nothing removed and the rotated token kept.
    {
      const name = pool("twice");
      const m = await member("twice", name);
      const owner = athlete();
      await seed(m, owner, { access: `live-old-${run}`, refresh: await rotating(m), expiresAt: hourAgo() });
      const [a, b] = await Promise.all([deauthorise(owner), deauthorise(owner)]);
      const after = await settle(m, checked);
      check("Strava deauthorise twice at once: both answer ok, Strava is asked once", a.status === 200 && b.status === 200 && (await checks(name)) === 1, { a: a.status, b: b.status, checks: await checks(name) });
      check("Strava deauthorise twice at once, rotating token: nothing removed, the rotated token kept as the current one", untouched(after, DEAUTHORISE_RECHECK) && (await isCurrent(m, after.tokens?.refresh_token)), after);
    }

    // 17. A deauthorise event racing an activity event, both refreshing the same rotating refresh token at once: one
    // refresh wins at Strava, the other is refused, re-reads and uses the winner's. Nothing is removed, nothing is
    // marked refused, and the member is not told to reconnect.
    if (ourSubscription) {
      const m = await member("race-activity");
      const owner = athlete();
      await seed(m, owner, { access: `live-old-${run}`, refresh: await rotating(m), expiresAt: hourAgo() });
      const [d, a] = await Promise.all([deauthorise(owner), activity(owner, 7_999_999, "create")]);
      const after = await settle(m, (s) => checked(s) && !!s.conn?.last_synced_at, 15_000);
      check("Strava deauthorise racing an activity event on a rotating token: both answer ok", d.status === 200 && a.status === 200, [d.status, a.status]);
      check("Strava deauthorise racing an activity event: the loser re-reads, nothing removed or refused, still connected", untouched(after, DEAUTHORISE_RECHECK) && (await isCurrent(m, after.tokens?.refresh_token)), after);
    }

    // 18. The check's refresh refused because someone else rotated the token while it waited (a "stale" refresh,
    // answered slowly, while the stored tokens change): it re-reads, and the new token works.
    {
      const m = await member("stale");
      const owner = athlete();
      await seed(m, owner, { access: `live-old-${run}`, refresh: `stale-${run}`, expiresAt: hourAgo() });
      await deauthorise(owner);
      await Bun.sleep(300);
      await setTokens(m, { access: `live-rotated-${run}`, refresh: `live-rotated-${run}` });
      const after = await settle(m, checked);
      check("Strava deauthorise, refresh refused after another refresher rotated the token: re-read, works, nothing removed", untouched(after, DEAUTHORISE_RECHECK) && after.tokens?.access_token === `live-rotated-${run}`, after);
    }

    // 19. A removal racing a reconnect, at every step. The sign-in return writes the connection first (clearing the
    // mark and its time), then the tokens.
    {
      // a. While the check is asking Strava: its result is never written over the reconnected connection.
      const a = await member("reconnect-check");
      const ownerA = athlete();
      await seed(a, ownerA, { access: `live-old-${run}`, refresh: `stale-${run}`, expiresAt: hourAgo() });
      await deauthorise(ownerA);
      await Bun.sleep(300);
      await reconnect(a, ownerA);
      await Bun.sleep(2_500);
      const afterA = await state(a);
      check("Strava removal racing a reconnect, during the check: the new connection is left as it is", untouched(afterA) && afterA.tokens?.access_token === `live-new-${run}`, afterA);

      // b. Between the first refusal and the sweep: the reconnect clears the mark, so the sweep has nothing to do.
      const b = await member("reconnect-refused");
      const ownerB = athlete();
      await seed(b, ownerB, { access: `revoked-${run}`, refresh: `revoked-${run}` });
      await mark(b, DEAUTHORISE_REFUSED);
      await reconnect(b, ownerB);
      if (sweepSecret) await sweepFor(b);
      check("Strava removal racing a reconnect, after the first refusal: the sweep leaves the new connection and data", untouched(await state(b)), await state(b));

      // c. After the second refusal, before the removal: the removal finds no mark and deletes nothing, data included.
      const c = await member("reconnect-confirmed");
      const ownerC = athlete();
      const seeded = await seed(c, ownerC, { access: `revoked-${run}`, refresh: `revoked-${run}` });
      await mark(c, DEAUTHORISED, { status: "needs_reconnect" });
      await reconnect(c, ownerC);
      const finished = await admin.rpc("strava_finish_removal", { p_user: c, p_connection: seeded.connection });
      if (sweepSecret) await sweepFor(c);
      const afterC = await state(c);
      check("Strava removal racing a reconnect, before the removal: nothing is deleted, data included", !finished.error && finished.data === false && untouched(afterC), { finished: finished.error?.message ?? finished.data, afterC });
      await mark(c, DEAUTHORISED, { status: "needs_reconnect" });
      const marked = await admin.rpc("strava_finish_removal", { p_user: c, p_connection: seeded.connection });
      const goneC = await state(c);
      check("Strava removal's one step: removes the data, tokens and connection while still marked", marked.data === true && !goneC.conn && !goneC.tokens && goneC.strava === 0 && goneC.own === 1, { data: marked.data, goneC });

      // d. At the same moment as the removal (2,500 runs, so it takes a while): one wins whole. Either the removal ran
      // first and the reconnect made a fresh connection, or the reconnect ran first and nothing was deleted. Never half.
      const d = await member("reconnect-same-time");
      const ownerD = athlete();
      const seededD = await seed(d, ownerD, { access: `revoked-${run}`, refresh: `revoked-${run}` }, { runs: 2_500 });
      await mark(d, DEAUTHORISED, { status: "needs_reconnect" });
      const [fin] = await Promise.all([admin.rpc("strava_finish_removal", { p_user: d, p_connection: seededD.connection }), Bun.sleep(20).then(() => reconnect(d, ownerD))]);
      const afterD = await state(d);
      const whole = fin.data === true ? afterD.strava === 0 : afterD.strava === 2_500;
      check("Strava removal at the same moment as a reconnect: all or nothing, and the new connection and tokens stay", !fin.error && whole && afterD.conn?.status === "connected" && afterD.conn.last_error === null && afterD.tokens?.access_token === `live-new-${run}` && afterD.own === 1, { removed: fin.data, error: fin.error?.message, strava: afterD.strava });
    }

    if (sweepSecret) {
      // 20. The removal brake: past REMOVALS_PER_HOUR confirmed removals in an hour, the rest are held, marks kept,
      // and while it holds even a later due removal waits.
      const name = pool("brake");
      const ids: string[] = [];
      for (let i = 0; i <= REMOVALS_PER_HOUR; i++) {
        const m = await member(`brake-${i}`, name);
        await seed(m, athlete(), { access: `revoked-${run}`, refresh: `revoked-${run}` });
        await mark(m, DEAUTHORISE_REFUSED);
        ids.push(m);
      }
      const first = await sweepFor(...ids);
      const left = await Promise.all(ids.map(state));
      const held = left.filter((s) => s.conn);
      check(`Strava removal brake: ${REMOVALS_PER_HOUR} removed, the next held with its mark and data`, first.out.removed === REMOVALS_PER_HOUR && first.out.braked === 1 && held.length === 1 && held[0]!.conn?.last_error === DEAUTHORISE_REFUSED && held[0]!.strava === 5, first);
      const hold = await admin.rpc("strava_deauthorise_allow", { p_pool: `test:${name}`, p_kind: "removal", p_limit: 100, p_hold_seconds: 3_600 });
      check("Strava removal brake: once tripped, it holds every removal in that pool, whatever the hourly count", hold.data === "braked", hold.error?.message ?? hold.data);

      // 21. The check limit: webhook events get CHECKS_PER_HOUR.webhook checks an hour; the rest wait for the sweep.
      const capName = pool("cap");
      const capped: string[] = [];
      for (let i = 0; i <= CHECKS_PER_HOUR.webhook; i++) {
        const m = await member(`cap-${i}`, capName);
        const owner = athlete();
        await seed(m, owner, { access: `live-${run}`, refresh: `live-${run}` });
        await deauthorise(owner);
        await settle(m, checked, 1_500);
        capped.push(m);
      }
      const marks = (await Promise.all(capped.map(state))).map((s) => s.conn?.last_error);
      check(`Strava check limit: ${CHECKS_PER_HOUR.webhook} events checked, the next left waiting for the sweep`, marks.filter((x) => x === DEAUTHORISE_RECHECK).length === CHECKS_PER_HOUR.webhook && marks.filter((x) => x === DEAUTHORISE_CHECK).length === 1 && (await checks(capName)) === CHECKS_PER_HOUR.webhook, marks);
    }

    // 22 to 25. A refresh token we lost ourselves is never read as a revoked grant. Strava rotates a refresh token on a
    // refresh and the old one stops working; if the new one never reaches our store, every later refresh is refused
    // exactly as a revoked grant's is. The token row is marked before every refresh is sent, so such a refusal is
    // "unsure": nothing is removed, the check ends, and the member is asked to reconnect. Forged events and sweeps
    // after that remove nothing.
    const checkedOnce = (s: State) => !!s.conn && (s.conn.last_error !== DEAUTHORISE_CHECK || (!!s.conn.deauthorise_after && Date.parse(s.conn.deauthorise_after) < Date.now() + 11 * 60_000));
    const forgedAfterLoss = async (m: string, owner: string, label: string) => {
      await deauthorise(owner);
      let s = await settle(m, (x) => x.conn?.status === "needs_reconnect" && x.conn.last_error !== DEAUTHORISE_CHECK, 20_000);
      if (sweepSecret) {
        for (let i = 0; i < 2; i++) {
          await due(m);
          await sweepFor(m);
        }
        s = await state(m);
      }
      check(`Strava lost token, ${label}: a forged event and two sweeps after it remove nothing`, keptForReconnect(s), s);
    };

    // 22. The review's R8, made real: Strava rotates the token and its answer never reaches us (a timeout).
    for (const how of ["lost", "unsaved"] as const) {
      const label = how === "lost" ? "answer lost after Strava rotated" : "our save of the new pair threw";
      const m = await member(`lost-${how}`);
      const owner = athlete();
      await seed(m, owner, { access: `live-old-${run}`, refresh: await rotating(m, how), expiresAt: hourAgo() });
      await deauthorise(owner);
      const first = await settle(m, checkedOnce);
      check(`Strava lost token, ${label}: nothing removed, the check waits, the token is marked as sent`, untouched(first, DEAUTHORISE_CHECK) && (await unsure(m)), first);
      if (sweepSecret) {
        await due(m);
        const swept = await sweepFor(m);
        const after = await state(m);
        check(`Strava lost token, ${label}: the sweep's refusal is unsure, the member is asked to reconnect, nothing removed`, swept.out.unsure === 1 && keptForReconnect(after) && (await unsure(m)), { swept, after });
        await forgedAfterLoss(m, owner, label);
      }
    }

    // 23. A run that stopped after sending a refresh and before saving its answer (the mark set, the token dead at Strava).
    {
      const m = await member("lost-stopped");
      const owner = athlete();
      await seed(m, owner, { access: `live-old-${run}`, refresh: `rotating-${crypto.randomUUID()}`, expiresAt: hourAgo() });
      await markSent(m);
      await deauthorise(owner);
      const after = await settle(m, (s) => s.conn?.status === "needs_reconnect", 20_000);
      check("Strava lost token, a run stopped before the save: the event's refusal is unsure, asked to reconnect, nothing removed", keptForReconnect(after), after);
      await forgedAfterLoss(m, owner, "a run stopped before the save");
    }

    // 24. The same stop, but before the refresh reached Strava (the token still good): the next refresh works and is
    // saved. It clears the mark only if the stopped send was marked at least 15 minutes earlier (no call of ours can
    // still be on its way); a stop that recent keeps the mark.
    {
      const m = await member("stopped-early");
      const owner = athlete();
      await seed(m, owner, { access: `live-old-${run}`, refresh: await rotating(m), expiresAt: hourAgo() });
      await markSent(m);
      const r = await admin.from("health_tokens").update({ refresh_sent_at: new Date(Date.now() - 16 * 60_000).toISOString() }).eq("user_id", m).eq("provider", "strava");
      if (r.error) throw new Error(r.error.message);
      await deauthorise(owner);
      const after = await settle(m, checked);
      check("Strava token marked by a run that stopped 16 minutes ago before Strava saw it: the next refresh works, is saved and clears the mark", untouched(after, DEAUTHORISE_RECHECK) && !(await unsure(m)) && (await isCurrent(m, after.tokens?.refresh_token)), after);
      const m2 = await member("stopped-early-recent");
      const owner2 = athlete();
      await seed(m2, owner2, { access: `live-old-${run}`, refresh: await rotating(m2), expiresAt: hourAgo() });
      await markSent(m2);
      const r2 = await admin.from("health_tokens").update({ refresh_sent_at: new Date().toISOString() }).eq("user_id", m2).eq("provider", "strava");
      if (r2.error) throw new Error(r2.error.message);
      await deauthorise(owner2);
      const after2 = await settle(m2, checked);
      check("Strava token marked by a run that stopped a moment ago: the next refresh works and is saved, rotated, but the mark stays", untouched(after2, DEAUTHORISE_RECHECK) && (await unsure(m2)) && (await isCurrent(m2, after2.tokens?.refresh_token)), after2);
    }

    // 25. A genuine revoke. With the token not marked, Strava's refusal of its first send counts (case 2 removes it after
    // two). With the token marked (a refresh of ours outstanding), it cannot be told from a lost token: nothing is
    // removed, the member is asked to reconnect, and the data goes when they disconnect.
    {
      const m = await member("revoked-unsure");
      const owner = athlete();
      await seed(m, owner, { access: `revoked-${run}`, refresh: `revoked-${run}` });
      await markSent(m);
      await deauthorise(owner);
      const after = await settle(m, (s) => s.conn?.status === "needs_reconnect", 20_000);
      check("Strava genuine revoke while the token is marked: never removed by the checks, asked to reconnect", keptForReconnect(after), after);
      const { data, error } = await (await signedIn(m)).functions.invoke("connections", { body: { action: "disconnect", provider: "strava" } });
      const gone = await state(m);
      check("Strava genuine revoke while the token is marked: the member's disconnect removes the data, tokens and connection", !error && (data as { disconnected?: boolean } | null)?.disconnected === true && !gone.conn && !gone.tokens && gone.strava === 0 && gone.own === 1, { error: error?.message, gone });
    }

    // 26. Activity events: at most ACTIVITY.perMemberHour reads an hour for one member; one past it reads nothing and is
    // queued, and the sweep reads it later (within its own catch-up allowance). An event for an athlete we do not know
    // reads and counts nothing.
    {
      const name = pool("activity");
      const m = await member("activity-cap", name);
      const owner = athlete();
      const seeded = await seed(m, owner, { access: `live-${run}`, refresh: `live-${run}` });
      const counted = async (kind: string) =>
        (await admin.from("strava_deauthorise_budget").select("id", { count: "exact", head: true }).eq("pool", `test:${name}`).eq("kind", kind)).count ?? 0;
      const queue = async () => ((await admin.from("strava_missed_activities").select("activity_id").eq("connection_id", seeded.connection)).data ?? []).map((r) => r.activity_id as string);
      const answers = [];
      for (let i = 0; i <= ACTIVITY.perMemberHour; i++) answers.push((await activity(owner, 8_100_000 + i, "create")).status);
      // A repeat of the queued one takes no more room.
      answers.push((await activity(owner, 8_100_000 + ACTIVITY.perMemberHour, "create")).status);
      answers.push((await activity(athlete(), 8_200_000, "create")).status);
      await Bun.sleep(1_500);
      const read = await counted("activity_event");
      const waiting = await queue();
      check(`Strava activity events: ${ACTIVITY.perMemberHour} an hour read for one member, the next queued once, an unknown athlete counts nothing, all answered`,
        answers.every((s) => s === 200) && read === ACTIVITY.perMemberHour && waiting.length === 1 && waiting[0] === String(8_100_000 + ACTIVITY.perMemberHour), { answers, read, waiting });
      if (sweepSecret) {
        const swept = await secretPost("sweep", { users: [m] });
        const out = (await swept.json().catch(() => ({}))) as { activities?: { read?: number } | null };
        const after = await queue();
        check("Strava activity events: the sweep reads the queued one within its catch-up allowance, and the queue is empty", out.activities?.read === 1 && after.length === 0 && (await counted("activity_catchup")) === 1, { out, after });
      }
    }

    // 27. The review's R10. A reconnect that saves the SAME refresh token while one of our refreshes of it is in flight,
    // and Strava then rotates it. The mark is kept (the sign-in never clears it), and the working pair from the
    // in-flight refresh replaces the stored one, which holds the token it spent. A forged event and two sweeps later
    // remove nothing, and the stored refresh token is the one Strava holds.
    {
      const m = await member("reconnect-same-token");
      const owner = athlete();
      const r0 = await rotating(m, "slow");
      await seed(m, owner, { access: `live-old-${run}`, refresh: r0, expiresAt: hourAgo() });
      const ev = deauthorise(owner); // its check refreshes r0; the fake waits 1 s, then rotates it
      await Bun.sleep(450);
      // The sign-in return, as callback() does it: the connection, then the tokens, with the refresh token Strava held.
      const re = await admin.from("health_connections").upsert({ user_id: m, provider: "strava", status: "connected", external_user_id: owner, last_error: null, deauthorise_after: null }, { onConflict: "user_id,provider" });
      if (re.error) throw new Error(re.error.message);
      const at = new Date().toISOString();
      const saved = await admin.from("health_tokens").upsert({ user_id: m, provider: "strava", access_token: `live-reconnect-${run}`, refresh_token: r0, expires_at: inAnHour(), updated_at: at, refresh_unsure_at: at, refresh_attempt: crypto.randomUUID(), refresh_sent_at: at });
      if (saved.error) throw new Error(saved.error.message);
      await ev;
      const afterRace = await settle(m, (s) => s.tokens?.refresh_token !== r0, 15_000);
      const current = await isCurrent(m, afterRace.tokens?.refresh_token);
      check("Strava reconnect with the same refresh token during our refresh of it: the working pair is kept, not thrown away", current && (await unsure(m)), { afterRace, current });
      // Later the access token runs out; a forged event and two sweeps.
      await admin.from("health_tokens").update({ expires_at: hourAgo() }).eq("user_id", m).eq("provider", "strava");
      await admin.from("health_connections").update({ last_error: null, deauthorise_after: null }).eq("user_id", m).eq("provider", "strava");
      await deauthorise(owner);
      await settle(m, checked, 20_000);
      if (sweepSecret) {
        for (let i = 0; i < 2; i++) {
          await due(m);
          await sweepFor(m);
        }
      }
      const s = await state(m);
      check("Strava reconnect with the same refresh token during our refresh of it: a forged event and two sweeps remove nothing, still connected", !!s.conn && s.conn.status === "connected" && s.strava === 5 && s.own === 1 && (await isCurrent(m, s.tokens?.refresh_token)), s);
    }

    // 28. The review's R9. A refresh-token change written by code that does not know the mark (main's function between
    // `db:push` and `functions:deploy`) keeps the mark, so if that token is dead, a forged event and two sweeps
    // remove nothing.
    {
      const m = await member("old-code-write");
      const owner = athlete();
      await seed(m, owner, { access: `live-old-${run}`, refresh: await rotating(m), expiresAt: hourAgo() });
      await markSent(m); // the migration's mark
      await admin.from("health_tokens").update({ access_token: `live-old2-${run}`, refresh_token: `rotating-${crypto.randomUUID()}`, expires_at: hourAgo() }).eq("user_id", m).eq("provider", "strava");
      const kept = await unsure(m);
      await deauthorise(owner);
      await settle(m, (s) => s.conn?.status === "needs_reconnect" || checked(s), 20_000);
      if (sweepSecret) {
        for (let i = 0; i < 2; i++) {
          await due(m);
          await sweepFor(m);
        }
      }
      const s = await state(m);
      check("Strava refresh token changed by code that does not mark: the mark is kept, and nothing is removed", kept && !!s.conn && s.strava === 5 && s.own === 1 && !!s.tokens, { kept, s });
    }

    // 29. The fourth review's R14. A connected member with an unmarked token taps Connect again; the code exchange makes
    // Strava drop the refresh token we hold, and its answer never reaches us. The callback marked the held token before
    // it sent the code, so the dead token is marked: a forged event and two sweeps remove nothing.
    {
      const m = await member("exchange-lost");
      const owner = athlete();
      const r1 = await rotating(m);
      await seed(m, owner, { access: `live-old-${run}`, refresh: r1 });
      const wasUnsure = await unsure(m);
      const st = `fn-cb-${crypto.randomUUID()}`;
      const s0 = await admin.from("oauth_states").insert({ state: st, user_id: m, provider: "strava" });
      if (s0.error) throw new Error(s0.error.message);
      const q = new URLSearchParams({ state: st, code: `rotating-lost-${crypto.randomUUID()}`, scope: "read,activity:read_all" });
      const back = await functionsFetch(`${url}/functions/v1/connections/callback/strava?${q}`, { redirect: "manual" });
      const location = back.headers.get("location") ?? "";
      const afterExchange = await state(m);
      const dead = !(await isCurrent(m, afterExchange.tokens?.refresh_token));
      const marked = await unsure(m);
      check("Strava code exchange lost after Strava dropped our refresh token: back to the app with an error, the held token kept and marked",
        !wasUnsure && back.status === 302 && location.includes("result=error") && afterExchange.tokens?.refresh_token === r1 && dead && marked, { wasUnsure, status: back.status, location, afterExchange, dead, marked });
      await admin.from("health_tokens").update({ expires_at: hourAgo() }).eq("user_id", m).eq("provider", "strava");
      await deauthorise(owner);
      await settle(m, (s) => s.conn?.status === "needs_reconnect" || checked(s), 20_000);
      if (sweepSecret) {
        for (let i = 0; i < 2; i++) {
          await due(m);
          await sweepFor(m);
        }
      }
      const s = await state(m);
      check("Strava code exchange lost after Strava dropped our refresh token: a forged event and two sweeps remove nothing", !!s.conn && s.conn.last_error !== DEAUTHORISED && s.strava === 5 && s.own === 1 && !!s.tokens, s);
    }

    // 31. The fifth review's R16. The member connects again; while the code exchange is on its way, a refresh of ours
    // starts (a forged event's check), is answered first and rotates the token. Its saved pair must not clear the mark
    // the sign-in return wrote. Then the exchange ends that new token and the sign-in return fails: the dead token is
    // still marked, so a forged event and two sweeps remove nothing.
    {
      const m = await member("exchange-window");
      const owner = athlete();
      const r0 = await rotating(m, "slow");
      await seed(m, owner, { access: `live-old-${run}`, refresh: r0, expiresAt: hourAgo() });
      const wasUnsure = await unsure(m);
      const st = `fn-cb-${crypto.randomUUID()}`;
      const s0 = await admin.from("oauth_states").insert({ state: st, user_id: m, provider: "strava" });
      if (s0.error) throw new Error(s0.error.message);
      const q = new URLSearchParams({ state: st, code: `rotating-lost-slow-${crypto.randomUUID()}`, scope: "read,activity:read_all" });
      const cb = functionsFetch(`${url}/functions/v1/connections/callback/strava?${q}`, { redirect: "manual" });
      await Bun.sleep(1_000); // the mark is written, and the exchange is waiting
      await deauthorise(owner); // its check refreshes r0; the fake waits 1 s, then rotates it
      const refreshed = await settle(m, (s) => s.tokens?.refresh_token !== r0, 10_000);
      const markedMidway = await unsure(m);
      const back = await cb;
      const after = await state(m);
      const dead = !(await isCurrent(m, after.tokens?.refresh_token));
      const marked = await unsure(m);
      check("Strava refresh during the code exchange: rotated and saved, but the sign-in return's mark stays; the exchange then ends that token and it is still marked",
        !wasUnsure && refreshed.tokens?.refresh_token !== r0 && markedMidway && back.status === 302 && (back.headers.get("location") ?? "").includes("result=error") && after.tokens?.refresh_token === refreshed.tokens?.refresh_token && dead && marked,
        { wasUnsure, refreshed: refreshed.tokens, markedMidway, status: back.status, after, dead, marked });
      await admin.from("health_tokens").update({ expires_at: hourAgo() }).eq("user_id", m).eq("provider", "strava");
      await admin.from("health_connections").update({ last_error: null, deauthorise_after: null }).eq("user_id", m).eq("provider", "strava");
      await deauthorise(owner);
      await settle(m, (s) => s.conn?.status === "needs_reconnect" || checked(s), 20_000);
      if (sweepSecret) {
        for (let i = 0; i < 2; i++) {
          await due(m);
          await sweepFor(m);
        }
      }
      const s = await state(m);
      check("Strava refresh during the code exchange: a forged event and two sweeps later remove nothing", !!s.conn && s.conn.last_error !== DEAUTHORISED && s.strava === 5 && s.own === 1 && !!s.tokens, s);
    }

    // 30. The queue of missed activity events holds at most MISSED_PER_MEMBER a member, even with events at once.
    {
      const m = await member("queue-cap");
      const seeded = await seed(m, athlete(), { access: `live-${run}`, refresh: `live-${run}` });
      const ids = Array.from({ length: MISSED_PER_MEMBER + 15 }, (_, i) => String(8_300_000 + i));
      const answers = await Promise.all(ids.map((id) => admin.rpc("strava_queue_missed", { p_connection: seeded.connection, p_activity: id, p_limit: MISSED_PER_MEMBER })));
      const taken = answers.filter((a) => a.data === true).length;
      const errors = answers.filter((a) => a.error).map((a) => a.error?.message);
      const held = ((await admin.from("strava_missed_activities").select("activity_id").eq("connection_id", seeded.connection)).data ?? []).map((r) => r.activity_id as string);
      const repeat = await admin.rpc("strava_queue_missed", { p_connection: seeded.connection, p_activity: held[0] ?? "", p_limit: MISSED_PER_MEMBER });
      const heldAfter = (await admin.from("strava_missed_activities").select("activity_id", { count: "exact", head: true }).eq("connection_id", seeded.connection)).count;
      check(`Strava missed-event queue: ${ids.length} at once, exactly ${MISSED_PER_MEMBER} held, a repeat of a held one is on the queue and takes no room`,
        errors.length === 0 && taken === MISSED_PER_MEMBER && held.length === MISSED_PER_MEMBER && repeat.data === true && heldAfter === MISSED_PER_MEMBER, { taken, errors, held: held.length, repeat: repeat.data, heldAfter });
    }
  } finally {
    for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  }
}
