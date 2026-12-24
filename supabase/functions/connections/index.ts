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

async function setStatus(admin: Admin, userId: string, provider: Provider, patch: Record<string, unknown>) {
  const { error } = await admin.from("health_connections").update(patch).eq("user_id", userId).eq("provider", provider);
  if (error) throw new Error(error.message);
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
      await finishDeauthorise(admin, userId);
      const t = await strava.exchangeCode(code);
      await saveTokens(admin, userId, "strava", t);
      await admin.from("health_connections").upsert({ user_id: userId, provider: "strava", status: "connected", external_user_id: t.athleteId, scopes: granted, connected_at: new Date().toISOString(), last_error: null }, { onConflict: "user_id,provider" });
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

type StravaEvent = { object_type?: string; object_id?: number; aspect_type?: string; owner_id?: number; updates?: Record<string, string> };

const isDeauthorise = (e: StravaEvent) => e.object_type === "athlete" && e.updates?.authorized === "false";

/**
 * Kept in the Strava connection's last_error while a removal Strava asked for is under way. It is written before the
 * webhook answers, so the removal is never lost: if the function is stopped before the removal ends, the member's next
 * call to this function (status, sync, start, disconnect, or the return from Strava's sign-in) finishes it first. Until
 * then the status is needs_reconnect, so nothing more is imported.
 */
const DEAUTHORISED = "deauthorised";
/** How long the webhook waits for the removal before it answers: Strava wants an answer within two seconds. */
const WEBHOOK_WAIT_MS = 1_500;

async function stravaConnection(admin: Admin, e: StravaEvent) {
  const { data, error } = await admin.from("health_connections").select("user_id, status").eq("provider", "strava").eq("external_user_id", String(e.owner_id ?? "")).maybeSingle();
  if (error) throw new Error(error.message);
  return data as { user_id: string; status: string } | null;
}

/** Marks the member's Strava connection for removal. Throws if it could not be saved, so the webhook does not answer ok. */
async function markDeauthorised(admin: Admin, userId: string) {
  const { error } = await admin.from("health_connections").update({ status: "needs_reconnect", last_error: DEAUTHORISED }).eq("user_id", userId).eq("provider", "strava");
  if (error) throw new Error(error.message);
}

/**
 * Removes everything from the Strava connection: the data first (checked, see deleteSourceData), then the tokens, then
 * the connection, then XP is replayed. A failure part-way leaves the connection, marked, for a retry. Safe to run again,
 * and to run twice at once.
 */
async function removeStrava(admin: Admin, userId: string) {
  await deleteSourceData(admin, userId, "strava");
  const tokens = await admin.from("health_tokens").delete().eq("user_id", userId).eq("provider", "strava");
  if (tokens.error) throw new Error(tokens.error.message);
  const conn = await admin.from("health_connections").delete().eq("user_id", userId).eq("provider", "strava");
  if (conn.error) throw new Error(conn.error.message);
  await runGameSync(admin, userId);
  log("strava-deauthorised", { userId });
}

/** Finishes a removal Strava asked for, if one is still marked on the member's Strava connection. */
async function finishDeauthorise(admin: Admin, userId: string) {
  const { data, error } = await admin.from("health_connections").select("last_error").eq("user_id", userId).eq("provider", "strava").maybeSingle();
  if (error) throw new Error(error.message);
  if (data?.last_error === DEAUTHORISED) await removeStrava(admin, userId);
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
    if (req.method === "GET" && cb) return await callback(admin, cb[1] as Remote, url);

    if (path === "/strava/webhook") {
      if (req.method === "GET") {
        if (url.searchParams.get("hub.verify_token") !== (await stravaVerifyToken())) return json({ error: "Wrong token." }, 403);
        return json({ "hub.challenge": url.searchParams.get("hub.challenge") });
      }
      if (req.method === "POST") {
        const event = (await req.json().catch(() => ({}))) as StravaEvent;
        if (isDeauthorise(event)) {
          // The member removed 4Core in Strava's settings. The mark is saved before the answer (if it cannot be, the
          // answer is an error and Strava sends the event again). The removal then runs, and the answer waits for it up
          // to WEBHOOK_WAIT_MS; anything still running after that is finished by the member's next call if it is stopped.
          const conn = await stravaConnection(admin, event);
          if (conn) {
            await markDeauthorised(admin, conn.user_id);
            const removal = removeStrava(admin, conn.user_id).catch((e) => log("strava-deauthorise-failed", { error: String(e).slice(0, 300) }));
            // deno-lint-ignore no-explicit-any
            (globalThis as any).EdgeRuntime?.waitUntil?.(removal);
            await Promise.race([removal, new Promise((r) => setTimeout(r, WEBHOOK_WAIT_MS))]);
          }
          return json({ ok: true });
        }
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
