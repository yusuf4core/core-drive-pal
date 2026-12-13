// Strava: runs, rides and walks, read-only. Tokens never leave the server. Strava data is shown only to the member it
// belongs to and never goes to an AI provider (packages/core/src/activity-sources.ts, PRIVATE_SOURCES).
import { stravaKind, type ImportedActivity } from "../../../packages/core/src/activity-sources.ts";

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

export const exchangeCode = (code: string) => tokenCall({ code, grant_type: "authorization_code" });
export const refresh = (refreshToken: string) => tokenCall({ refresh_token: refreshToken, grant_type: "refresh_token" });

/** Removes 4Core's access at Strava. Best effort. */
export async function deauthorize(accessToken: string): Promise<void> {
  await fetch("https://www.strava.com/oauth/deauthorize", { method: "POST", headers: { Authorization: `Bearer ${accessToken}` } }).catch(() => undefined);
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

async function get<T>(token: string, path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 401) throw new StravaTokenError(401);
  if (!res.ok) throw new Error(`Strava ${path.split("?")[0]}: ${res.status}`);
  return (await res.json()) as T;
}

/** The member's activities since a time, oldest first. */
export async function activitiesSince(token: string, afterMs: number): Promise<StravaActivity[]> {
  const out: StravaActivity[] = [];
  for (let page = 1; page <= 10; page++) {
    const batch = await get<StravaActivity[]>(token, `/athlete/activities?after=${Math.floor(afterMs / 1000)}&per_page=100&page=${page}`);
    out.push(...batch);
    if (batch.length < 100) break;
  }
  return out;
}

export const activity = (token: string, id: string) => get<StravaActivity>(token, `/activities/${encodeURIComponent(id)}`);

/** Starts Strava's webhook for the app. Uses the client secret from the function's own settings. */
export async function subscribe(callbackUrl: string, verifyToken: string): Promise<{ id?: number; error?: string }> {
  const res = await fetch(`${API}/push_subscriptions`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId(), client_secret: Deno.env.get("STRAVA_CLIENT_SECRET") ?? "", callback_url: callbackUrl, verify_token: verifyToken }),
  });
  const j = await res.json().catch(() => ({}));
  return res.ok ? { id: j.id } : { error: JSON.stringify(j).slice(0, 300) };
}
