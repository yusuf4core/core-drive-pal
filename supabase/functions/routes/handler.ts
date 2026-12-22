// The routes function's work, with what it talks to passed in, so packages/api/tests/routes.ts can run it in Bun
// against the local database and a fake Overpass. index.ts gives it the real ones. No npm: imports here.
//
// POST { activity, distanceM, start: { lat, lng } } with the member's access token. In order:
// 1. Signed in, or 401 (before the body is read).
// 2. The start is rounded to the centre of its 500 m grid square (roundStart) and the precise point is dropped.
//    A request that is not a valid one: 400.
// 3. One use is taken (claim_route_use: ROUTE_DAILY_CAP a UK day, ROUTE_USES_PER_MINUTE a minute).
// 4. The map for the box round the start's 2 km tile (routeBox) comes from memory or from OVERPASS_URL (one POST,
//    MAP_TIMEOUT_MS, at most MAP_REPLY_MAX_BYTES). Once the provider has been called the use is kept, whatever it
//    answered, so no member can make more fetches than their uses. The use is given back only when nothing was asked
//    of the provider: OVERPASS_URL not set, the provider paused, or the box failed in the last MAP_FAILED_MS.
// 5. suggestLoops (packages/core/src/route-suggest.ts) and the loops go back.
//
// Protecting the provider: a box that failed (our own timeout, a lost connection, any other error or an oversized
// reply) is remembered for MAP_FAILED_MS and not asked for again, for anyone; only the provider's own 429 or 503
// pauses every fetch, for every member, for MAP_PAUSE_MS (or its Retry-After, up to MAP_PAUSE_MAX_MS), so no member
// can pause the others by asking for a box that is slow on purpose; and members asking for the same box at once share
// one fetch.
//
// Stores nothing about the member: no start point, box, route or log line with a place in it. The map cache is keyed
// by the query alone (a 2 km tile, an activity and a distance band; no member, no time but its own expiry) and lives
// only in this function's memory.
// A refusal is { ok: false, code } with status 200 (401 when signed out), so the app reads it the same way.
import {
  isRouteActivity, MAP_CACHE_BOXES, MAP_CACHE_MS, MAP_FAILED_MS, MAP_PAUSE_MAX_MS, MAP_PAUSE_MS, MAP_REPLY_MAX_BYTES, MAP_TIMEOUT_MS, overpassElements, overpassQuery, roundStart, routeBox, suggestLoops, validDistance, validStart, type LatLng, type OsmElement, type RouteActivity, type RouteLoop,
} from "../../../packages/core/src/route-suggest.ts";

export type RouteRefusal = "signed-out" | "bad-request" | "cap" | "slow" | "unavailable" | "too-big" | "none";
export type RoutesReply = { ok: true; loops: RouteLoop[]; attribution: string } | { ok: false; code: RouteRefusal };

export type Claim = { ok: true; id: string; used: number } | { ok: false; reason: "cap" | "slow"; used: number };

export type RoutesDeps = {
  /** The signed-in member's id for an access token, or null. */
  userId(token: string): Promise<string | null>;
  /** Takes one use (claim_route_use). */
  claim(userId: string): Promise<Claim>;
  /** Gives a use back when nothing was asked of the provider for it. */
  giveBack(useId: string): Promise<void>;
  /** OVERPASS_URL: an Overpass interpreter endpoint. Not set: the function answers "unavailable". */
  overpassUrl: string | null;
  fetch?: typeof fetch;
  timeoutMs?: number;
  maxBytes?: number;
  now?: () => number;
};

export const ATTRIBUTION = "© OpenStreetMap contributors";
/** Who we are to the map provider: the service, never a member. */
export const USER_AGENT = "4Core route suggestions (https://app.4corefuel.com)";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-app-language",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};
const reply = (body: RoutesReply, status = 200) => new Response(JSON.stringify(body), { status, headers });
const refuse = (code: RouteRefusal, status = 200) => reply({ ok: false, code }, status);

// ---------------------------------------------------------------- Map cache: by query only

type Cached = { elements: OsmElement[]; expires: number };
const cache = new Map<string, Cached>();
/** Boxes the provider failed on, and until when they are not asked for again. */
const failed = new Map<string, { code: "unavailable" | "too-big"; expires: number }>();
/** Fetches under way, so members asking for the same box at once share one. */
const inflight = new Map<string, Promise<Fetched>>();
/** No fetch for anyone before this time: the provider refused or failed. */
let pausedUntil = 0;

/** Clears the map cache, the failed boxes and any pause. For tests. */
export function clearMapCache(): void {
  cache.clear();
  failed.clear();
  inflight.clear();
  pausedUntil = 0;
}

function failedBefore(query: string, now: number) {
  const hit = failed.get(query);
  if (!hit) return null;
  if (hit.expires <= now) {
    failed.delete(query);
    return null;
  }
  return hit.code;
}

function rememberFailure(query: string, code: "unavailable" | "too-big", now: number) {
  failed.delete(query);
  failed.set(query, { code, expires: now + MAP_FAILED_MS });
  while (failed.size > MAP_CACHE_BOXES * 4) failed.delete(failed.keys().next().value!);
}

/** How long to pause after the provider refused: its Retry-After (seconds) if longer than ours, up to the maximum. */
function pauseFor(retryAfter: string | null): number {
  const asked = retryAfter !== null && /^\d+$/.test(retryAfter.trim()) ? Number(retryAfter.trim()) * 1000 : 0;
  return Math.min(MAP_PAUSE_MAX_MS, Math.max(MAP_PAUSE_MS, asked));
}

function cached(query: string, now: number): OsmElement[] | null {
  const hit = cache.get(query);
  if (!hit) return null;
  if (hit.expires <= now) {
    cache.delete(query);
    return null;
  }
  return hit.elements;
}

function remember(query: string, elements: OsmElement[], now: number) {
  cache.delete(query);
  cache.set(query, { elements, expires: now + MAP_CACHE_MS });
  while (cache.size > MAP_CACHE_BOXES) cache.delete(cache.keys().next().value!);
}

// ---------------------------------------------------------------- The map provider

/** `pause`: the provider refused or failed, so stop asking it for this long. */
type Fetched = { ok: true; elements: OsmElement[] } | { ok: false; code: "unavailable" | "too-big"; pause?: number };

/** The body of a reply, read up to a size limit. Null when it is bigger. */
async function readCapped(res: Response, maxBytes: number): Promise<string | null> {
  const declared = Number(res.headers.get("content-length") ?? "0");
  if (declared > maxBytes) {
    await res.body?.cancel().catch(() => {});
    return null;
  }
  if (!res.body) return "";
  const reader = res.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    all.set(p, at);
    at += p.byteLength;
  }
  return new TextDecoder().decode(all);
}

/** One POST of the query to the provider: the only thing it ever receives from us. */
async function fetchMap(query: string, url: string, deps: RoutesDeps): Promise<Fetched> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), deps.timeoutMs ?? MAP_TIMEOUT_MS);
  try {
    const res = await (deps.fetch ?? fetch)(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json", "User-Agent": USER_AGENT },
      body: new URLSearchParams({ data: query }).toString(),
      signal: controller.signal,
      redirect: "error",
    });
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      // Only the provider saying it is overloaded pauses everyone. Other errors stay with this box.
      const refused = res.status === 429 || res.status === 503;
      return refused ? { ok: false, code: "unavailable", pause: pauseFor(res.headers.get("retry-after")) } : { ok: false, code: "unavailable" };
    }
    const text = await readCapped(res, deps.maxBytes ?? MAP_REPLY_MAX_BYTES);
    if (text === null) return { ok: false, code: "too-big" };
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return { ok: false, code: "unavailable" };
    }
    const elements = overpassElements(parsed);
    return elements ? { ok: true, elements } : { ok: false, code: "unavailable" };
  } catch {
    // Our own timeout, no connection or a refused redirect: remembered against this box only (MAP_FAILED_MS), never
    // a pause for everyone, because a member could cause it on purpose with a big box in a dense city.
    return { ok: false, code: "unavailable" };
  } finally {
    clearTimeout(timer);
  }
}

/** The map for a query from the provider, sharing a fetch already under way for the same query. */
function sharedFetch(query: string, url: string, deps: RoutesDeps): Promise<Fetched> {
  const running = inflight.get(query);
  if (running) return running;
  const next = fetchMap(query, url, deps).finally(() => inflight.delete(query));
  inflight.set(query, next);
  return next;
}

// ---------------------------------------------------------------- The request

type Ask = { activity: RouteActivity; distanceM: number; start: LatLng };

/** The request, with the start already rounded. The precise point is not kept past this function. */
async function readAsk(req: Request): Promise<Ask | null> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return null;
  }
  if (!body || typeof body !== "object") return null;
  const { activity, distanceM, start } = body as Record<string, unknown>;
  if (!isRouteActivity(activity) || !validDistance(activity, distanceM) || !validStart(start)) return null;
  return { activity, distanceM: Math.round(distanceM), start: roundStart(start) };
}

export async function handleRoutes(req: Request, deps: RoutesDeps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return refuse("bad-request", 405);
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const user = token ? await deps.userId(token).catch(() => null) : null;
  if (!user) return refuse("signed-out", 401);
  const ask = await readAsk(req);
  if (!ask) return refuse("bad-request", 400);

  const claim = await deps.claim(user).catch(() => null);
  if (!claim) {
    console.error("routes: claim failed");
    return refuse("unavailable");
  }
  if (!claim.ok) return refuse(claim.reason);

  const now = (deps.now ?? Date.now)();
  const query = overpassQuery(ask.activity, routeBox(ask.start, ask.distanceM));
  let elements = cached(query, now);
  if (!elements) {
    // Nothing is asked of the provider in these cases, so the use goes back.
    const before = failedBefore(query, now);
    const notAsked = !deps.overpassUrl ? "unavailable" : now < pausedUntil ? "unavailable" : before;
    if (notAsked) {
      await deps.giveBack(claim.id).catch(() => {});
      return refuse(notAsked);
    }
    // From here the provider is asked (or a fetch already under way is shared), so the use is kept.
    const map = await sharedFetch(query, deps.overpassUrl!, deps);
    if (!map.ok) {
      const after = (deps.now ?? Date.now)();
      rememberFailure(query, map.code, after);
      if (map.pause) pausedUntil = Math.max(pausedUntil, after + map.pause);
      // Only the code is logged: never a place or a member.
      console.error("routes: map", map.code, map.pause ? "paused" : "");
      return refuse(map.code);
    }
    elements = map.elements;
    remember(query, elements, now);
  }

  const result = suggestLoops(elements, { activity: ask.activity, start: ask.start, distanceM: ask.distanceM });
  if (!result.ok) return refuse(result.reason === "too-big" ? "too-big" : "none");
  return reply({ ok: true, loops: result.loops, attribution: ATTRIBUTION });
}
