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
  ACTIVITY, BRAKE_HOLD_MS, BRAKE_RETRY_MS, budgetPool, CATCH_UP, catchUpAfter, CHECKS_PER_HOUR, CLAIM_LEASE_MS, DEAUTHORISE_CHECK, DEAUTHORISED, deauthoriseStep, fromOurSubscription,
  type HeldTokens, isDeauthoriseEvent, liveToken, MISSED_PER_MEMBER, nextStep, pendingMark, probeStravaAccess, probeVerdict, REMOVAL_MARKS, REMOVALS_PER_HOUR, RETRY_AFTER_MS, sameText,
  statusPatch, stravaAnswerMeaning, subscriptionHealth, SWEEP_BATCH, SWEEP_ORDER, SWEEP_TIME_MS, sweepStep, type TokenStore, WEBHOOK_ANSWER_MS,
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

/** Written on a connection whose access is gone or cannot be renewed: the member is asked to reconnect. */
const ACCESS_GONE = "Access was removed or ran out.";

// ---------------------------------------------------------------- Tokens

/**
 * A sign-in's new tokens, marked as unsure (refreshMarked). Strava's code exchange may hand back the refresh token it
 * already holds, which a refresh of ours may have on its way, so a sign-in never vouches that no send of ours is
 * outstanding (the invariant on TokenStore, core). The mark costs nothing for a healthy member: their next refresh,
 * once the token runs out (at least 15 minutes later), works and clears it. Until then a refusal is only unsure, never
 * a removal.
 */
async function saveTokens(admin: Admin, userId: string, provider: Remote, t: { accessToken: string; refreshToken: string | null; expiresAt: string | null }) {
  const { error } = await admin.from("health_tokens").upsert({ user_id: userId, provider, access_token: t.accessToken, refresh_token: t.refreshToken, expires_at: t.expiresAt, updated_at: new Date().toISOString(), ...refreshMarked() });
  if (error) throw new Error(error.message);
}

/**
 * The refresh mark for a token row whose sends we cannot vouch for: set, with a fresh attempt (so no earlier send can
 * clear it) and the time (so no later send can clear it within 15 minutes: core's mayClear reads refresh_sent_at).
 */
function refreshMarked() {
  const at = new Date().toISOString();
  return { refresh_unsure_at: at, refresh_attempt: crypto.randomUUID(), refresh_sent_at: at };
}

/** Marks the member's held Strava token (if there is one) before a call that may change what Strava accepts. Throws if it could not. */
async function markBeforeExchange(admin: Admin, userId: string) {
  const { error } = await admin.from("health_tokens").update(refreshMarked()).eq("user_id", userId).eq("provider", "strava");
  if (error) throw new Error(error.message);
}

class LostError extends Error {}

/** Whether the member is a test account, and the rate pool a test names (strava.ts sends its fake tokens to the fake Strava). */
async function testContext(admin: Admin, userId: string): Promise<{ test: boolean; pool: unknown }> {
  const { data } = await admin.auth.admin.getUserById(userId);
  const meta = data?.user?.app_metadata;
  return { test: isTestData(meta), pool: (meta as Record<string, unknown> | undefined)?.["strava_budget_pool"] };
}

const iso = (ms: number | null) => (ms === null ? null : new Date(ms).toISOString());

/**
 * The member's stored tokens for one service, for liveToken in core: the one place every refresh goes through (syncs,
 * activity events, disconnect, the deauthorise check). A new pair is written only over the pair that was read, so a
 * refresh token rotated by another refresher is never overwritten with an older one. Before a refresh is sent, the
 * row is marked (refresh_unsure_at; refresh_attempt and refresh_sent_at for the latest send). The mark is cleared only
 * by swap (when core's mayClear allows and this send is still the latest) and by refusedFirst; every other write here
 * sets it or leaves it. See the invariant on TokenStore in core.
 */
function tokenStore(admin: Admin, userId: string, provider: Remote, fake: strava.Fake): TokenStore {
  const row = (patch: Record<string, unknown>) => admin.from("health_tokens").update(patch).eq("user_id", userId).eq("provider", provider);
  const held = (was: HeldTokens, patch: Record<string, unknown>) => {
    const q = row(patch).eq("access_token", was.accessToken);
    return was.refreshToken === null ? q.is("refresh_token", null) : q.eq("refresh_token", was.refreshToken);
  };
  const wrote = async (q: PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>) => {
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return !!data?.length;
  };
  const marked = refreshMarked;
  return {
    async load() {
      const { data, error } = await admin.from("health_tokens").select("access_token, refresh_token, expires_at").eq("user_id", userId).eq("provider", provider).maybeSingle();
      if (error) throw new Error(error.message);
      return data ? { accessToken: data.access_token as string, refreshToken: (data.refresh_token as string | null) ?? null, expiresAt: data.expires_at ? Date.parse(data.expires_at) : null } : null;
    },
    async refresh(refreshToken) {
      if (provider === "strava") {
        const raw = await strava.refreshAnswer(refreshToken, fake);
        return { meaning: stravaAnswerMeaning("refresh", raw), tokens: raw.tokens };
      }
      try {
        const t = await google.refresh(refreshToken);
        return { meaning: "ok", tokens: { accessToken: t.accessToken, refreshToken: t.refreshToken, expiresAt: t.expiresAt ? Date.parse(t.expiresAt) : null } };
      } catch (e) {
        return { meaning: e instanceof google.TokenError && e.lost ? "revoked" : "unreachable" };
      }
    },
    async swap(was: HeldTokens, next: HeldTokens, clear: string | null) {
      if (next.expiresAt !== null && !Number.isFinite(next.expiresAt)) throw new Error("token expiry cannot be saved");
      const pair = { access_token: next.accessToken, refresh_token: next.refreshToken, expires_at: iso(next.expiresAt), updated_at: new Date().toISOString() };
      if (!(await wrote(held(was, pair).select("user_id")))) return false;
      // The mark goes only while this send is still the latest marked: a send of ours marked since may still change it.
      if (clear) await wrote(held(next, { refresh_unsure_at: null, refresh_attempt: null, refresh_sent_at: null }).eq("refresh_attempt", clear).select("user_id"));
      return true;
    },
    async replaceSpent(spent: string, next: HeldTokens) {
      if (next.expiresAt !== null && !Number.isFinite(next.expiresAt)) throw new Error("token expiry cannot be saved");
      const pair = { access_token: next.accessToken, refresh_token: next.refreshToken, expires_at: iso(next.expiresAt), updated_at: new Date().toISOString() };
      return await wrote(row({ ...pair, ...marked() }).eq("refresh_token", spent).select("user_id"));
    },
    async taint() {
      const { error } = await row(marked());
      if (error) throw new Error(error.message);
    },
    // Two statements: "first" only over a clear mark, else "again" only over the latest attempt read (so the earlier
    // send's time is the one returned). If refusedFirst clears the mark between them, or another send is marked, the
    // second finds nothing and the answer is "changed": the caller reads again, and nothing is sent.
    async sending(was: HeldTokens) {
      const attempt = crypto.randomUUID();
      const at = new Date().toISOString();
      if (await wrote(held(was, { refresh_unsure_at: at, refresh_attempt: attempt, refresh_sent_at: at }).is("refresh_unsure_at", null).select("user_id"))) return { kind: "first", attempt };
      const { data, error } = await admin.from("health_tokens").select("refresh_unsure_at, refresh_attempt, refresh_sent_at").eq("user_id", userId).eq("provider", provider).maybeSingle();
      if (error) throw new Error(error.message);
      if (!data?.refresh_unsure_at) return { kind: "changed" };
      const latest = data.refresh_attempt as string | null;
      const q = held(was, { refresh_attempt: attempt, refresh_sent_at: at }).not("refresh_unsure_at", "is", null);
      if (await wrote((latest === null ? q.is("refresh_attempt", null) : q.eq("refresh_attempt", latest)).select("user_id"))) {
        return { kind: "again", attempt, previousAt: data.refresh_sent_at ? Date.parse(data.refresh_sent_at as string) : null };
      }
      return { kind: "changed" };
    },
    async refusedFirst(was: HeldTokens, attempt: string) {
      return await wrote(held(was, { refresh_unsure_at: null, refresh_attempt: null, refresh_sent_at: null }).eq("refresh_attempt", attempt).select("user_id"));
    },
    pause: (ms: number) => new Promise((done) => setTimeout(done, ms)),
  };
}

/** A live access token for the member, refreshed when it has run out (liveToken in core). */
async function accessToken(admin: Admin, userId: string, provider: Remote, fake: strava.Fake = null): Promise<string> {
  const t = await liveToken(tokenStore(admin, userId, provider, fake), Date.now());
  if (t.kind === "ok") return t.accessToken;
  if (t.kind === "unreachable") throw new Error(`${provider} token refresh: no answer`);
  // Refused, but we may have used the token up ourselves: the member reconnects, and nothing is removed.
  if (t.kind === "refused_unsure") log("token-refresh-refused-unsure", { provider });
  throw new LostError(t.kind === "no_token" ? "No token" : "Refresh refused");
}

/** The fake Strava for a test account (strava.ts uses it only for its own fake tokens), else null. */
async function stravaFake(admin: Admin, userId: string): Promise<strava.Fake> {
  return (await testContext(admin, userId)).test ? { admin, userId } : null;
}

const STATUS_TRIES = 5;

/**
 * A sync's or an activity event's change to a connection. A removal mark is never cleared or overwritten here
 * (statusPatch in core): a connection marked DEAUTHORISED is left alone, and one with a pending mark keeps it. The
 * write happens only while last_error is still what was read, so a mark saved by the webhook in between is not lost:
 * the read is tried again. Returns whether the change was saved (or there was nothing to save); when it could not be,
 * a line is logged and the caller carries on with its own result.
 */
async function setStatus(admin: Admin, userId: string, provider: Provider, patch: Record<string, unknown>): Promise<boolean> {
  for (let attempt = 0; attempt < STATUS_TRIES; attempt++) {
    const { data, error } = await admin.from("health_connections").select("last_error").eq("user_id", userId).eq("provider", provider).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return true;
    const lastError = (data.last_error as string | null) ?? null;
    const write = statusPatch(lastError, patch);
    if (!write) return true;
    const q = admin.from("health_connections").update(write).eq("user_id", userId).eq("provider", provider);
    const { data: done, error: e } = await (lastError === null ? q.is("last_error", null) : q.eq("last_error", lastError)).select("id");
    if (e) throw new Error(e.message);
    if (done?.length) return true;
  }
  log("connection-status-not-saved", { provider, tries: STATUS_TRIES });
  return false;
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
  let statusSaved = true;
  const fake = provider === "strava" ? await stravaFake(admin, userId) : null;
  try {
    const token = await accessToken(admin, userId, provider, fake);
    const activities = provider === "strava"
      ? (await strava.activitiesSince(token, window.from, fake)).flatMap((a) => strava.toImported(a) ?? [])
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
    // Queued activity events this sync has brought in no longer need the sweep.
    if (provider === "strava" && activities.length) {
      const { data: conn } = await admin.from("health_connections").select("id").eq("user_id", userId).eq("provider", "strava").maybeSingle();
      const queued = conn ? ((await admin.from("strava_missed_activities").select("activity_id").eq("connection_id", conn.id)).data ?? []).map((r) => r.activity_id as string) : [];
      const seen = new Set(activities.map((a) => a.activity.externalId));
      if (conn) await unqueue(admin, conn.id as string, queued.filter((id) => seen.has(id)));
    }
    statusSaved = await setStatus(admin, userId, provider, { status: "connected", last_synced_at: new Date(now).toISOString(), last_error: null });
  } catch (e) {
    if (e instanceof LostError) {
      await setStatus(admin, userId, provider, { status: "needs_reconnect", last_error: ACCESS_GONE });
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
  // What was imported stays imported, and is returned, even when the connection's status could not be saved.
  log("health-sync", { userId, provider, ...counts, ...(statusSaved ? {} : { statusSaved: false }) });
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
      // The code exchange is a call of ours that may make Strava stop accepting the refresh token we hold (a new grant
      // for an athlete who already granted access is not documented). So the held token is marked first, as taint
      // does, and if that write fails the code is never sent. A failure after the exchange then leaves a marked token,
      // whose refusal is only unsure, never a removal.
      await markBeforeExchange(admin, userId);
      const ctx = await testContext(admin, userId);
      const t = await strava.exchangeCode(code, ctx.test ? { admin, userId } : null);
      // The connection first: it clears any mark, so a removal still running elsewhere (strava_finish_removal deletes
      // only while the mark is there, with the row locked) can no longer take the new tokens or data. A deauthorise
      // check that finds no tokens in the moment before they are saved only waits: a connected connection with no
      // tokens is never counted as a refusal (probeVerdict in core).
      const linked = await admin.from("health_connections").upsert({ user_id: userId, provider: "strava", status: "connected", external_user_id: t.athleteId, scopes: granted, connected_at: new Date().toISOString(), last_error: null, deauthorise_after: null }, { onConflict: "user_id,provider" });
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
      const fake = await stravaFake(admin, userId);
      const live = await accessToken(admin, userId, "strava", fake).catch(() => t.access_token);
      // A test account's fake token is never sent to Strava.
      if (!(fake && strava.isFakeToken(live))) await strava.deauthorize(live);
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
type StravaConnection = { id: string; user_id: string; status: string; last_error: string | null; deauthorise_after: string | null };
const CONNECTION = "id, user_id, status, last_error, deauthorise_after";

// A deauthorise event is not trusted on its own (anyone can post one, and athlete ids are public): see the rule in
// packages/core/src/strava-deauthorise.ts. When in doubt nothing is deleted, and the sweep looks again later. The
// connection's last_error carries the state and deauthorise_after says when the sweep may look at it. Every change of
// state is a compare-and-set on both, so of two runs (two events, two sweeps, an event and a sweep) only one asks
// Strava, and a member who reconnects meanwhile (which clears both) is never touched. Data goes only in
// strava_finish_removal, in one transaction with the connection row locked.

async function stravaConnection(admin: Admin, e: StravaEvent): Promise<StravaConnection | null> {
  const { data, error } = await admin.from("health_connections").select(CONNECTION).eq("provider", "strava").eq("external_user_id", String(e.owner_id ?? "")).maybeSingle();
  if (error) throw new Error(error.message);
  return data as StravaConnection | null;
}

/**
 * Changes a marked connection only while it still holds the mark and deauthorise_after that were read: the claim and
 * every later step. Returns the row as written, or null if another run (or a reconnect) changed it first.
 */
async function moveMark(admin: Admin, row: StravaConnection, patch: Record<string, unknown>): Promise<StravaConnection | null> {
  if (!row.last_error) return null;
  const q = admin.from("health_connections").update(patch).eq("id", row.id).eq("last_error", row.last_error);
  const { data, error } = await (row.deauthorise_after === null ? q.is("deauthorise_after", null) : q.eq("deauthorise_after", row.deauthorise_after)).select(CONNECTION);
  if (error) throw new Error(error.message);
  return ((data ?? [])[0] as StravaConnection | undefined) ?? null;
}

/**
 * Takes one check, activity read or removal from a rate pool's allowance (strava_deauthorise_allow): `limit` an hour,
 * and if given `day` in any 24 hours and `perConnection` an hour for one connection.
 */
async function allow(
  admin: Admin, pool: string, kind: "check_webhook" | "check_sweep" | "activity_event" | "activity_catchup" | "removal", limit: number, holdMs = 0,
  more: { day?: number; connection?: string; perConnection?: number } = {},
): Promise<string> {
  const { data, error } = await admin.rpc("strava_deauthorise_allow", {
    p_pool: pool, p_kind: kind, p_limit: limit, p_hold_seconds: Math.round(holdMs / 1000),
    p_day_limit: more.day ?? null, p_connection: more.connection ?? null, p_connection_limit: more.perConnection ?? null,
  });
  if (error) throw new Error(error.message);
  return String(data);
}

type CheckOutcome = "removed" | "fenced" | "kept" | "cleared" | "refused" | "unsure" | "waiting" | "capped" | "braked";

/**
 * Asks Strava about a connection this run has claimed, by the webhook or the sweep, and moves the mark on (nextStep in
 * core). Data is removed only on the sweep's refusal of a mark Strava had already refused, and only while the brake
 * allows. Nothing personal is logged.
 */
async function confirmDeauthorise(admin: Admin, claimed: StravaConnection, by: "webhook" | "sweep"): Promise<CheckOutcome> {
  const mark = pendingMark(claimed.last_error);
  if (!mark) return "fenced";
  const ctx = await testContext(admin, claimed.user_id);
  const fake: strava.Fake = ctx.test ? { admin, userId: claimed.user_id } : null;
  const store = tokenStore(admin, claimed.user_id, "strava", fake);
  const held = await store.load();
  const pool = budgetPool({ testAccount: ctx.test, fakeToken: !!held && strava.isFakeToken(held.accessToken), testPool: ctx.pool });
  if (pool && (await allow(admin, pool, by === "webhook" ? "check_webhook" : "check_sweep", CHECKS_PER_HOUR[by])) !== "yes") {
    // Over this hour's checks: the mark stays, and the sweep asks later.
    await moveMark(admin, claimed, { deauthorise_after: iso(Date.now() + RETRY_AFTER_MS) });
    log("strava-deauthorise-waiting", { reason: "check-limit", by });
    return "capped";
  }
  const result = await probeStravaAccess(store, Date.now(), (token) => strava.readAnswer(token, fake));
  const verdict = probeVerdict(result, claimed.status === "connected");
  const step = nextStep(mark, verdict, by);
  if (step.remove) {
    if (pool && (await allow(admin, pool, "removal", REMOVALS_PER_HOUR, BRAKE_HOLD_MS)) !== "yes") {
      // The brake: the mark stays refused, and nothing is removed until it lets go (the sweep logs one line).
      await moveMark(admin, claimed, { deauthorise_after: iso(Date.now() + BRAKE_RETRY_MS) });
      return "braked";
    }
    const confirmed = await moveMark(admin, claimed, { status: "needs_reconnect", last_error: DEAUTHORISED, deauthorise_after: iso(Date.now()) });
    if (!confirmed) {
      log("strava-deauthorise-fenced", { step: "confirm" });
      return "fenced";
    }
    return (await removeStrava(admin, confirmed)) ? "removed" : "fenced";
  }
  if (step.reconnect) {
    // Refused, but the stored refresh token may be one we used up ourselves: never a removal. The check ends and the
    // member is asked to reconnect; the data stays until they reconnect, disconnect or delete their account.
    const ended = await moveMark(admin, claimed, { status: "needs_reconnect", last_error: ACCESS_GONE, deauthorise_after: null });
    if (!ended) {
      log("strava-deauthorise-fenced", { step: "unsure" });
      return "fenced";
    }
    log("strava-deauthorise-unsure", { by });
    return "unsure";
  }
  const moved = await moveMark(admin, claimed, { last_error: step.mark, deauthorise_after: step.mark ? iso(Date.now() + step.waitMs) : null });
  if (!moved) {
    log("strava-deauthorise-fenced", { step: "check" });
    return "fenced";
  }
  log("strava-deauthorise-checked", { by, result, next: step.mark ?? "cleared" });
  if (verdict === "works") return step.mark === null ? "cleared" : "kept";
  return verdict === "refused" ? "refused" : "waiting";
}

/**
 * Removes everything from a Strava connection marked DEAUTHORISED (strava_finish_removal: the data, the tokens and the
 * connection in one transaction, only while that same connection is still marked, with its row locked), then replays
 * XP. A failure leaves the connection, marked, for a retry. Safe to run again, and twice at once. Returns whether it
 * removed anything.
 */
async function removeStrava(admin: Admin, conn: Pick<StravaConnection, "id" | "user_id">): Promise<boolean> {
  const { data: finished, error } = await admin.rpc("strava_finish_removal", { p_user: conn.user_id, p_connection: conn.id });
  if (error) throw new Error(error.message);
  if (finished !== true) {
    log("strava-deauthorise-fenced", { step: "finish" });
    return false;
  }
  await runGameSync(admin, conn.user_id);
  log("strava-deauthorised", { userId: conn.user_id });
  return true;
}

/** Finishes a confirmed removal, if one is still marked on the member's Strava connection. */
async function finishDeauthorise(admin: Admin, userId: string) {
  const { data, error } = await admin.from("health_connections").select("id, last_error").eq("user_id", userId).eq("provider", "strava").maybeSingle();
  if (error) throw new Error(error.message);
  if (data?.last_error === DEAUTHORISED) await removeStrava(admin, { id: data.id, user_id: userId });
}

/**
 * A deauthorise event from our subscription. Claims the connection and returns the check to run, or null when there is
 * nothing to do (unknown athlete, a check already waiting or just passed, or another run's claim won). Throws if the
 * claim could not be saved, so the webhook answers an error and Strava sends the event again.
 */
async function stravaDeauthorise(admin: Admin, e: StravaEvent): Promise<{ work: Promise<unknown> } | null> {
  const conn = await stravaConnection(admin, e);
  const step = deauthoriseStep({ subscriptionId: e.subscription_id, ours: Deno.env.get("STRAVA_SUBSCRIPTION_ID"), connection: conn ? { lastError: conn.last_error } : null });
  if (!conn || step === "ignore_unknown" || step === "ignore_subscription") {
    log("strava-deauthorise-ignored", { reason: step === "ignore_subscription" ? "subscription" : "unknown-athlete" });
    return null;
  }
  if (step === "already_checking") return null;
  if (step === "finish") return { work: removeStrava(admin, conn) };
  // The claim: written only over no mark, and read back, so only the run that wrote it asks Strava.
  const { data, error } = await admin.from("health_connections")
    .update({ last_error: DEAUTHORISE_CHECK, deauthorise_after: iso(Date.now() + CLAIM_LEASE_MS) })
    .eq("id", conn.id).or(`last_error.is.null,last_error.not.in.(${REMOVAL_MARKS.join(",")})`)
    .select(CONNECTION);
  if (error) throw new Error(error.message);
  const claimed = (data ?? [])[0] as StravaConnection | undefined;
  if (!claimed) return null;
  return { work: confirmDeauthorise(admin, claimed, "webhook") };
}

/**
 * The hourly sweep: finishes confirmed removals, and asks Strava again about pending marks whose wait is over (the
 * second refusal that removes data, a recheck before a mark is cleared, a check that could not be answered). At most
 * SWEEP_BATCH connections a run, in SWEEP_ORDER and then the one waiting longest first. Each pending one is claimed first (compare-and-set on
 * its mark and time), so two sweeps, or a sweep and an event, never ask about it at once. `users` narrows a run to some
 * members, for the tests (the caller holds the sweep secret either way).
 */
async function sweep(admin: Admin, opts: { users?: string[] }) {
  const now = Date.now();
  // By mark in SWEEP_ORDER (second refusals before first checks and rechecks), then the one waiting longest first.
  const rows: StravaConnection[] = [];
  for (const mark of SWEEP_ORDER) {
    if (rows.length >= SWEEP_BATCH) break;
    let q = admin.from("health_connections").select(CONNECTION).eq("provider", "strava").eq("last_error", mark)
      .or(`deauthorise_after.is.null,deauthorise_after.lte.${iso(now)}`);
    if (opts.users?.length) q = q.in("user_id", opts.users.slice(0, SWEEP_BATCH));
    const { data, error } = await q.order("deauthorise_after", { ascending: true, nullsFirst: true }).limit(SWEEP_BATCH - rows.length);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as StravaConnection[]));
  }
  const out = { removed: 0, kept: 0, cleared: 0, refused: 0, unsure: 0, waiting: 0, capped: 0, braked: 0, fenced: 0, busy: 0, failed: 0, later: 0 };
  const until = now + SWEEP_TIME_MS;
  for (const row of rows) {
    const step = sweepStep({ lastError: row.last_error, after: row.deauthorise_after ? Date.parse(row.deauthorise_after) : null }, now);
    if (!step) continue;
    // Past the run's time: the rest wait for the next hour, unclaimed.
    if (Date.now() > until) {
      out.later++;
      continue;
    }
    try {
      if (step === "finish") {
        out[(await removeStrava(admin, row)) ? "removed" : "fenced"]++;
        continue;
      }
      const claimed = await moveMark(admin, row, { deauthorise_after: iso(Date.now() + CLAIM_LEASE_MS) });
      if (!claimed) {
        out.busy++;
        continue;
      }
      out[await confirmDeauthorise(admin, claimed, "sweep")]++;
    } catch (e) {
      out.failed++;
      log("strava-sweep-failed", { step, error: String(e instanceof Error ? e.message : e).slice(0, 300) });
      // Later, and behind the others, so one that keeps failing never blocks the rest.
      if (row.last_error) await admin.from("health_connections").update({ deauthorise_after: iso(Date.now() + RETRY_AFTER_MS) }).eq("id", row.id).eq("last_error", row.last_error);
    }
  }
  // One line a run, with no personal data, when the brake held anything back: for a person to look at.
  if (out.braked) log("strava-deauthorise-brake", { held: out.braked });
  // Then activity events that read nothing because a limit was reached, in what time is left.
  const activities = await catchUp(admin, { users: opts.users, until }).catch((e) => {
    log("strava-catch-up-failed", { error: String(e instanceof Error ? e.message : e).slice(0, 300) });
    return null;
  });
  log("strava-sweep", { ...out, ...(activities ? { activities } : {}) });
  return { ...out, activities };
}

/** The member's Strava test context, fake and rate pool (null: no limit; also null with no tokens to read with). */
async function stravaReader(admin: Admin, userId: string): Promise<{ fake: strava.Fake; pool: string | null }> {
  const ctx = await testContext(admin, userId);
  const fake: strava.Fake = ctx.test ? { admin, userId } : null;
  const held = await tokenStore(admin, userId, "strava", fake).load();
  return { fake, pool: held ? budgetPool({ testAccount: ctx.test, fakeToken: strava.isFakeToken(held.accessToken), testPool: ctx.pool }) : null };
}

/** Reads one activity from Strava and writes it (or takes it out, if it is now something we do not import). */
async function importActivity(admin: Admin, userId: string, id: string, fake: strava.Fake) {
  const token = await accessToken(admin, userId, "strava", fake);
  const a = strava.toImported(await strava.activity(token, id, fake));
  if (!a || !worthImporting(a.activity)) {
    // Changed to something we do not import (a run edited into a swim): take it back out.
    await deleteActivity(admin, userId, "Strava", id);
  } else {
    await writeActivity(admin, userId, a.activity, a.date);
    await dropDuplicates(admin, userId, a.date);
  }
}

/** Takes an activity off the member's queue of missed events (it has been read, or deleted at Strava). */
async function unqueue(admin: Admin, connectionId: string, ids: string[]) {
  if (!ids.length) return;
  const { error } = await admin.from("strava_missed_activities").delete().eq("connection_id", connectionId).in("activity_id", ids);
  if (error) throw new Error(error.message);
}

/**
 * Queues an activity event that read nothing (a limit was reached), for the sweep to read later. At most
 * MISSED_PER_MEMBER a member, counted and written in one database call (strava_queue_missed), so events at once cannot
 * pass it.
 */
async function queueMissed(admin: Admin, connectionId: string, id: string): Promise<boolean> {
  const { data, error } = await admin.rpc("strava_queue_missed", { p_connection: connectionId, p_activity: id, p_limit: MISSED_PER_MEMBER });
  if (error) throw new Error(error.message);
  return data === true;
}

async function stravaEvent(admin: Admin, e: StravaEvent) {
  const conn = await stravaConnection(admin, e);
  // An athlete with no connected connection here: nothing is read from Strava, and nothing is counted.
  if (!conn) return;
  const userId = conn.user_id;
  if (e.object_type !== "activity" || !e.object_id || conn.status !== "connected") return;
  const id = String(e.object_id);
  if (!/^[0-9]{1,20}$/.test(id)) return;
  if (e.aspect_type === "delete") {
    await deleteActivity(admin, userId, "Strava", id);
    await unqueue(admin, conn.id, [id]);
  } else {
    try {
      const { fake, pool } = await stravaReader(admin, userId);
      // Anyone can post an activity event, so each read is counted: per member, an hour and a day (ACTIVITY in core).
      // One past a limit reads nothing and is queued: the hourly sweep reads it later, or the member's sync brings it in.
      // With no tokens there is nothing to read with, so nothing to count.
      if (pool) {
        const allowed = await allow(admin, pool, "activity_event", ACTIVITY.hour, 0, { day: ACTIVITY.day, connection: conn.id, perConnection: ACTIVITY.perMemberHour });
        if (allowed !== "yes") {
          const queued = await queueMissed(admin, conn.id, id);
          log("strava-event-capped", { aspect: e.aspect_type, limit: allowed === "capped_member" ? "member" : "all", queued });
          return;
        }
      }
      await importActivity(admin, userId, id, fake);
      await unqueue(admin, conn.id, [id]);
    } catch (err) {
      if (err instanceof LostError) {
        await setStatus(admin, userId, "strava", { status: "needs_reconnect" });
        return;
      }
      // No answer from Strava: queued, so the sweep tries again (an activity Strava does not have is not).
      if (!(err instanceof strava.StravaMissingError)) await queueMissed(admin, conn.id, id).catch(() => false);
      throw err;
    }
  }
  await setStatus(admin, userId, "strava", { last_synced_at: new Date().toISOString() });
  await runGameSync(admin, userId);
}

/**
 * The sweep's catch-up: reads activity events that were queued because a limit was reached, oldest first, at most
 * CATCH_UP.perMemberRun a member, within CATCH_UP's own hourly and daily allowance, and only for connected
 * connections (one waiting for a reconnect keeps its queue). An activity Strava no longer has is dropped; one Strava
 * could not answer for is tried again next hour, CATCH_UP_TRIES times at most.
 */
async function catchUp(admin: Admin, opts: { users?: string[]; until: number }) {
  const out = { read: 0, dropped: 0, later: 0, waiting: 0, capped: 0 };
  let q = admin.from("strava_missed_activities").select("connection_id, activity_id, tries, health_connections!inner(user_id, status)").eq("health_connections.status", "connected");
  if (opts.users?.length) q = q.in("health_connections.user_id", opts.users.slice(0, SWEEP_BATCH));
  const { data, error } = await q.order("at", { ascending: true }).limit(100);
  if (error) throw new Error(error.message);
  const perMember = new Map<string, number>();
  for (const r of (data ?? []) as unknown as { connection_id: string; activity_id: string; tries: number; health_connections: { user_id: string } }[]) {
    if (Date.now() > opts.until) break;
    const taken = perMember.get(r.connection_id) ?? 0;
    if (taken >= CATCH_UP.perMemberRun) continue;
    perMember.set(r.connection_id, taken + 1);
    const userId = r.health_connections.user_id;
    const { fake, pool } = await stravaReader(admin, userId);
    if (pool && (await allow(admin, pool, "activity_catchup", CATCH_UP.hour, 0, { day: CATCH_UP.day })) !== "yes") {
      // A limit was reached. Test pools are separate, so carry on to the next member, whose pool may differ.
      out.capped++;
      if (pool === "live") break;
      continue;
    }
    let result: "read" | "missing" | "unreachable" | "lost";
    try {
      await importActivity(admin, userId, r.activity_id, fake);
      result = "read";
    } catch (e) {
      result = e instanceof LostError ? "lost" : e instanceof strava.StravaMissingError ? "missing" : "unreachable";
      if (result === "lost") await setStatus(admin, userId, "strava", { status: "needs_reconnect", last_error: ACCESS_GONE });
      // Gone at Strava (deleted, or never the member's): nothing of it stays here either.
      if (result === "missing") await deleteActivity(admin, userId, "Strava", r.activity_id);
    }
    const next = catchUpAfter(result, r.tries);
    if (next === "done" || next === "drop") {
      await unqueue(admin, r.connection_id, [r.activity_id]);
      out[next === "done" ? "read" : "dropped"]++;
      if (next === "done") await runGameSync(admin, userId);
    } else if (next === "later") {
      await admin.from("strava_missed_activities").update({ tries: r.tries + 1 }).eq("connection_id", r.connection_id).eq("activity_id", r.activity_id);
      out.later++;
    } else out.waiting++;
  }
  return out;
}

/** Work that carries on after the answer. */
// deno-lint-ignore no-explicit-any
const background = (work: Promise<unknown>) => (globalThis as any).EdgeRuntime?.waitUntil?.(work);

/** Whether a request carries the sweep's shared secret. An unset secret lets nothing in. */
const sweepAllowed = (req: Request) => {
  const secret = Deno.env.get("STRAVA_SWEEP_SECRET");
  return !!secret && sameText(req.headers.get("x-sweep-secret") ?? "", secret);
};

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
      if (!sweepAllowed(req)) return json({ error: "Not allowed." }, 401);
      const body = (await req.json().catch(() => ({}))) as { users?: unknown };
      const users = Array.isArray(body.users) ? body.users.filter((u): u is string => typeof u === "string") : undefined;
      return json(await sweep(admin, { users }));
    }

    // Whether STRAVA_SUBSCRIPTION_ID is the id Strava holds for our app (a wrong one silently drops every genuine event).
    // With the sweep's secret; the functions suite fails on "wrong". The ids themselves are never returned or logged.
    if (path === "/strava/health") {
      if (req.method !== "POST") return json({ error: "Use POST." }, 405);
      if (!sweepAllowed(req)) return json({ error: "Not allowed." }, 401);
      const subscription = subscriptionHealth(Deno.env.get("STRAVA_SUBSCRIPTION_ID"), await strava.subscriptions());
      if (subscription === "wrong") console.error(JSON.stringify({ event: "strava-subscription-wrong" }));
      return json({ subscription });
    }

    if (path === "/strava/webhook") {
      if (req.method === "GET") {
        if (!sameText(url.searchParams.get("hub.verify_token") ?? "", await stravaVerifyToken())) return json({ error: "Wrong token." }, 403);
        return json({ "hub.challenge": url.searchParams.get("hub.challenge") });
      }
      if (req.method === "POST") {
        // Every event is answered the same way, no sooner than WEBHOOK_ANSWER_MS, whether it is dropped (another
        // subscription, an unknown athlete) or accepted: the answer tells a sender nothing, and stays inside Strava's 2 s.
        const answerAt = Date.now() + WEBHOOK_ANSWER_MS;
        const event = (await req.json().catch(() => ({}))) as StravaEvent;
        let ready: Promise<unknown> = Promise.resolve();
        if (!fromOurSubscription(event.subscription_id, Deno.env.get("STRAVA_SUBSCRIPTION_ID"))) {
          // Dropped before anything is read. If genuine events land here, the setting is wrong: /strava/health says so.
          console.warn(JSON.stringify({ event: "strava-event-other-subscription" }));
        } else if (isDeauthoriseEvent(event)) {
          // The claim is saved before the answer (if it cannot be, the answer is an error and Strava sends the event
          // again); the check with Strava carries on after it, and a stopped one is picked up by the sweep.
          ready = stravaDeauthorise(admin, event).then((running) => {
            if (running) background(running.work.catch((e) => log("strava-deauthorise-failed", { error: String(e instanceof Error ? e.message : e).slice(0, 300) })));
          });
        } else {
          // An activity that read nothing here (a limit, or a failure) is queued for the sweep or comes in with the next sync.
          background(stravaEvent(admin, event).catch((e) => log("strava-event-failed", { error: String(e).slice(0, 300), aspect: event.aspect_type })));
        }
        const failed = await ready.then(() => false, (e) => {
          log("strava-deauthorise-failed", { error: String(e instanceof Error ? e.message : e).slice(0, 300) });
          return true;
        });
        await new Promise((r) => setTimeout(r, Math.max(0, answerAt - Date.now())));
        return failed ? json({ ok: false }, 500) : json({ ok: true });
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
