// Connected apps: Strava and Google Health. Sign-in (OAuth), sync, Strava's webhook and disconnect. Tokens are kept in
// health_tokens and never sent to the phone. Health Connect is on the phone and does not come through here, except
// to be listed.
//
// POST (signed in) { action: "status" | "start" | "sync" | "disconnect" | "strava-subscribe", provider? }
// GET  /connections/callback/{strava|google_health}?code&state   the OAuth return, then back to the app
// GET  /connections/strava/webhook                                Strava's subscription check
// POST /connections/strava/webhook                                Strava's activity and deauthorise events
import {
  canConnect, GOOGLE_HEALTH_BETA_CAP, GOOGLE_HEALTH_SETUP_URL, PROVIDERS, syncWindow, worthImporting, type Provider,
} from "../../../packages/core/src/activity-sources.ts";
import { runGameSync } from "../_shared/game-sync.ts";
import { deleteActivity, deleteSourceData, dropDuplicates, writeActivity, writeBodyReading, writeDaily, writeSleep } from "../_shared/health-import.ts";
import { importedReading } from "../../../packages/core/src/body-metrics.ts";
import { isTestData } from "../../../packages/core/src/moderation.ts";
import {
  afterProbe, DEAUTHORISE_CHECK, DEAUTHORISED, deauthoriseStep, fromOurSubscription, isDeauthoriseEvent, probeStravaAccess, statusPatch, SWEEP_BATCH, SWEEP_MIN_AGE_MS, sweepStep,
} from "../../../packages/core/src/strava-deauthorise.ts";
import { ageOn } from "../../../packages/core/src/game-replay.ts";
import { adminClient, caller, corsHeaders, json } from "../_shared/http.ts";
import * as google from "./google-health.ts";
import * as strava from "./strava.ts";
import { t, speaks } from "../_shared/i18n.ts";

type Admin = ReturnType<typeof adminClient>;
type Remote = Exclude<Provider, "health_connect">;

const APP_RETURN = "fourcore://connected";
/** A sync asked for by the phone within this long of the last one does nothing. */
const SYNC_GAP_MS = 10 * 60_000;
const STATE_TTL_MS = 15 * 60_000;

const baseUrl = () => `${Deno.env.get("SUPABASE_URL")}/functions/v1/connections`;
const callbackUrl = (p: Remote) => `${baseUrl()}/callback/${p}`;
const isRemote = (p: unknown): p is Remote => p === "strava" || p === "google_health";

/** Feature flags. Google Health is on once its secret is set, and capped during the beta. Strava once its app exists. */
function flags() {
  const capEnv = Deno.env.get("GOOGLE_HEALTH_CAP");
  return {
    google_health: { enabled: google.hasSecret() && Deno.env.get("GOOGLE_HEALTH_ENABLED") !== "0", cap: capEnv === "none" ? null : Number(capEnv ?? GOOGLE_HEALTH_BETA_CAP) },
    strava: { enabled: strava.configured() && Deno.env.get("STRAVA_ENABLED") !== "0", cap: null as number | null },
  };
}

/** Strava's webhook check token, derived from the function's own secret so there is nothing more to set. */
async function stravaVerifyToken(): Promise<string> {
  const seed = `strava-webhook:${Deno.env.get("STRAVA_CLIENT_SECRET") ?? ""}:${Deno.env.get("SUPABASE_URL")}`;
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(seed)));
  return [...hash.slice(0, 16)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function backToApp(provider: Remote, result: "ok" | "not_linked" | "denied" | "error" | "full"): Response {
  const u = new URL(APP_RETURN);
  u.searchParams.set("provider", provider);
  u.searchParams.set("result", result);
  if (result === "not_linked") u.searchParams.set("setup", GOOGLE_HEALTH_SETUP_URL);
  return new Response(null, { status: 302, headers: { Location: u.toString() } });
}

const log = (event: string, data: Record<string, unknown>) => console.log(JSON.stringify({ event, ...data }));

// ---------------------------------------------------------------- Tokens

async function saveTokens(admin: Admin, userId: string, provider: Remote, t: { accessToken: string; refreshToken: string | null; expiresAt: string | null }) {
  const { error } = await admin.from("health_tokens").upsert({ user_id: userId, provider, access_token: t.accessToken, refresh_token: t.refreshToken, expires_at: t.expiresAt, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

class LostError extends Error {}

/** A live access token for the member, refreshed when it is about to run out. */
async function accessToken(admin: Admin, userId: string, provider: Remote): Promise<string> {
  const { data, error } = await admin.from("health_tokens").select("access_token, refresh_token, expires_at").eq("user_id", userId).eq("provider", provider).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new LostError("No token");
  if (data.expires_at && Date.parse(data.expires_at) > Date.now()) return data.access_token;
  if (!data.refresh_token) throw new LostError("No refresh token");
  try {
    const t = provider === "strava" ? await strava.refresh(data.refresh_token) : await google.refresh(data.refresh_token);
    await saveTokens(admin, userId, provider, { accessToken: t.accessToken, refreshToken: t.refreshToken ?? data.refresh_token, expiresAt: t.expiresAt });
    return t.accessToken;
  } catch (e) {
    if ((e instanceof strava.StravaTokenError || e instanceof google.TokenError) && e.lost) throw new LostError(e.message);
    throw e;
  }
}

/**
 * A sync's or an activity event's change to a connection. A removal mark is never cleared or overwritten here
 * (statusPatch in core): a connection marked DEAUTHORISED is left alone, and one waiting on DEAUTHORISE_CHECK keeps its
 * mark. The write happens only while last_error is still what was read, so a mark saved by the webhook in between is
 * not lost either: the read is tried again.
 */
async function setStatus(admin: Admin, userId: string, provider: Provider, patch: Record<string, unknown>) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await admin.from("health_connections").select("last_error").eq("user_id", userId).eq("provider", provider).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return;
    const lastError = (data.last_error as string | null) ?? null;
    const write = statusPatch(lastError, patch);
    if (!write) return;
    const q = admin.from("health_connections").update(write).eq("user_id", userId).eq("provider", provider);
    const { data: done, error: e } = await (lastError === null ? q.is("last_error", null) : q.eq("last_error", lastError)).select("id");
    if (e) throw new Error(e.message);
    if (done?.length) return;
  }
}

// ---------------------------------------------------------------- Sync

/** The member's age today, for the under-18 rules. 0 when unknown, which counts as under 18. */
async function memberAge(admin: Admin, userId: string): Promise<number> {
  const { data } = await admin.from("profiles").select("date_of_birth").eq("id", userId).maybeSingle();
  return ageOn((data?.date_of_birth as string | null) ?? null, Date.now());
}

/** Brings in what is new from one service. Returns counts. Marks the connection lost when the grant is gone. */
async function syncProvider(admin: Admin, userId: string, provider: Remote, lastSyncedAt: number | null): Promise<{ inserted: number; updated: number; skipped: number; nights: number; days: number; readings: number }> {
  const counts = { inserted: 0, updated: 0, skipped: 0, nights: 0, days: 0, readings: 0 };
  const now = Date.now();
  const window = syncWindow(lastSyncedAt, now);
  const fromDate = new Date(window.from).toISOString().slice(0, 10);
  const touched = new Set<string>();
  try {
    const token = await accessToken(admin, userId, provider);
    const activities = provider === "strava"
      ? (await strava.activitiesSince(token, window.from)).flatMap((a) => strava.toImported(a) ?? [])
      : await google.exercises(token, fromDate);
    for (const { activity, date } of activities) {
      if (!worthImporting(activity)) continue;
      counts[await writeActivity(admin, userId, activity, date)]++;
      touched.add(date);
    }
    if (provider === "google_health") {
      for (const night of await google.sleeps(token, new Date(window.from).toISOString())) if (await writeSleep(admin, userId, "google_health", night)) counts.nights++;
      const days = await google.dailyFigures(token, fromDate, new Date(now + 86_400_000).toISOString().slice(0, 10));
      await writeDaily(admin, userId, "google_health", days);
      counts.days = days.length;
      // Smart scale readings, never over one entered by hand. Body fat only for adults (importedReading).
      const age = await memberAge(admin, userId);
      for (const r of await google.bodyReadings(token, new Date(window.from).toISOString())) {
        const reading = importedReading(r, "google_health", age);
        if (reading && (await writeBodyReading(admin, userId, reading))) counts.readings++;
      }
    }
    for (const date of touched) await dropDuplicates(admin, userId, date);
    await setStatus(admin, userId, provider, { status: "connected", last_synced_at: new Date(now).toISOString(), last_error: null });
  } catch (e) {
    if (e instanceof LostError) {
      await setStatus(admin, userId, provider, { status: "needs_reconnect", last_error: "Access was removed or ran out." });
      return counts;
    }
    if (e instanceof google.NotLinkedError) {
      await setStatus(admin, userId, provider, { status: "not_linked", last_error: null });
      return counts;
    }
    await setStatus(admin, userId, provider, { last_error: String(e instanceof Error ? e.message : e).slice(0, 300) });
    throw e;
  }
  if (counts.inserted || counts.updated || counts.nights || counts.readings) await runGameSync(admin, userId);
  log("health-sync", { userId, provider, ...counts });
  return counts;
}

// ---------------------------------------------------------------- Requests

async function status(admin: Admin, userId: string) {
  const f = flags();
  const { data, error } = await admin.from("health_connections").select("provider, status, connected_at, last_synced_at, last_error").eq("user_id", userId);
  if (error) throw new Error(error.message);
  const mine = new Map((data ?? []).map((r) => [r.provider, r]));
  return PROVIDERS.map((p) => ({
    provider: p.id,
    name: p.name,
    what: p.what,
    platform: p.platform,
    available: p.id === "health_connect" ? true : f[p.id].enabled,
    status: mine.get(p.id)?.status ?? null,
    lastSyncedAt: mine.get(p.id)?.last_synced_at ?? null,
  }));
}

async function start(admin: Admin, userId: string, provider: Remote) {
  const f = flags()[provider];
  const { count } = await admin.from("health_connections").select("*", { count: "exact", head: true }).eq("provider", provider).eq("status", "connected");
  const { data: mine } = await admin.from("health_connections").select("status").eq("user_id", userId).eq("provider", provider).maybeSingle();
  const ok = canConnect({ provider, enabled: f.enabled, connectedCount: count ?? 0, cap: f.cap, alreadyConnected: !!mine });
  if (!ok.ok) return json({ error: ok.reason === "full" ? t("errors:server.googleHealthFull") : t("errors:server.notAvailableYet"), reason: ok.reason }, 409);
  const state = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
  await admin.from("oauth_states").delete().lt("created_at", new Date(Date.now() - STATE_TTL_MS).toISOString());
  const { error } = await admin.from("oauth_states").insert({ state, user_id: userId, provider });
  if (error) throw new Error(error.message);
  const url = provider === "strava" ? strava.authorizeUrl(callbackUrl("strava"), state) : google.authorizeUrl(callbackUrl("google_health"), state);
  return json({ url, returnUrl: APP_RETURN });
}

async function callback(admin: Admin, provider: Remote, url: URL): Promise<Response> {
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code");
  const { data: s } = await admin.from("oauth_states").delete().eq("state", state).eq("provider", provider).select("user_id, created_at").maybeSingle();
  if (!s || Date.now() - Date.parse(s.created_at) > STATE_TTL_MS) return backToApp(provider, "error");
  if (!code || url.searchParams.get("error")) return backToApp(provider, "denied");
  const userId = s.user_id as string;
  try {
    if (provider === "strava") {
      // Strava lists the scopes the member actually ticked. Without activity reading there is nothing to import.
      const granted = (url.searchParams.get("scope") ?? "").split(",");
      if (!granted.includes("activity:read_all") && !granted.includes("activity:read")) return backToApp(provider, "denied");
      // A removal Strava asked for that has not finished is finished first, so a new connection never keeps old data.
      // If that fails, the member goes back to the app with a plain error and connects again later.
      await finishDeauthorise(admin, userId);
      const t = await strava.exchangeCode(code);
      // The connection first: it clears any mark, so a removal still running elsewhere (strava_finish_removal deletes
      // tokens only while the mark is there) can no longer take the new tokens saved just after.
      const linked = await admin.from("health_connections").upsert({ user_id: userId, provider: "strava", status: "connected", external_user_id: t.athleteId, scopes: granted, connected_at: new Date().toISOString(), last_error: null }, { onConflict: "user_id,provider" });
      if (linked.error) throw new Error(linked.error.message);
      await saveTokens(admin, userId, "strava", t);
    } else {
      const t = await google.exchangeCode(code, callbackUrl("google_health"));
      try {
        await google.identity(t.accessToken);
      } catch (e) {
        if (e instanceof google.NotLinkedError) {
          // Google's guidance: do not keep the grant of an account with no Google Health. Ask them to set it up first.
          await google.revoke(t.refreshToken ?? t.accessToken);
          await admin.from("health_connections").upsert({ user_id: userId, provider: "google_health", status: "not_linked", scopes: [], last_error: null }, { onConflict: "user_id,provider" });
          return backToApp(provider, "not_linked");
        }
        throw e;
      }
      await saveTokens(admin, userId, "google_health", t);
      await admin.from("health_connections").upsert({ user_id: userId, provider: "google_health", status: "connected", scopes: t.scopes, connected_at: new Date().toISOString(), last_error: null }, { onConflict: "user_id,provider" });
    }
    // The first two weeks come in now, so the member sees them on return. A slow service finishes on the next sync.
    await Promise.race([syncProvider(admin, userId, provider, null).catch((e) => log("health-sync-failed", { userId, provider, error: String(e) })), new Promise((r) => setTimeout(r, 20_000))]);
    return backToApp(provider, "ok");
  } catch (e) {
    log("health-connect-failed", { userId, provider, error: String(e instanceof Error ? e.message : e).slice(0, 300) });
    return backToApp(provider, "error");
  }
}

async function sync(admin: Admin, userId: string, only: Remote | null, force: boolean) {
  const { data } = await admin.from("health_connections").select("provider, status, last_synced_at").eq("user_id", userId).in("provider", only ? [only] : ["strava", "google_health"]);
  const out: Record<string, unknown> = {};
  for (const row of data ?? []) {
    if (row.status !== "connected" || !isRemote(row.provider)) continue;
    const last = row.last_synced_at ? Date.parse(row.last_synced_at) : null;
    if (!force && last !== null && Date.now() - last < SYNC_GAP_MS) {
      out[row.provider] = "recent";
      continue;
    }
    out[row.provider] = await syncProvider(admin, userId, row.provider, last);
  }
  return out;
}

/**
 * Revokes access at the service, then deletes everything imported from it, then the tokens and the connection. The data
 * goes first: if a delete fails, the connection is still there and the member can disconnect again, so Strava data is
 * never left behind with the connection gone.
 */
async function disconnect(admin: Admin, userId: string, provider: Remote) {
  const { data: t } = await admin.from("health_tokens").select("access_token, refresh_token").eq("user_id", userId).eq("provider", provider).maybeSingle();
  if (t) {
    if (provider === "strava") {
      const live = await accessToken(admin, userId, "strava").catch(() => t.access_token);
      await strava.deauthorize(live);
    } else await google.revoke(t.refresh_token ?? t.access_token);
  }
  await deleteSourceData(admin, userId, provider);
  await admin.from("health_tokens").delete().eq("user_id", userId).eq("provider", provider);
  await admin.from("health_connections").delete().eq("user_id", userId).eq("provider", provider);
  await runGameSync(admin, userId);
  log("health-disconnected", { userId, provider });
}

// ---------------------------------------------------------------- Strava webhook

type StravaEvent = { object_type?: string; object_id?: number; aspect_type?: string; owner_id?: number; subscription_id?: number; updates?: Record<string, string> };
type StravaConnection = { id: string; user_id: string; status: string; last_error: string | null };

// A deauthorise event is not trusted on its own (anyone can post one, and athlete ids are public): see the rule in
// packages/core/src/strava-deauthorise.ts. The connection's last_error carries the state: DEAUTHORISE_CHECK while
// Strava has not yet confirmed (nothing is removed), DEAUTHORISED once it has. A confirmed removal stopped part-way is
// finished by the member's next call to this function or, if they never come back, by the hourly sweep
// (private.strava_sweep_tick, POST /connections/strava/sweep).

/** How long the webhook waits for the check and removal before it answers: Strava wants an answer within 2 s. */
const WEBHOOK_WAIT_MS = 1_000;

async function stravaConnection(admin: Admin, e: StravaEvent): Promise<StravaConnection | null> {
  const { data, error } = await admin.from("health_connections").select("id, user_id, status, last_error").eq("provider", "strava").eq("external_user_id", String(e.owner_id ?? "")).maybeSingle();
  if (error) throw new Error(error.message);
  return data as StravaConnection | null;
}

/** Whether the member is a test account, whose Strava calls go to the fake (strava.ts). */
async function isTestAccount(admin: Admin, userId: string): Promise<boolean> {
  const { data } = await admin.auth.admin.getUserById(userId);
  return isTestData(data?.user?.app_metadata);
}

/**
 * Asks Strava whether the member's access is really gone, then acts: removes everything if it is, clears the check if
 * the token still works, and leaves the check for the sweep if Strava could not be asked. Every step is fenced on the
 * mark, so a member who reconnects meanwhile (which clears it) keeps the new connection.
 */
async function confirmDeauthorise(admin: Admin, conn: Pick<StravaConnection, "id" | "user_id">): Promise<"removed" | "kept" | "waiting" | "fenced"> {
  const { data: held, error } = await admin.from("health_tokens").select("access_token, refresh_token, expires_at").eq("user_id", conn.user_id).eq("provider", "strava").maybeSingle();
  if (error) throw new Error(error.message);
  const fake = await isTestAccount(admin, conn.user_id);
  const result = await probeStravaAccess(
    held ? { accessToken: held.access_token, refreshToken: held.refresh_token, expiresAt: held.expires_at ? Date.parse(held.expires_at) : null } : null,
    Date.now(),
    {
      refresh: (rt) => strava.refreshAnswer(rt, fake),
      read: (at) => strava.readAnswer(at, fake),
      // Only over the token that was read: a reconnect's new tokens are never replaced by a refresh of the old ones.
      save: async (t) => {
        const { error: e } = await admin.from("health_tokens")
          .update({ access_token: t.accessToken, refresh_token: t.refreshToken, expires_at: t.expiresAt === null ? null : new Date(t.expiresAt).toISOString(), updated_at: new Date().toISOString() })
          .eq("user_id", conn.user_id).eq("provider", "strava").eq("access_token", held!.access_token);
        if (e) throw new Error(e.message);
      },
    },
  );
  const action = afterProbe(result);
  if (action === "retry") {
    log("strava-deauthorise-waiting", { reason: result });
    return "waiting";
  }
  if (action === "keep") {
    // The token still works: the event was not from Strava, or the member has connected again. Nothing personal logged.
    const { error: ke } = await admin.from("health_connections").update({ last_error: null }).eq("id", conn.id).eq("last_error", DEAUTHORISE_CHECK);
    if (ke) throw new Error(ke.message);
    log("strava-deauthorise-ignored", { reason: "access-still-works" });
    return "kept";
  }
  const { data: marked, error: me } = await admin.from("health_connections").update({ status: "needs_reconnect", last_error: DEAUTHORISED }).eq("id", conn.id).eq("last_error", DEAUTHORISE_CHECK).select("id");
  if (me) throw new Error(me.message);
  if (!marked?.length) {
    log("strava-deauthorise-fenced", { step: "confirm" });
    return "fenced";
  }
  return (await removeStrava(admin, conn)) ? "removed" : "fenced";
}

/**
 * Removes everything from a Strava connection marked DEAUTHORISED: the data first (checked, see deleteSourceData), then
 * the tokens and the connection together (strava_finish_removal, only while that same connection is still marked),
 * then XP is replayed. A failure part-way leaves the connection, marked, for a retry. Safe to run again, and to run
 * twice at once. A member who reconnects meanwhile clears the mark, and the removal stops before it touches the new
 * connection. Returns whether it finished.
 */
async function removeStrava(admin: Admin, conn: Pick<StravaConnection, "id" | "user_id">): Promise<boolean> {
  const stillMarked = async () => {
    const { data, error } = await admin.from("health_connections").select("id").eq("id", conn.id).eq("last_error", DEAUTHORISED).maybeSingle();
    if (error) throw new Error(error.message);
    return !!data;
  };
  if (!(await stillMarked())) return false;
  try {
    await deleteSourceData(admin, conn.user_id, "strava", { stillMarked });
  } catch (e) {
    // Part of the data may be gone: XP is replayed from what is left before the error goes up.
    await runGameSync(admin, conn.user_id).catch(() => undefined);
    throw e;
  }
  const { data: finished, error } = await admin.rpc("strava_finish_removal", { p_user: conn.user_id, p_connection: conn.id });
  if (error) throw new Error(error.message);
  await runGameSync(admin, conn.user_id);
  log(finished ? "strava-deauthorised" : "strava-deauthorise-fenced", finished ? { userId: conn.user_id } : { step: "finish" });
  return finished === true;
}

/** Finishes a confirmed removal, if one is still marked on the member's Strava connection. */
async function finishDeauthorise(admin: Admin, userId: string) {
  const { data, error } = await admin.from("health_connections").select("id, last_error").eq("user_id", userId).eq("provider", "strava").maybeSingle();
  if (error) throw new Error(error.message);
  if (data?.last_error === DEAUTHORISED) await removeStrava(admin, { id: data.id, user_id: userId });
}

/**
 * A deauthorise event. Returns the work under way, to wait for, or null when there is none. Throws if the check mark could not be
 * saved, so the webhook answers an error and Strava sends the event again.
 */
async function stravaDeauthorise(admin: Admin, e: StravaEvent): Promise<{ work: Promise<unknown> } | null> {
  const ours = Deno.env.get("STRAVA_SUBSCRIPTION_ID");
  // Before any read, so events from elsewhere cost nothing.
  if (!fromOurSubscription(e.subscription_id, ours)) {
    log("strava-deauthorise-ignored", { reason: "subscription" });
    return null;
  }
  const conn = await stravaConnection(admin, e);
  const step = deauthoriseStep({ subscriptionId: e.subscription_id, ours, connection: conn ? { lastError: conn.last_error } : null });
  if (step === "ignore_unknown" || step === "ignore_subscription" || !conn) {
    log("strava-deauthorise-ignored", { reason: step === "ignore_subscription" ? "subscription" : "unknown-athlete" });
    return null;
  }
  if (step === "already_checking") return null;
  if (step === "finish") return { work: removeStrava(admin, conn) };
  // Saved before the answer: if the function is stopped after it, the sweep asks Strava later.
  const { error } = await admin.from("health_connections").update({ last_error: DEAUTHORISE_CHECK }).eq("id", conn.id).or(`last_error.is.null,last_error.not.in.(${DEAUTHORISED},${DEAUTHORISE_CHECK})`);
  if (error) throw new Error(error.message);
  return { work: confirmDeauthorise(admin, conn) };
}

/**
 * The hourly sweep: finishes confirmed removals for members who never came back, and asks Strava again about checks
 * that could not be confirmed. At most SWEEP_BATCH connections a run, oldest mark first; a mark younger than
 * SWEEP_MIN_AGE_MS is left to the webhook run that wrote it. Safe to run twice at once. A connection the member has
 * reconnected has no mark, so it is never picked, and every step is fenced on the mark. `users` and `minAgeMs` are for
 * the tests (the caller holds the sweep secret either way).
 */
async function sweep(admin: Admin, opts: { users?: string[]; minAgeMs?: number }) {
  const minAge = typeof opts.minAgeMs === "number" && opts.minAgeMs >= 0 ? opts.minAgeMs : SWEEP_MIN_AGE_MS;
  const now = Date.now();
  let q = admin.from("health_connections").select("id, user_id, last_error, updated_at").eq("provider", "strava").in("last_error", [DEAUTHORISED, DEAUTHORISE_CHECK]).lte("updated_at", new Date(now - minAge).toISOString());
  if (opts.users?.length) q = q.in("user_id", opts.users.slice(0, SWEEP_BATCH));
  const { data, error } = await q.order("updated_at").limit(SWEEP_BATCH);
  if (error) throw new Error(error.message);
  const out = { removed: 0, kept: 0, waiting: 0, fenced: 0, failed: 0 };
  for (const row of (data ?? []) as Array<{ id: string; user_id: string; last_error: string | null; updated_at: string }>) {
    const step = sweepStep({ lastError: row.last_error, updatedAt: Date.parse(row.updated_at) }, now, minAge);
    if (!step) continue;
    try {
      const done = step === "finish" ? ((await removeStrava(admin, row)) ? "removed" : "fenced") : await confirmDeauthorise(admin, row);
      out[done]++;
      if (done === "waiting") await touch(admin, row);
    } catch (e) {
      out.failed++;
      log("strava-sweep-failed", { step, error: String(e instanceof Error ? e.message : e).slice(0, 300) });
      await touch(admin, row);
    }
  }
  log("strava-sweep", out);
  return out;
}

/** Moves a connection to the back of the sweep's queue, mark unchanged, so one that keeps failing never blocks others. */
async function touch(admin: Admin, row: { id: string; last_error: string | null }) {
  if (row.last_error) await admin.from("health_connections").update({ last_error: row.last_error }).eq("id", row.id).eq("last_error", row.last_error);
}

/** Compares without stopping at the first difference. */
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function stravaEvent(admin: Admin, e: StravaEvent) {
  const conn = await stravaConnection(admin, e);
  if (!conn) return;
  const userId = conn.user_id;
  if (e.object_type !== "activity" || !e.object_id || conn.status !== "connected") return;
  const id = String(e.object_id);
  if (e.aspect_type === "delete") {
    await deleteActivity(admin, userId, "Strava", id);
  } else {
    try {
      const token = await accessToken(admin, userId, "strava");
      const a = strava.toImported(await strava.activity(token, id));
      if (!a || !worthImporting(a.activity)) {
        // Changed to something we do not import (a run edited into a swim): take it back out.
        await deleteActivity(admin, userId, "Strava", id);
      } else {
        await writeActivity(admin, userId, a.activity, a.date);
        await dropDuplicates(admin, userId, a.date);
      }
    } catch (err) {
      if (err instanceof LostError) {
        await setStatus(admin, userId, "strava", { status: "needs_reconnect" });
        return;
      }
      throw err;
    }
  }
  await setStatus(admin, userId, "strava", { last_synced_at: new Date().toISOString() });
  await runGameSync(admin, userId);
}

// ---------------------------------------------------------------- Routing

Deno.serve(speaks(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const url = new URL(req.url);
  const path = url.pathname.replace(/^.*\/connections/, "");
  const admin = adminClient();

  try {
    const cb = path.match(/^\/callback\/(strava|google_health)$/);
    // The sign-in return always goes back to the app, with a plain error if anything failed: never JSON in the browser.
    if (req.method === "GET" && cb) {
      return await callback(admin, cb[1] as Remote, url).catch((e) => {
        log("health-connect-failed", { provider: cb[1], error: String(e instanceof Error ? e.message : e).slice(0, 300) });
        return backToApp(cb[1] as Remote, "error");
      });
    }

    // pg_cron's hourly sweep (private.strava_sweep_tick), with the shared secret from Vault. Nothing else may call it.
    if (path === "/strava/sweep") {
      if (req.method !== "POST") return json({ error: "Use POST." }, 405);
      const secret = Deno.env.get("STRAVA_SWEEP_SECRET");
      if (!secret || !same(req.headers.get("x-sweep-secret") ?? "", secret)) return json({ error: "Not allowed." }, 401);
      const body = (await req.json().catch(() => ({}))) as { users?: unknown; minAgeMs?: unknown };
      const users = Array.isArray(body.users) ? body.users.filter((u): u is string => typeof u === "string") : undefined;
      return json(await sweep(admin, { users, minAgeMs: typeof body.minAgeMs === "number" ? body.minAgeMs : undefined }));
    }

    if (path === "/strava/webhook") {
      if (req.method === "GET") {
        if (url.searchParams.get("hub.verify_token") !== (await stravaVerifyToken())) return json({ error: "Wrong token." }, 403);
        return json({ "hub.challenge": url.searchParams.get("hub.challenge") });
      }
      if (req.method === "POST") {
        const event = (await req.json().catch(() => ({}))) as StravaEvent;
        if (isDeauthoriseEvent(event)) {
          // Someone says the member removed 4Core in Strava's settings. The check mark is saved before the answer (if it
          // cannot be, the answer is an error and Strava sends the event again). Strava is then asked, and the answer
          // waits up to WEBHOOK_WAIT_MS; anything still running after that, if stopped, is picked up by the sweep.
          const running = await stravaDeauthorise(admin, event);
          if (running) {
            const work = running.work.catch((e) => log("strava-deauthorise-failed", { error: String(e instanceof Error ? e.message : e).slice(0, 300) }));
            // deno-lint-ignore no-explicit-any
            (globalThis as any).EdgeRuntime?.waitUntil?.(work);
            await Promise.race([work, new Promise((r) => setTimeout(r, WEBHOOK_WAIT_MS))]);
          }
          return json({ ok: true });
        }
        // Activity events from another subscription are dropped too (an activity delete removes that activity here).
        if (!fromOurSubscription(event.subscription_id, Deno.env.get("STRAVA_SUBSCRIPTION_ID"))) return json({ ok: true });
        // Strava wants an answer within two seconds: the work carries on after it. An activity missed here comes in
        // with the next sync.
        const work = stravaEvent(admin, event).catch((e) => log("strava-event-failed", { error: String(e).slice(0, 300), aspect: event.aspect_type }));
        // deno-lint-ignore no-explicit-any
        (globalThis as any).EdgeRuntime?.waitUntil?.(work);
        return json({ ok: true });
      }
    }

    if (req.method !== "POST") return json({ error: "Use POST." }, 405);
    const me = await caller(req);
    if (!me) return json({ error: t("errors:server.signInConnections") }, 401);
    const body = (await req.json().catch(() => ({}))) as { action?: string; provider?: string; force?: boolean };
    // A removal Strava asked for that was stopped part-way is finished before anything else. If it fails again the mark
    // stays for the next call, and the member's request still goes ahead.
    await finishDeauthorise(admin, me.id).catch((e) => log("strava-deauthorise-failed", { error: String(e).slice(0, 300) }));

    switch (body.action) {
      case "status":
        return json({ providers: await status(admin, me.id) });
      case "start":
        if (!isRemote(body.provider)) return json({ error: t("errors:server.unknownApp") }, 400);
        return await start(admin, me.id, body.provider);
      case "sync":
        return json({ synced: await sync(admin, me.id, isRemote(body.provider) ? body.provider : null, body.force === true), providers: await status(admin, me.id) });
      case "disconnect":
        if (!isRemote(body.provider)) return json({ error: t("errors:server.unknownApp") }, 400);
        await disconnect(admin, me.id, body.provider);
        return json({ disconnected: true, providers: await status(admin, me.id) });
      case "strava-subscribe": {
        const { data: isAdmin } = await admin.from("admins").select("user_id").eq("user_id", me.id).maybeSingle();
        if (!isAdmin) return json({ error: "Admins only." }, 403);
        if (!strava.configured()) return json({ error: "Set STRAVA_CLIENT_ID and STRAVA_CLIENT_SECRET first." }, 409);
        return json(await strava.subscribe(`${baseUrl()}/strava/webhook`, await stravaVerifyToken()));
      }
      default:
        return json({ error: "Unknown action." }, 400);
    }
  } catch (error) {
    console.error(error);
    return json({ error: t("errors:server.appUnreachable") }, 500);
  }
}));
