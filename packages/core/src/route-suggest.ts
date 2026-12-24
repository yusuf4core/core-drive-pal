// Route suggestions: loops of about a chosen distance that start and finish at one point, built from OpenStreetMap
// ways in the JSON the Overpass API returns. Pure: no network, no clock, no randomness except a seeded one, so the
// same map and the same request always give the same loops.
//
// The routes edge function (supabase/functions/routes) rounds the member's start point (roundStart), fetches the map
// for a box around it (routeBox, overpassQuery) and runs suggestLoops. The phone then turns a loop to begin at the
// point nearest the member (loopFromNearest), so the precise start never leaves the phone.
//
// Which ways each activity may use, and how much each is preferred, is one table: ROUTE_RULES.
// Imports use explicit .ts paths so Deno can bundle this for the edge function.
import { haversineM, pathLengthM } from "./gps-run.ts";

export type RouteActivity = "run" | "walk" | "hike" | "ride";
export const ROUTE_ACTIVITIES: readonly RouteActivity[] = ["run", "walk", "hike", "ride"];
export const isRouteActivity = (x: unknown): x is RouteActivity => typeof x === "string" && (ROUTE_ACTIVITIES as readonly string[]).includes(x);

export type LatLng = { lat: number; lng: number };
export type RoutePoint = [lat: number, lng: number];

// ---------------------------------------------------------------- Rules

/**
 * How a kind of way is used for an activity: `cost` multiplies its length when choosing a way (1 is a footpath for
 * a run; higher is less wanted), and `needs` names what the way must carry to be used at all. A way that is not in
 * an activity's table is never used.
 * - pavement: a pavement (sidewalk=*) or explicit foot access. Trunk roads have no pavement unless tagged.
 * - bikes: explicit bicycle access (bicycle=yes, designated or permissive).
 * - cycle-lane: a cycle lane or track on the road, or explicit bicycle access.
 */
export type WayRule = { cost: number; needs?: "pavement" | "bikes" | "cycle-lane" };

const FOOT: Record<string, WayRule> = {
  footway: { cost: 1 }, path: { cost: 1 }, pedestrian: { cost: 1 }, track: { cost: 1.1 }, bridleway: { cost: 1.1 },
  cycleway: { cost: 1.3 }, living_street: { cost: 1.15 }, residential: { cost: 1.3 }, service: { cost: 1.6 },
  unclassified: { cost: 1.6 }, road: { cost: 1.8 }, tertiary: { cost: 2 }, tertiary_link: { cost: 2 },
  secondary: { cost: 2.6 }, secondary_link: { cost: 2.6 }, primary: { cost: 3.2 }, primary_link: { cost: 3.2 },
  trunk: { cost: 4, needs: "pavement" }, trunk_link: { cost: 4, needs: "pavement" }, steps: { cost: 2 },
};

/** The ways each activity may use and how much each is preferred. Motorways are in none of them. */
export const ROUTE_RULES: Record<RouteActivity, Record<string, WayRule>> = {
  run: FOOT,
  walk: { ...FOOT, steps: { cost: 1.4 } },
  hike: { ...FOOT, path: { cost: 0.9 }, track: { cost: 0.95 }, bridleway: { cost: 0.95 }, footway: { cost: 1.05 }, residential: { cost: 1.5 }, steps: { cost: 1.3 } },
  ride: {
    cycleway: { cost: 1 }, living_street: { cost: 1.2 }, residential: { cost: 1.2 }, unclassified: { cost: 1.3 },
    service: { cost: 1.5 }, road: { cost: 1.6 }, tertiary: { cost: 1.6 }, tertiary_link: { cost: 1.6 },
    secondary: { cost: 2.2 }, secondary_link: { cost: 2.2 }, primary: { cost: 3 }, primary_link: { cost: 3 },
    track: { cost: 1.5 }, bridleway: { cost: 1.6 }, path: { cost: 1.6 },
    footway: { cost: 1.8, needs: "bikes" }, pedestrian: { cost: 1.8, needs: "bikes" },
    trunk: { cost: 4, needs: "cycle-lane" }, trunk_link: { cost: 4, needs: "cycle-lane" },
  },
};

/** Kinds of way counted as paths (off the road) when a loop says how much of it is paths. */
const PATH_KINDS = new Set(["footway", "path", "pedestrian", "track", "bridleway", "cycleway", "steps"]);
const ALLOWED = new Set(["yes", "designated", "permissive", "official"]);
/** A mode tag that keeps the activity off a way: closed, or open only in name. */
const MODE_CLOSED = new Set(["no", "private", "use_sidepath", "discouraged"]);
/** access=* values that mean no public right to use the way, unless the activity's own mode tag lets it in. */
const ACCESS_CLOSED = new Set(["private", "no", "customers", "delivery", "agricultural", "forestry", "permit", "military", "emergency"]);
/** Busy roads: never on foot where a pavement is mapped as missing. */
const BUSY_ROADS = new Set(["primary", "primary_link", "secondary", "secondary_link", "trunk", "trunk_link"]);
/** Rights of way that carry no cycling right in England and Wales: a ride needs bicycle access tagged on them. */
const FOOT_ONLY_DESIGNATIONS = new Set(["public_footpath"]);
const UNPAVED = new Set(["unpaved", "dirt", "earth", "ground", "grass", "gravel", "fine_gravel", "compacted", "mud", "sand", "woodchips"]);

type Tags = Record<string, string | undefined>;

/** The tag that says whether the activity's own mode may use a way: foot for runs, walks and hikes, bicycle for rides. */
const modeTag = (activity: RouteActivity) => (activity === "ride" ? "bicycle" : "foot");

/**
 * The cost per metre of a way for an activity, or null when it must never be used: not in the activity's table
 * (motorways, construction), private or no access, closed to the activity's mode, a motor road, an area, or missing
 * what its rule needs.
 */
export function wayCost(tags: Tags, activity: RouteActivity): number | null {
  const kind = tags["highway"];
  if (!kind) return null;
  const rule = ROUTE_RULES[activity][kind];
  if (!rule) return null;
  if (tags["area"] === "yes" || tags["motorroad"] === "yes") return null;
  const mode = tags[modeTag(activity)];
  if (mode !== undefined && (MODE_CLOSED.has(mode) || (mode === "dismount" && activity === "ride"))) return null;
  const modeAllowed = mode !== undefined && ALLOWED.has(mode);
  const access = tags["access"];
  if (access !== undefined && ACCESS_CLOSED.has(access) && !modeAllowed) return null;
  // A busy road mapped with no pavement is left out on foot, whatever else it says: the tags leave doubt.
  if (activity !== "ride" && BUSY_ROADS.has(kind) && noPavement(tags)) return null;
  if (activity === "ride" && tags["designation"] !== undefined && FOOT_ONLY_DESIGNATIONS.has(tags["designation"]) && !modeAllowed) return null;
  if (rule.needs === "pavement" && !modeAllowed && !hasPavement(tags)) return null;
  if (rule.needs === "bikes" && !modeAllowed) return null;
  if (rule.needs === "cycle-lane" && !modeAllowed && !hasCycleLane(tags)) return null;
  let cost = rule.cost;
  const unpaved = tags["surface"] !== undefined && UNPAVED.has(tags["surface"]);
  if (unpaved && activity === "hike") cost *= 0.85;
  if (unpaved && activity === "ride") cost *= 1.3;
  return cost;
}

function hasPavement(tags: Tags): boolean {
  const values = [tags["sidewalk"], tags["sidewalk:both"], tags["sidewalk:left"], tags["sidewalk:right"]];
  return values.some((v) => v !== undefined && v !== "no" && v !== "none" && v !== "separate");
}

/** A pavement mapped as missing: on both sides, or on each side separately. */
function noPavement(tags: Tags): boolean {
  const none = (v: string | undefined) => v === "no" || v === "none";
  return none(tags["sidewalk"]) || none(tags["sidewalk:both"]) || (none(tags["sidewalk:left"]) && none(tags["sidewalk:right"]));
}

function hasCycleLane(tags: Tags): boolean {
  const values = [tags["cycleway"], tags["cycleway:both"], tags["cycleway:left"], tags["cycleway:right"]];
  return values.some((v) => v !== undefined && v !== "no" && v !== "none" && v !== "separate");
}

/** Which directions a way may be followed in: both, forward only (along its nodes) or backward only. */
function wayDirection(tags: Tags, activity: RouteActivity): "both" | "forward" | "backward" {
  const value = activity === "ride"
    ? tags["oneway:bicycle"] ?? (tags["junction"] === "roundabout" ? "yes" : tags["oneway"])
    : tags["oneway:foot"];
  if (value === "yes" || value === "1" || value === "true") return "forward";
  if (value === "-1" || value === "reverse") return "backward";
  return "both";
}

// ---------------------------------------------------------------- Limits

/** Distances a member may ask for, in metres, per activity. */
export const ROUTE_DISTANCE_M: Record<RouteActivity, { min: number; max: number }> = {
  run: { min: 1_000, max: 21_000 },
  walk: { min: 1_000, max: 15_000 },
  hike: { min: 3_000, max: 20_000 },
  ride: { min: 5_000, max: 30_000 },
};

/** The distances offered, in kilometres or miles as the member reads them. */
export const ROUTE_DISTANCE_CHOICES: Record<RouteActivity, { km: number[]; mi: number[] }> = {
  run: { km: [3, 5, 8, 10], mi: [2, 3, 5, 6] },
  walk: { km: [2, 3, 5, 8], mi: [1, 2, 3, 5] },
  hike: { km: [5, 8, 12, 16], mi: [3, 5, 8, 10] },
  ride: { km: [10, 15, 20, 30], mi: [6, 10, 12, 18] },
};

/** A loop is offered only within this share of the asked distance. Otherwise: no route found. */
export const ROUTE_TOLERANCE = 0.15;
/** At most this share of a loop may go over the same way twice (a lead-in to a loop is fine; an out-and-back is not). */
export const MAX_RETRACE_SHARE = 0.25;
/** Two loops sharing more than this share of the shorter one are near-copies: only the better is kept. */
export const MAX_OVERLAP_SHARE = 0.6;
/** How many loops to offer at most. */
export const MAX_LOOPS = 3;
/** The start is the nearest usable junction within this distance of the (rounded) start point. */
export const START_SNAP_M = 800;

/** Graph size and search limits, so a dense city map cannot hang the function (edge functions have little CPU time). */
export const MAX_GRAPH_NODES = 40_000;
export const MAX_GRAPH_EDGES = 100_000;
export const MAX_ELEMENTS = 150_000;
export const MAX_SEARCH_STEPS = 250_000;

/** Tries per request: each a triangle at a different bearing, refined a few times towards the asked distance. */
const ATTEMPTS = 8;
const REFINES = 3;
/** Street networks wind: a triangle of straight sides is about this much shorter than the ways that follow it. */
const DETOUR = 1.3;
/** A way already used in this loop costs this much more again, so legs go round rather than back. */
const REUSE_PENALTY = 4;

/** Uses per member: per UK day, and per minute. The function enforces them through claim_route_use. */
export const ROUTE_DAILY_CAP = 20;
export const ROUTE_USES_PER_MINUTE = 3;

/** The largest map reply the function reads, and how long it waits for the map. */
export const MAP_REPLY_MAX_BYTES = 8_000_000;
export const MAP_TIMEOUT_MS = 12_000;
/** How long a map box is kept in the function's memory, and how many boxes at most. */
export const MAP_CACHE_MS = 6 * 3_600_000;
export const MAP_CACHE_BOXES = 24;
/** A box that failed (too big, not a map, an error, our own timeout, a lost connection) is not asked for again, by
 * anyone, for this long. Only that box: other boxes are still fetched. */
export const MAP_FAILED_MS = 10 * 60_000;
/** After the provider itself says it is overloaded (429 or 503), no box is fetched for anyone for this long, or for as
 * long as its Retry-After asks, up to MAP_PAUSE_MAX_MS. Nothing a member can cause on purpose pauses everyone. */
export const MAP_PAUSE_MS = 5 * 60_000;
export const MAP_PAUSE_MAX_MS = 30 * 60_000;

// ---------------------------------------------------------------- Privacy: rounding and the map box

/**
 * The start point is rounded to the centre of a grid square this many metres across before anything else, on the
 * phone and again on the server. A square holds hundreds of homes in a town, so neither the map provider nor our
 * server can place a home from it, and a loop still passes within a few hundred metres of the member.
 */
export const ROUTE_GRID_M = 500;
const M_PER_DEG_LAT = 111_320;

const round = (x: number, dp: number) => Math.round(x * 10 ** dp) / 10 ** dp;

export function validStart(p: unknown): p is LatLng {
  if (!p || typeof p !== "object") return false;
  const { lat, lng } = p as Record<string, unknown>;
  return typeof lat === "number" && typeof lng === "number" && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 85 && Math.abs(lng) <= 180;
}

/** The centre of the grid square the point is in. Every point in a square gives the same answer. */
export function roundStart(p: LatLng): LatLng {
  const latStep = ROUTE_GRID_M / M_PER_DEG_LAT;
  const lat = (Math.floor(p.lat / latStep) + 0.5) * latStep;
  const lngStep = ROUTE_GRID_M / (M_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180));
  const lng = (Math.floor(p.lng / lngStep) + 0.5) * lngStep;
  return { lat: round(lat, 5), lng: round(lng, 5) };
}

/**
 * The map box is built round the centre of a tile this many metres across, never round the start: the query the
 * provider receives, and the function's map cache, can tell at most which 2 km tile was asked about, not which 500 m
 * square. The start itself (500 m) only picks where loops begin, inside the function.
 */
export const ROUTE_TILE_M = 2_000;

/** The centre of the ROUTE_TILE_M tile a point is in. */
export function routeTile(p: LatLng): LatLng {
  const latStep = ROUTE_TILE_M / M_PER_DEG_LAT;
  const lat = (Math.floor(p.lat / latStep) + 0.5) * latStep;
  const lngStep = ROUTE_TILE_M / (M_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180));
  const lng = (Math.floor(p.lng / lngStep) + 0.5) * lngStep;
  return { lat: round(lat, 5), lng: round(lng, 5) };
}

export type Box = { south: number; west: number; north: number; east: number };

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/**
 * The map box for a start and a distance: centred on the start's tile, and far enough out that a loop from anywhere
 * in the tile fits (a loop rarely goes further than about 0.3 of its length from its start), in 500 m steps so
 * members in the same tile share boxes. Kept inside the map's edges (latitude 85, longitude 180).
 */
export function routeBox(start: LatLng, distanceM: number): Box {
  const tile = routeTile(start);
  const r = Math.ceil((0.3 * distanceM + ROUTE_GRID_M + ROUTE_TILE_M / 2) / 500) * 500;
  const dLat = r / M_PER_DEG_LAT;
  const dLng = r / (M_PER_DEG_LAT * Math.cos((tile.lat * Math.PI) / 180));
  return {
    south: round(clamp(tile.lat - dLat, -85, 85), 4),
    west: round(clamp(tile.lng - dLng, -180, 180), 4),
    north: round(clamp(tile.lat + dLat, -85, 85), 4),
    east: round(clamp(tile.lng + dLng, -180, 180), 4),
  };
}

/**
 * The whole query the map provider receives: the kinds of way the activity may use, inside the box, with their tags
 * and their points. Nothing about the member.
 */
export function overpassQuery(activity: RouteActivity, box: Box): string {
  const kinds = Object.keys(ROUTE_RULES[activity]).sort().join("|");
  return `[out:json][timeout:${Math.floor(MAP_TIMEOUT_MS / 1000)}];way["highway"~"^(${kinds})$"](${box.south},${box.west},${box.north},${box.east});out body qt;>;out skel qt;`;
}

/** The distance asked for, if it is one the activity allows. */
export function validDistance(activity: RouteActivity, distanceM: unknown): distanceM is number {
  const r = ROUTE_DISTANCE_M[activity];
  return typeof distanceM === "number" && Number.isFinite(distanceM) && distanceM >= r.min && distanceM <= r.max;
}

// ---------------------------------------------------------------- Map data

export type OsmNode = { type: "node"; id: number; lat: number; lon: number };
export type OsmWay = { type: "way"; id: number; nodes: number[]; tags?: Tags };
export type OsmElement = OsmNode | OsmWay | { type: string; id: number };

/** The elements of an Overpass reply, or null when it is not one. Anything else in it, and any element that is not
 * an object with a type and a numeric id, is ignored. */
export function overpassElements(reply: unknown): OsmElement[] | null {
  if (!reply || typeof reply !== "object") return null;
  const elements = (reply as { elements?: unknown }).elements;
  if (!Array.isArray(elements)) return null;
  return elements.filter((e): e is OsmElement => !!e && typeof e === "object" && typeof (e as { type?: unknown }).type === "string" && typeof (e as { id?: unknown }).id === "number");
}

type Edge = { to: number; len: number; cost: number; id: number; path: boolean };
export type RouteGraph = { lat: number[]; lng: number[]; adj: Edge[][]; edgeLen: number[]; comp: number[]; compLen: Map<number, number> };

/** The graph an activity may use, or "too-big" past the limits. Nodes without a position are left out. */
export function buildGraph(elements: readonly OsmElement[], activity: RouteActivity): RouteGraph | "too-big" {
  if (elements.length > MAX_ELEMENTS) return "too-big";
  const pos = new Map<number, [number, number]>();
  for (const el of elements) {
    if (el.type !== "node") continue;
    const n = el as OsmNode;
    if (Number.isFinite(n.lat) && Number.isFinite(n.lon)) pos.set(n.id, [n.lat, n.lon]);
  }
  const index = new Map<number, number>();
  const g: RouteGraph = { lat: [], lng: [], adj: [], edgeLen: [], comp: [], compLen: new Map() };
  const node = (osm: number): number | null => {
    const known = index.get(osm);
    if (known !== undefined) return known;
    const p = pos.get(osm);
    if (!p) return null;
    const i = g.lat.length;
    index.set(osm, i);
    g.lat.push(p[0]);
    g.lng.push(p[1]);
    g.adj.push([]);
    return i;
  };
  let directed = 0;
  // Ways in id order, so the graph (and so the loops) never depends on the order the provider sent them in.
  const ways = elements.filter((e): e is OsmWay => e.type === "way" && Array.isArray((e as OsmWay).nodes)).sort((a, b) => a.id - b.id);
  for (const way of ways) {
    const tags = way.tags && typeof way.tags === "object" ? way.tags : {};
    const cost = wayCost(tags, activity);
    if (cost === null) continue;
    const dir = wayDirection(tags, activity);
    const path = PATH_KINDS.has(tags["highway"] ?? "");
    for (let k = 1; k < way.nodes.length; k++) {
      const a = node(way.nodes[k - 1]!);
      const b = node(way.nodes[k]!);
      if (a === null || b === null || a === b) continue;
      if (g.lat.length > MAX_GRAPH_NODES) return "too-big";
      const len = haversineM({ lat: g.lat[a]!, lng: g.lng[a]! }, { lat: g.lat[b]!, lng: g.lng[b]! });
      const id = g.edgeLen.length;
      g.edgeLen.push(len);
      if (dir !== "backward") g.adj[a]!.push({ to: b, len, cost: len * cost, id, path });
      if (dir !== "forward") g.adj[b]!.push({ to: a, len, cost: len * cost, id, path });
      directed += dir === "both" ? 2 : 1;
      if (directed > MAX_GRAPH_EDGES) return "too-big";
    }
  }
  // Connected parts (ignoring direction), and how much way each has.
  const parent = g.lat.map((_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]!]!;
      i = parent[i]!;
    }
    return i;
  };
  for (let a = 0; a < g.adj.length; a++) for (const e of g.adj[a]!) parent[find(a)] = find(e.to);
  g.comp = g.lat.map((_, i) => find(i));
  const counted = new Set<number>();
  for (let a = 0; a < g.adj.length; a++) {
    for (const e of g.adj[a]!) {
      if (counted.has(e.id)) continue;
      counted.add(e.id);
      g.compLen.set(g.comp[a]!, (g.compLen.get(g.comp[a]!) ?? 0) + e.len);
    }
  }
  return g;
}

// ---------------------------------------------------------------- Search

/** A small seeded random number generator (mulberry32), so the same request always tries the same bearings. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** A whole number from a string (FNV-1a), for a default seed. */
export function seedFrom(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** A point `metres` away on a bearing (radians from north), on a flat Earth: fine at these distances. */
function offset(p: LatLng, bearing: number, metres: number): LatLng {
  return { lat: p.lat + (metres * Math.cos(bearing)) / M_PER_DEG_LAT, lng: p.lng + (metres * Math.sin(bearing)) / (M_PER_DEG_LAT * Math.cos((p.lat * Math.PI) / 180)) };
}

function nearestNode(g: RouteGraph, p: LatLng, ok: (i: number) => boolean, withinM = Infinity): number | null {
  let best: number | null = null;
  let bestD = withinM;
  for (let i = 0; i < g.lat.length; i++) {
    if (!ok(i)) continue;
    const d = haversineM(p, { lat: g.lat[i]!, lng: g.lng[i]! });
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/** A binary heap of [priority, node], smallest first. */
class Heap {
  private p: number[] = [];
  private v: number[] = [];
  get size() {
    return this.v.length;
  }
  push(priority: number, value: number) {
    const p = this.p;
    const v = this.v;
    let i = v.length;
    p.push(priority);
    v.push(value);
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (p[up]! <= priority) break;
      p[i] = p[up]!;
      v[i] = v[up]!;
      i = up;
    }
    p[i] = priority;
    v[i] = value;
  }
  pop(): number {
    const p = this.p;
    const v = this.v;
    const top = v[0]!;
    const lastP = p.pop()!;
    const lastV = v.pop()!;
    if (v.length) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= v.length) break;
        if (c + 1 < v.length && p[c + 1]! < p[c]!) c++;
        if (p[c]! >= lastP) break;
        p[i] = p[c]!;
        v[i] = v[c]!;
        i = c;
      }
      p[i] = lastP;
      v[i] = lastV;
    }
    return top;
  }
}

type Budget = { steps: number };
type Step = { node: number; edge: Edge };

/**
 * The cheapest way from a to b (A*, never over-estimating: the cheapest way costs at least its straight-line length
 * times the activity's lowest cost), with ways already in `used` costing REUSE_PENALTY times more. Null when there is
 * none, or the search budget runs out.
 */
function cheapest(g: RouteGraph, a: number, b: number, used: ReadonlySet<number>, minCost: number, budget: Budget): Step[] | null {
  if (a === b) return [];
  const target = { lat: g.lat[b]!, lng: g.lng[b]! };
  const h = (i: number) => haversineM({ lat: g.lat[i]!, lng: g.lng[i]! }, target) * minCost;
  const dist = new Map<number, number>([[a, 0]]);
  const prev = new Map<number, Step & { from: number }>();
  const heap = new Heap();
  heap.push(h(a), a);
  const done = new Set<number>();
  while (heap.size) {
    if (--budget.steps < 0) return null;
    const u = heap.pop();
    if (done.has(u)) continue;
    done.add(u);
    if (u === b) break;
    const du = dist.get(u)!;
    for (const e of g.adj[u]!) {
      const nd = du + (used.has(e.id) ? e.cost * REUSE_PENALTY : e.cost);
      if (nd < (dist.get(e.to) ?? Infinity)) {
        dist.set(e.to, nd);
        prev.set(e.to, { node: e.to, edge: e, from: u });
        heap.push(nd + h(e.to), e.to);
      }
    }
  }
  if (!done.has(b)) return null;
  const out: Step[] = [];
  for (let at = b; at !== a; ) {
    const s = prev.get(at)!;
    out.push({ node: s.node, edge: s.edge });
    at = s.from;
  }
  return out.reverse();
}

export type RouteLoop = {
  /** Stable for the same request. */
  id: string;
  distanceM: number;
  /** How far from the asked distance, in metres, and as a share of it (0.04 is 4% longer; negative is shorter). */
  offByM: number;
  offByShare: number;
  /** Share of the loop on paths, tracks and cycleways rather than roads. */
  pathShare: number;
  /** Starts and finishes at the same point. */
  points: RoutePoint[];
};

export type RouteSuggestion = { ok: true; loops: RouteLoop[] } | { ok: false; reason: "no-route" | "too-big" };

/** The search budget for a request: what it asks for, never above MAX_SEARCH_STEPS and never below 0. */
export function searchBudget(asked?: number): number {
  return Number.isFinite(asked) ? Math.max(0, Math.min(MAX_SEARCH_STEPS, asked!)) : MAX_SEARCH_STEPS;
}

/** `searchSteps` lowers the search budget (never above MAX_SEARCH_STEPS); the function never sets it. */
export type SuggestInput = { activity: RouteActivity; start: LatLng; distanceM: number; seed?: number; max?: number; searchSteps?: number };

type Candidate = { steps: Step[]; start: number; lengthM: number; retrace: number; pathShare: number; offBy: number; edges: Map<number, number> };

function measure(g: RouteGraph, start: number, steps: Step[], distanceM: number): Candidate {
  const edges = new Map<number, number>();
  let lengthM = 0;
  let pathM = 0;
  let retraced = 0;
  for (const s of steps) {
    lengthM += s.edge.len;
    if (s.edge.path) pathM += s.edge.len;
    const times = (edges.get(s.edge.id) ?? 0) + 1;
    edges.set(s.edge.id, times);
    if (times > 1) retraced += s.edge.len * (times === 2 ? 2 : 1);
  }
  return { steps, start, lengthM, retrace: lengthM ? retraced / lengthM : 1, pathShare: lengthM ? pathM / lengthM : 0, offBy: (lengthM - distanceM) / distanceM, edges };
}

/** Metres two loops share, over the shorter loop's length. */
function overlap(g: RouteGraph, a: Candidate, b: Candidate): number {
  let shared = 0;
  for (const id of a.edges.keys()) if (b.edges.has(id)) shared += g.edgeLen[id]!;
  return shared / Math.min(a.lengthM, b.lengthM);
}

/**
 * Up to `max` distinct loops of about `distanceM` from the usable junction nearest `start`. Each try is a triangle
 * (start, then two points at a seeded bearing) whose legs follow the cheapest ways, avoiding ways already used, scaled
 * a few times towards the asked distance. Loops off by more than ROUTE_TOLERANCE, or going back over themselves for
 * more than MAX_RETRACE_SHARE, are not offered; nor is a near-copy of a better one. No loop at all: "no-route".
 */
export function suggestLoops(elements: readonly OsmElement[], input: SuggestInput): RouteSuggestion {
  const { activity, start, distanceM } = input;
  const max = Math.max(1, Math.min(MAX_LOOPS, input.max ?? MAX_LOOPS));
  const g = buildGraph(elements, activity);
  if (g === "too-big") return { ok: false, reason: "too-big" };
  // Start on a part of the map with enough way for a loop, so an island next to the start cannot trap it.
  const s = nearestNode(g, start, (i) => (g.compLen.get(g.comp[i]!) ?? 0) >= distanceM * 0.5 && g.adj[i]!.length > 0, START_SNAP_M);
  if (s === null) return { ok: false, reason: "no-route" };
  const comp = g.comp[s]!;
  const minCost = Math.min(...Object.values(ROUTE_RULES[activity]).map((r) => r.cost)) * (activity === "hike" ? 0.85 : 1);
  const random = seededRandom(input.seed ?? seedFrom(`${activity}:${Math.round(distanceM)}:${start.lat.toFixed(5)}:${start.lng.toFixed(5)}`));
  const base = random() * 2 * Math.PI;
  const budget: Budget = { steps: searchBudget(input.searchSteps) };
  const here = { lat: g.lat[s]!, lng: g.lng[s]! };
  const candidates: Candidate[] = [];

  for (let i = 0; i < ATTEMPTS && budget.steps > 0; i++) {
    const bearing = base + (i * 2 * Math.PI) / ATTEMPTS;
    const turn = (i % 2 === 0 ? 1 : -1) * (Math.PI / 3);
    let side = distanceM / (3 * DETOUR);
    let best: Candidate | null = null;
    for (let r = 0; r < REFINES && budget.steps > 0; r++) {
      const inComp = (k: number) => g.comp[k] === comp && k !== s;
      const a = nearestNode(g, offset(here, bearing, side), inComp);
      const b = nearestNode(g, offset(here, bearing + turn, side), (k) => inComp(k) && k !== a);
      if (a === null || b === null) break;
      const used = new Set<number>();
      const steps: Step[] = [];
      let failed = false;
      for (const [from, to] of [[s, a], [a, b], [b, s]] as const) {
        const leg = cheapest(g, from, to, used, minCost, budget);
        if (!leg) {
          failed = true;
          break;
        }
        for (const st of leg) {
          steps.push(st);
          used.add(st.edge.id);
        }
      }
      if (failed || !steps.length) break;
      const c = measure(g, s, steps, distanceM);
      if (!best || Math.abs(c.offBy) < Math.abs(best.offBy)) best = c;
      if (Math.abs(c.offBy) <= 0.05) break;
      side *= distanceM / c.lengthM;
    }
    if (best && Math.abs(best.offBy) <= ROUTE_TOLERANCE && best.retrace <= MAX_RETRACE_SHARE) candidates.push(best);
  }

  // Closest to the asked distance first, then the one with more paths; ties by the order they were tried.
  const ranked = candidates.map((c, i) => ({ c, i })).sort((x, y) => Math.abs(x.c.offBy) - Math.abs(y.c.offBy) || y.c.pathShare - x.c.pathShare || x.i - y.i);
  const picked: Candidate[] = [];
  for (const { c } of ranked) {
    if (picked.length >= max) break;
    if (picked.every((p) => overlap(g, p, c) <= MAX_OVERLAP_SHARE)) picked.push(c);
  }
  if (!picked.length) return { ok: false, reason: "no-route" };
  return {
    ok: true,
    loops: picked.map((c, n) => {
      const points: RoutePoint[] = [[round(g.lat[c.start]!, 6), round(g.lng[c.start]!, 6)]];
      for (const st of c.steps) points.push([round(g.lat[st.node]!, 6), round(g.lng[st.node]!, 6)]);
      const lengthM = Math.round(c.lengthM);
      return { id: `loop-${n + 1}`, distanceM: lengthM, offByM: lengthM - Math.round(distanceM), offByShare: round(c.offBy, 3), pathShare: round(c.pathShare, 2), points };
    }),
  };
}

// ---------------------------------------------------------------- On the phone

/**
 * The loop turned to begin and finish at its point nearest the member, and how far that point is from them. Done on
 * the phone, so the member's precise position is never sent anywhere.
 */
export function loopFromNearest(points: readonly RoutePoint[], here: LatLng): { points: RoutePoint[]; toStartM: number } {
  if (points.length < 2) return { points: [...points], toStartM: points.length ? haversineM(here, { lat: points[0]![0], lng: points[0]![1] }) : 0 };
  // The last point repeats the first: turn the open ring, then close it again.
  const ring = points.slice(0, -1);
  let best = 0;
  let bestD = Infinity;
  ring.forEach(([lat, lng], i) => {
    const d = haversineM(here, { lat, lng });
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  const turned = [...ring.slice(best), ...ring.slice(0, best)];
  return { points: [...turned, turned[0]!], toStartM: bestD };
}

/**
 * Where a route's number sits on the map: its point farthest from where it starts, so the numbers of routes that
 * share a start sit apart, out on each route. Null for a route with no points.
 */
export function loopLabelPoint(points: readonly RoutePoint[]): RoutePoint | null {
  const first = points[0];
  if (!first) return null;
  let best: RoutePoint = first;
  let bestD = -1;
  for (const p of points) {
    const d = haversineM({ lat: first[0], lng: first[1] }, { lat: p[0], lng: p[1] });
    if (d > bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** One line on the map of suggested routes, in the order it is drawn (later on top). */
export type RouteMapLine = { key: string; route: number; role: "other" | "halo" | "chosen"; points: readonly RoutePoint[] };

/**
 * The lines to draw for `routes` with `selected` chosen, and nothing else: the other routes first, then the chosen
 * route's halo and the chosen route on top. Every key carries the selection, so a new choice draws every line afresh
 * (Apple Maps keeps an overlay's first drawing while it stays on the map), and the chosen line's points are always the
 * selected route's. A selection out of range falls back to the first route.
 */
export function routeMapLines(routes: ReadonlyArray<readonly RoutePoint[]>, selected: number): RouteMapLine[] {
  if (routes.length === 0) return [];
  const chosen = Number.isInteger(selected) && selected >= 0 && selected < routes.length ? selected : 0;
  const others = routes.flatMap((points, i): RouteMapLine[] => (i === chosen ? [] : [{ key: `s${chosen}-other-${i}`, route: i, role: "other", points }]));
  const points = routes[chosen]!;
  return [...others, { key: `s${chosen}-halo-${chosen}`, route: chosen, role: "halo", points }, { key: `s${chosen}-chosen-${chosen}`, route: chosen, role: "chosen", points }];
}

/** A loop's length in metres from its points (the same maths as a recorded route). */
export const loopLengthM = (points: readonly RoutePoint[]) => pathLengthM(points.map(([lat, lng]) => ({ lat, lng })));

/** Whole kilometres or miles for a distance choice, as metres. */
export const choiceMetres = (value: number, unit: "km" | "mi") => Math.round(value * (unit === "mi" ? 1609.344 : 1000));

/** The suggested loops' activity for a GPS session kind: open-water swims get none. */
export function routeActivityFor(kind: string): RouteActivity | null {
  return isRouteActivity(kind) ? kind : null;
}
