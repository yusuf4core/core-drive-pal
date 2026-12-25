// Strava: runs, rides and walks, read-only. Tokens never leave the server. Strava data is shown only to the member it
// belongs to and never goes to an AI provider (packages/core/src/activity-sources.ts, PRIVATE_SOURCES).
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { stravaKind, type ImportedActivity } from "../../../packages/core/src/activity-sources.ts";
import { STRAVA_CALL_TIMEOUT_MS } from "../../../packages/core/src/strava-deauthorise.ts";

/** Every call to Strava gives up after this long (no answer), so a run's time is bounded. */
const CALL_TIMEOUT_MS = STRAVA_CALL_TIMEOUT_MS;

const API = "https://www.strava.com/api/v3";

export const clientId = () => Deno.env.get("STRAVA_CLIENT_ID") ?? "";
export const configured = () => !!Deno.env.get("STRAVA_CLIENT_ID") && !!Deno.env.get("STRAVA_CLIENT_SECRET");

/** Read access to the member's activities, including ones only they can see. Nothing else. */
export const STRAVA_SCOPE = "activity:read_all";

export function authorizeUrl(redirectUri: string, state: string): string {
  const u = new URL("https://www.strava.com/oauth/mobile/authorize");
  u.searchParams.set("client_id", clientId());
  u.searchParams.set("redirect_uri", redirectUri);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("approval_prompt", "auto");
  u.searchParams.set("scope", STRAVA_SCOPE);
  u.searchParams.set("state", state);
  return u.toString();
}

export type StravaTokens = { accessToken: string; refreshToken: string; expiresAt: string; athleteId: string | null; scopes: string[] };

export class StravaTokenError extends Error {
  constructor(public status: number) {
    super(`Strava token error ${status}`);
  }
  get lost() {
    return this.status === 400 || this.status === 401;
  }
}

async function tokenCall(body: Record<string, string>): Promise<StravaTokens> {
  const res = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId(), client_secret: Deno.env.get("STRAVA_CLIENT_SECRET") ?? "", ...body }),
    signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.access_token) throw new StravaTokenError(res.status);
  return {
    accessToken: j.access_token,
    refreshToken: j.refresh_token,
    expiresAt: new Date((Number(j.expires_at) - 60) * 1000).toISOString(),
    athleteId: j.athlete?.id ? String(j.athlete.id) : null,
    scopes: [],
  };
}

/**
 * The sign-in return's code exchange. It may make Strava stop accepting the member's stored refresh token, so the
 * caller marks that token first (callback in index.ts). A test account's fake code goes to the fake Strava.
 */
export const exchangeCode = (code: string, fake: Fake = null): Promise<StravaTokens> =>
  faked(fake, code) ? fakeExchange(fake, code) : tokenCall({ code, grant_type: "authorization_code" });
// A refresh goes only through refreshAnswer below, read by liveToken in core: one place for every refresh.

/** Removes 4Core's access at Strava. Best effort. */
export async function deauthorize(accessToken: string): Promise<void> {
  await fetch("https://www.strava.com/oauth/deauthorize", { method: "POST", headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(CALL_TIMEOUT_MS) }).catch(() => undefined);
}

/** Strava has no such activity for this member (deleted, or never theirs): a 404 or 403 on a read. */
export class StravaMissingError extends Error {
  constructor() {
    super("Strava: no such activity");
  }
}

type StravaActivity = {
  id: number;
  name?: string;
  sport_type?: string;
  type?: string;
  start_date?: string;
  start_date_local?: string;
  moving_time?: number;
  elapsed_time?: number;
  distance?: number;
  average_heartrate?: number;
  max_heartrate?: number;
  calories?: number;
  kilojoules?: number;
  total_elevation_gain?: number;
  manual?: boolean;
};

/** A Strava activity as 4Core reads it, with its local date. Null for anything not a run, ride or walk. */
export function toImported(a: StravaActivity): { activity: ImportedActivity; date: string } | null {
  const kind = stravaKind(a.sport_type ?? a.type);
  const startedAt = Date.parse(a.start_date ?? "");
  if (!kind || !Number.isFinite(startedAt)) return null;
  return {
    date: (a.start_date_local ?? a.start_date ?? "").slice(0, 10),
    activity: {
      source: "Strava",
      externalId: String(a.id),
      kind,
      startedAt,
      // Elapsed time for the overlap test would be fairer, but moving time is what the member sees on Strava.
      durationSec: Math.round(a.moving_time ?? a.elapsed_time ?? 0),
      distanceKm: (a.distance ?? 0) / 1000,
      avgHr: a.average_heartrate ?? 0,
      maxHr: a.max_heartrate ?? 0,
      // Strava gives calories on the full activity only. On a list, a ride's kilojoules of work is close to the kcal burned.
      calories: a.calories ?? a.kilojoules ?? 0,
      steps: 0,
      elevationGainM: a.total_elevation_gain ?? null,
      title: a.name ?? null,
    },
  };
}

/**
 * Test accounts' calls go to fakeStrava below when the token is one of its own (FAKE_PREFIXES), never to Strava. Set
 * only for accounts whose app_metadata carries the test flag (written only with the secret key). A real Strava token
 * (40 hex characters) never starts with a prefix, so it always goes to Strava, even for a test account.
 */
export type Fake = { admin: SupabaseClient; userId: string } | null;

const FAKE_PREFIXES = ["live", "revoked", "down", "limited", "bare", "stale", "rotating"];
export const isFakeToken = (token: string) => FAKE_PREFIXES.some((p) => token.startsWith(p));
const faked = (fake: Fake, token: string): fake is NonNullable<Fake> => !!fake && isFakeToken(token);

async function get<T>(token: string, path: string, fake: Fake = null): Promise<T> {
  if (faked(fake, token)) {
    const a = await fakeStrava(fake, "read", token);
    if (a.status === 401) throw new StravaTokenError(401);
    if (a.status !== 200) throw new Error(`Strava ${path.split("?")[0]}: ${a.status}`);
    // The fake holds no activities; one asked for by id is a kind 4Core does not import.
    return (path.startsWith("/athlete/activities") ? [] : { id: Number(path.split("/").pop()), sport_type: "Yoga", start_date: new Date().toISOString() }) as T;
  }
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(CALL_TIMEOUT_MS) });
  if (res.status === 401) throw new StravaTokenError(401);
  if (res.status === 404 || res.status === 403) throw new StravaMissingError();
  if (!res.ok) throw new Error(`Strava ${path.split("?")[0]}: ${res.status}`);
  return (await res.json()) as T;
}

/** The member's activities since a time, oldest first. */
export async function activitiesSince(token: string, afterMs: number, fake: Fake = null): Promise<StravaActivity[]> {
  const out: StravaActivity[] = [];
  for (let page = 1; page <= 10; page++) {
    const batch = await get<StravaActivity[]>(token, `/athlete/activities?after=${Math.floor(afterMs / 1000)}&per_page=100&page=${page}`, fake);
    out.push(...batch);
    if (batch.length < 100) break;
  }
  return out;
}

export const activity = (token: string, id: string, fake: Fake = null) => get<StravaActivity>(token, `/activities/${encodeURIComponent(id)}`, fake);

// ---------------------------------------------------------------- Raw answers (token refresh, deauthorise check)
//
// Raw answers for packages/core/src/strava-deauthorise.ts (liveToken, probeStravaAccess), which decides what they
// mean. Never throw: no answer is status 0. The body is Strava's JSON error (its message and faults only), or
// undefined when the answer was not JSON.

type RawTokens = { accessToken: string; refreshToken: string | null; expiresAt: number | null };
export type RefreshRaw = { status: number; body?: unknown; tokens?: RawTokens };

/** A token refresh, as a raw answer, with the new tokens when it worked. */
export async function refreshAnswer(refreshToken: string, fake: Fake): Promise<RefreshRaw> {
  if (faked(fake, refreshToken)) return fakeStrava(fake, "refresh", refreshToken);
  if (!configured()) return { status: 0 };
  try {
    const res = await fetch("https://www.strava.com/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: clientId(), client_secret: Deno.env.get("STRAVA_CLIENT_SECRET") ?? "", refresh_token: refreshToken, grant_type: "refresh_token" }),
      signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
    });
    const j = await res.json().catch(() => undefined);
    if (!res.ok || !j?.access_token) return { status: res.ok ? 0 : res.status, body: errorBody(j) };
    // No usable expiry: kept as unknown, so the next call refreshes again, rather than failing the save.
    const expires = Number(j.expires_at);
    return { status: res.status, tokens: { accessToken: j.access_token, refreshToken: j.refresh_token ?? null, expiresAt: Number.isFinite(expires) && expires > 0 ? (expires - 60) * 1000 : null } };
  } catch {
    return { status: 0 };
  }
}

/** One call with the access token that any working grant can make: the member's latest activity, not kept. */
export async function readAnswer(accessToken: string, fake: Fake): Promise<{ status: number; body?: unknown }> {
  if (faked(fake, accessToken)) return fakeStrava(fake, "read", accessToken);
  try {
    const res = await fetch(`${API}/athlete/activities?per_page=1`, { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(CALL_TIMEOUT_MS) });
    if (res.ok) {
      await res.body?.cancel();
      return { status: res.status };
    }
    return { status: res.status, body: errorBody(await res.json().catch(() => undefined)) };
  } catch {
    return { status: 0 };
  }
}

/** Only the parts of an error answer the rule reads (never a token): its message and its list of faults. */
function errorBody(j: unknown): unknown {
  if (!j || typeof j !== "object" || Array.isArray(j)) return undefined;
  const { message, errors } = j as { message?: unknown; errors?: unknown };
  return { ...(typeof message === "string" ? { message } : {}), ...(Array.isArray(errors) ? { errors } : {}) };
}

/** The subscriptions Strava holds for our app (for the health check), or null if Strava could not be asked. */
export async function subscriptions(): Promise<unknown[] | null> {
  if (!configured()) return null;
  try {
    const u = new URL(`${API}/push_subscriptions`);
    u.searchParams.set("client_id", clientId());
    u.searchParams.set("client_secret", Deno.env.get("STRAVA_CLIENT_SECRET") ?? "");
    const res = await fetch(u, { signal: AbortSignal.timeout(CALL_TIMEOUT_MS) });
    if (!res.ok) return null;
    const j = await res.json().catch(() => null);
    return Array.isArray(j) ? j : j && typeof j === "object" ? [j] : null;
  } catch {
    return null;
  }
}

/**
 * The fake Strava, for test accounts, answering in Strava's own format from the token's prefix:
 * - "revoked": refused as Strava refuses a removed grant; "bare": a 401 with no body (a proxy, not Strava's answer);
 * - "down": 503; "limited": 429;
 * - "stale": a refresh answered after 1.5 s, refused (as if someone else had rotated the token meanwhile);
 * - "rotating": one-time refresh tokens, as Strava's (once a new refresh token is returned, the older one is invalidated
 *   at once). The current one is held as a single-use row in oauth_states ("fake-strava:" + token), taken by an atomic
 *   delete, so of two refreshes at once exactly one works. "rotating-slow" waits 1 s first, so two callers overlap;
 *   "rotating-lost" rotates and then gives no answer (a timeout after Strava acted); "rotating-unsaved" rotates and
 *   answers with an expiry our save cannot write, so the save throws. Either way the new token never reaches us;
 * - anything else works (a refresh gives a new "live-" access token for six hours and the same refresh token).
 */
async function fakeStrava(fake: NonNullable<Fake>, kind: "refresh" | "read", token: string): Promise<RefreshRaw> {
  const refusal = kind === "refresh"
    ? { status: 400, body: { message: "Bad Request", errors: [{ resource: "RefreshToken", field: "refresh_token", code: "invalid" }] } }
    : { status: 401, body: { message: "Authorization Error", errors: [{ resource: "Athlete", field: "access_token", code: "invalid" }] } };
  const sixHours = () => Date.now() + 6 * 3_600_000;
  if (token.startsWith("down")) return { status: 503 };
  if (token.startsWith("limited")) return { status: 429, body: { message: "Rate Limit Exceeded" } };
  if (token.startsWith("revoked")) return refusal;
  if (token.startsWith("bare")) return { status: 401 };
  if (kind === "refresh" && token.startsWith("stale")) {
    await new Promise((r) => setTimeout(r, 1_500));
    return refusal;
  }
  if (kind === "refresh" && token.startsWith("rotating")) {
    const slow = token.startsWith("rotating-slow");
    if (slow) await new Promise((r) => setTimeout(r, 1_000));
    const taken = await fake.admin.from("oauth_states").delete().eq("state", `fake-strava:${token}`).eq("user_id", fake.userId).select("state");
    if (taken.error) return { status: 503 };
    if (!taken.data?.length) return refusal;
    const next = `${slow ? "rotating-slow" : "rotating"}-${crypto.randomUUID()}`;
    const kept = await fake.admin.from("oauth_states").insert({ state: `fake-strava:${next}`, user_id: fake.userId, provider: "strava" });
    if (kept.error) return { status: 503 };
    if (token.startsWith("rotating-lost")) return { status: 0 };
    const expiresAt = token.startsWith("rotating-unsaved") ? Number.NaN : sixHours();
    return { status: 200, tokens: { accessToken: `live-${crypto.randomUUID()}`, refreshToken: next, expiresAt } };
  }
  if (kind === "refresh") return { status: 200, tokens: { accessToken: `live-${crypto.randomUUID()}`, refreshToken: token, expiresAt: sixHours() } };
  return { status: 200 };
}

/**
 * The fake Strava's code exchange, for test accounts. "rotating-lost" stands for the case the token mark guards: Strava
 * issues a new grant, so the member's current fake refresh token stops working at once, and the answer never reaches
 * us. "rotating-lost-slow" first waits 4 s, so a refresh of ours can start and finish while the exchange is on its
 * way, and the exchange then ends whatever token is current. Any other fake code is refused, as Strava refuses a used
 * or unknown code.
 */
async function fakeExchange(fake: NonNullable<Fake>, code: string): Promise<StravaTokens> {
  if (code.startsWith("rotating-lost")) {
    if (code.startsWith("rotating-lost-slow")) await new Promise((r) => setTimeout(r, 4_000));
    const dropped = await fake.admin.from("oauth_states").delete().like("state", "fake-strava:%").eq("user_id", fake.userId);
    if (dropped.error) throw new StravaTokenError(0);
    await fake.admin.from("oauth_states").insert({ state: `fake-strava:rotating-${crypto.randomUUID()}`, user_id: fake.userId, provider: "strava" });
    throw new StravaTokenError(0);
  }
  throw new StravaTokenError(400);
}

/** Starts Strava's webhook for the app. Uses the client secret from the function's own settings. */
export async function subscribe(callbackUrl: string, verifyToken: string): Promise<{ id?: number; error?: string }> {
  const res = await fetch(`${API}/push_subscriptions`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId(), client_secret: Deno.env.get("STRAVA_CLIENT_SECRET") ?? "", callback_url: callbackUrl, verify_token: verifyToken }),
    signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
  });
  const j = await res.json().catch(() => ({}));
  return res.ok ? { id: j.id } : { error: JSON.stringify(j).slice(0, 300) };
}
