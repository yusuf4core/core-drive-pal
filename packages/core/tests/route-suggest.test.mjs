import { describe, expect, it } from "bun:test";
import {
  buildGraph, choiceMetres, isRouteActivity, loopFromNearest, loopLengthM, MAP_CACHE_MS, MAP_FAILED_MS, MAP_PAUSE_MAX_MS, MAP_PAUSE_MS, MAP_REPLY_MAX_BYTES,
  MAP_TIMEOUT_MS, MAX_ELEMENTS, MAX_GRAPH_EDGES, MAX_GRAPH_NODES, MAX_OVERLAP_SHARE, MAX_RETRACE_SHARE, MAX_SEARCH_STEPS, searchBudget, overpassElements,
  overpassQuery, ROUTE_ACTIVITIES, ROUTE_DAILY_CAP, ROUTE_DISTANCE_CHOICES, ROUTE_DISTANCE_M, ROUTE_GRID_M, ROUTE_RULES, ROUTE_TILE_M, ROUTE_TOLERANCE,
  ROUTE_USES_PER_MINUTE, routeActivityFor, routeBox, routeTile, roundStart, seededRandom, seedFrom, suggestLoops, validDistance, validStart, wayCost,
} from "../src/route-suggest.ts";
import { haversineM } from "../src/gps-run.ts";
// A small real extract: Hyde Park, London, from OpenStreetMap (© OpenStreetMap contributors, ODbL 1.0), fetched once by
// hand from the public Overpass API on 2026-12-22 and trimmed to the tags route-suggest.ts reads. See meta in the file.
import hydePark from "./fixtures/osm-hyde-park.json" with { type: "json" };

// ---------------------------------------------------------------- Hand-made maps

const O = { lat: 51.0, lng: -1.0 };
const M_LAT = 111_320;
const mLng = (lat) => M_LAT * Math.cos((lat * Math.PI) / 180);
/** A point `x` metres east and `y` metres north of the origin. */
const at = (x, y) => ({ lat: O.lat + y / M_LAT, lng: O.lng + x / mLng(O.lat) });

function mapBuilder() {
  const elements = [];
  let nextNode = 1;
  let nextWay = 1;
  const nodes = new Map();
  const node = (x, y) => {
    const key = `${x},${y}`;
    if (!nodes.has(key)) {
      const id = nextNode++;
      const p = at(x, y);
      nodes.set(key, id);
      elements.push({ type: "node", id, lat: p.lat, lon: p.lng });
    }
    return nodes.get(key);
  };
  const way = (points, tags) => elements.push({ type: "way", id: nextWay++, nodes: points.map(([x, y]) => node(x, y)), tags });
  return { elements, way, node };
}

/** An n x n grid of streets `step` metres apart, from (x0, y0). */
function grid(b, { n, step, x0 = 0, y0 = 0, tags = { highway: "residential" } }) {
  for (let i = 0; i < n; i++) {
    const row = [];
    const col = [];
    for (let j = 0; j < n; j++) {
      row.push([x0 + j * step, y0 + i * step]);
      col.push([x0 + i * step, y0 + j * step]);
    }
    b.way(row, tags);
    b.way(col, tags);
  }
}

/** A ring of `count` points with radius r metres around (cx, cy). */
function ring(cx, cy, r, count = 48) {
  const pts = [];
  for (let k = 0; k <= count; k++) {
    const a = (2 * Math.PI * (k % count)) / count;
    pts.push([Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a))]);
  }
  return pts;
}

const isLoop = (points) => points.length > 2 && points[0][0] === points.at(-1)[0] && points[0][1] === points.at(-1)[1];

// ---------------------------------------------------------------- Rules

describe("route rules", () => {
  it("never uses motorways, for any activity, whatever the tags say", () => {
    for (const a of ROUTE_ACTIVITIES) {
      expect(ROUTE_RULES[a].motorway).toBeUndefined();
      expect(ROUTE_RULES[a].motorway_link).toBeUndefined();
      expect(wayCost({ highway: "motorway", foot: "yes", bicycle: "yes", sidewalk: "both" }, a)).toBeNull();
    }
  });

  it("never uses steps for a ride, but walks may", () => {
    expect(ROUTE_RULES.ride.steps).toBeUndefined();
    expect(wayCost({ highway: "steps" }, "ride")).toBeNull();
    expect(wayCost({ highway: "steps" }, "walk")).toBe(1.4);
  });

  it("refuses private and no-access ways unless the activity is let in", () => {
    expect(wayCost({ highway: "service", access: "private" }, "run")).toBeNull();
    expect(wayCost({ highway: "track", access: "no" }, "hike")).toBeNull();
    expect(wayCost({ highway: "track", access: "private", foot: "yes" }, "run")).toBe(1.1);
    expect(wayCost({ highway: "track", access: "private", foot: "yes" }, "ride")).toBeNull();
  });

  it("refuses ways closed to the activity’s own mode", () => {
    expect(wayCost({ highway: "path", foot: "no" }, "run")).toBeNull();
    expect(wayCost({ highway: "path", bicycle: "no" }, "ride")).toBeNull();
    expect(wayCost({ highway: "path", bicycle: "no" }, "walk")).toBe(1);
    expect(wayCost({ highway: "cycleway", foot: "no" }, "walk")).toBeNull();
  });

  it("uses a trunk road on foot only with a pavement, and on a bike only with a cycle lane", () => {
    expect(wayCost({ highway: "trunk" }, "run")).toBeNull();
    expect(wayCost({ highway: "trunk", sidewalk: "no" }, "run")).toBeNull();
    expect(wayCost({ highway: "trunk", sidewalk: "separate" }, "run")).toBeNull();
    expect(wayCost({ highway: "trunk", sidewalk: "both" }, "run")).toBe(4);
    expect(wayCost({ highway: "trunk", "sidewalk:left": "yes" }, "walk")).toBe(4);
    expect(wayCost({ highway: "trunk" }, "ride")).toBeNull();
    expect(wayCost({ highway: "trunk", cycleway: "lane" }, "ride")).toBe(4);
  });

  it("lets bikes on footways only where bikes are allowed", () => {
    expect(wayCost({ highway: "footway" }, "ride")).toBeNull();
    expect(wayCost({ highway: "footway", bicycle: "designated" }, "ride")).toBe(1.8);
  });

  it("prefers paths to roads, and quiet streets to busy ones", () => {
    for (const a of ["run", "walk", "hike"]) {
      expect(wayCost({ highway: "footway" }, a)).toBeLessThan(wayCost({ highway: "residential" }, a));
      expect(wayCost({ highway: "residential" }, a)).toBeLessThan(wayCost({ highway: "primary" }, a));
    }
    expect(wayCost({ highway: "cycleway" }, "ride")).toBeLessThan(wayCost({ highway: "primary" }, "ride"));
    expect(wayCost({ highway: "path", surface: "dirt" }, "hike")).toBeLessThan(wayCost({ highway: "path" }, "hike"));
    expect(wayCost({ highway: "track", surface: "gravel" }, "ride")).toBeGreaterThan(wayCost({ highway: "track" }, "ride"));
  });

  it("ignores areas, ways under construction and motor roads", () => {
    expect(wayCost({ highway: "pedestrian", area: "yes" }, "walk")).toBeNull();
    expect(wayCost({ highway: "construction" }, "run")).toBeNull();
    expect(wayCost({ highway: "primary", motorroad: "yes" }, "run")).toBeNull();
    expect(wayCost({}, "run")).toBeNull();
  });

  it("knows its activities and distances", () => {
    expect(isRouteActivity("run")).toBe(true);
    expect(isRouteActivity("swim-open")).toBe(false);
    expect(routeActivityFor("swim-open")).toBeNull();
    expect(routeActivityFor("ride")).toBe("ride");
    for (const a of ROUTE_ACTIVITIES) {
      for (const unit of ["km", "mi"]) {
        for (const v of ROUTE_DISTANCE_CHOICES[a][unit]) expect(validDistance(a, choiceMetres(v, unit))).toBe(true);
      }
    }
    expect(validDistance("run", 500)).toBe(false);
    expect(validDistance("run", 50_000)).toBe(false);
    expect(validDistance("run", "5000")).toBe(false);
    expect(choiceMetres(5, "mi")).toBe(8047);
    expect(ROUTE_DISTANCE_M.ride.max).toBe(30_000);
  });
});

// ---------------------------------------------------------------- Privacy

describe("rounding the start", () => {
  it("gives every point in a grid square the same start, within the square", () => {
    const a = roundStart({ lat: 51.50731, lng: -0.12764 });
    const b = roundStart({ lat: 51.50735, lng: -0.12761 });
    expect(a).toEqual(b);
    expect(roundStart(a)).toEqual(a);
    // The rounded point is never further than half the square's diagonal from where the member is.
    for (const p of [{ lat: 51.50731, lng: -0.12764 }, { lat: 55.9533, lng: -3.1883 }, { lat: -33.8688, lng: 151.2093 }, { lat: 0.0001, lng: 0.0001 }]) {
      expect(haversineM(p, roundStart(p))).toBeLessThanOrEqual((ROUTE_GRID_M * Math.SQRT2) / 2 + 1);
    }
  });

  it("is coarse: points a few metres apart share it, and squares are about 500 m across", () => {
    const p = { lat: 51.5, lng: -0.1 };
    const centre = roundStart(p);
    const north = roundStart({ lat: centre.lat + ROUTE_GRID_M / 111_320, lng: centre.lng });
    expect(Math.round(haversineM(centre, north))).toBe(ROUTE_GRID_M);
    const east = roundStart({ lat: centre.lat, lng: centre.lng + ROUTE_GRID_M / (111_320 * Math.cos((centre.lat * Math.PI) / 180)) });
    expect(Math.abs(haversineM(centre, east) - ROUTE_GRID_M)).toBeLessThan(2);
  });

  it("keeps five decimal places at most", () => {
    const r = roundStart({ lat: 51.123456789, lng: -0.987654321 });
    expect(String(r.lat).split(".")[1].length).toBeLessThanOrEqual(5);
    expect(String(r.lng).split(".")[1].length).toBeLessThanOrEqual(5);
  });

  it("checks the start", () => {
    expect(validStart({ lat: 51.5, lng: -0.1 })).toBe(true);
    expect(validStart({ lat: 91, lng: 0 })).toBe(false);
    expect(validStart({ lat: 85, lng: 180 })).toBe(true);
    expect(validStart({ lat: 86, lng: 0 })).toBe(false);
    expect(validStart({ lat: -86, lng: 0 })).toBe(false);
    expect(validStart({ lat: 0, lng: 181 })).toBe(false);
    expect(validStart({ lat: "51", lng: 0 })).toBe(false);
    expect(validStart({ lat: NaN, lng: 0 })).toBe(false);
    expect(validStart(null)).toBe(false);
  });
});

describe("the map request", () => {
  it("is a box around the start’s 2 km tile, never the start, in 500 m steps, sized for the distance", () => {
    expect(ROUTE_TILE_M).toBe(2000);
    const c = { lat: 51.5, lng: 0 };
    const tile = routeTile(c);
    const box = routeBox(c, 5000);
    // 0.3 x 5000 + 500 + half a tile (1000) = 3000 m each way from the tile's centre.
    expect(Math.abs((box.north - tile.lat) * 111_320 - 3000)).toBeLessThan(10);
    expect(Math.abs((tile.lat - box.south) * 111_320 - 3000)).toBeLessThan(10);
    expect(routeBox(c, 5000)).toEqual(routeBox(c, 4900));
    expect(routeBox(c, 10_000).north).toBeGreaterThan(box.north);
    // Every point in the tile, in whichever 500 m square, gives the same box.
    const lngStep = 2000 / (111_320 * Math.cos((tile.lat * Math.PI) / 180));
    const corners = [[-0.49, -0.49], [0.49, 0.49], [-0.49, 0.49], [0.2, -0.3]].map(([y, x]) => ({ lat: tile.lat + (y * 2000) / 111_320, lng: tile.lng + x * lngStep }));
    expect(new Set(corners.map((p) => JSON.stringify(roundStart(p)))).size).toBeGreaterThan(1);
    for (const p of corners) expect(routeBox(p, 5000)).toEqual(box);
    // And a loop from anywhere in the tile (up to 0.3 of its length plus 500 m out) stays inside the box.
    for (const p of corners) {
      const reach = (0.3 * 5000 + 500) / 111_320;
      expect(p.lat + reach).toBeLessThanOrEqual(box.north + 1e-4);
      expect(p.lat - reach).toBeGreaterThanOrEqual(box.south - 1e-4);
    }
  });

  it("stays inside the map’s edges near the poles and the 180th meridian", () => {
    const east = routeBox({ lat: 0, lng: 179.999 }, 20_000);
    expect(east.east).toBeLessThanOrEqual(180);
    expect(routeBox({ lat: 0, lng: -179.999 }, 20_000).west).toBeGreaterThanOrEqual(-180);
    expect(routeBox({ lat: 84.99, lng: 10 }, 20_000).north).toBeLessThanOrEqual(85);
    expect(routeBox({ lat: -84.99, lng: 10 }, 20_000).south).toBeGreaterThanOrEqual(-85);
  });

  it("asks only for the kinds of way the activity may use, and nothing else", () => {
    const q = overpassQuery("ride", { south: 51.49, west: -0.13, north: 51.51, east: -0.11 });
    expect(q).toBe(
      '[out:json][timeout:12];way["highway"~"^(bridleway|cycleway|footway|living_street|path|pedestrian|primary|primary_link|residential|road|secondary|secondary_link|service|tertiary|tertiary_link|track|trunk|trunk_link|unclassified)$"](51.49,-0.13,51.51,-0.11);out body qt;>;out skel qt;',
    );
    expect(q).not.toContain("motorway");
    expect(q).not.toContain("steps");
    expect(overpassQuery("walk", { south: 1, west: 2, north: 3, east: 4 })).toContain("steps");
  });

  it("reads an Overpass reply, and nothing that is not one", () => {
    expect(overpassElements({ elements: [] })).toEqual([]);
    expect(overpassElements({ remark: "runtime error" })).toBeNull();
    expect(overpassElements("<html>")).toBeNull();
    expect(overpassElements(null)).toBeNull();
    // Junk inside the list is dropped, so it can never crash the graph.
    expect(overpassElements({ elements: [null, 5, "x", { type: "node" }, { id: 2 }, { type: "node", id: 1, lat: 0, lon: 0 }] })).toEqual([{ type: "node", id: 1, lat: 0, lon: 0 }]);
    expect(suggestLoops(overpassElements({ elements: [null, { type: "way", id: 1, nodes: null, tags: null }, { type: "way", id: 2, nodes: [1, "a"], tags: "x" }] }), { activity: "run", start: at(0, 0), distanceM: 3000 })).toEqual({ ok: false, reason: "no-route" });
  });
});

// ---------------------------------------------------------------- Loops

describe("loops on a grid", () => {
  const b = mapBuilder();
  grid(b, { n: 13, step: 250 });
  const start = at(1500, 1500);

  it("finds up to three distinct loops near the asked distance, starting and finishing at the start", () => {
    const r = suggestLoops(b.elements, { activity: "run", start, distanceM: 5000 });
    expect(r.ok).toBe(true);
    expect(r.loops.length).toBe(3);
    for (const loop of r.loops) {
      expect(isLoop(loop.points)).toBe(true);
      expect(haversineM(start, { lat: loop.points[0][0], lng: loop.points[0][1] })).toBeLessThan(1);
      expect(Math.abs(loop.offByShare)).toBeLessThanOrEqual(ROUTE_TOLERANCE);
    }
    expect(r.loops.map((l) => l.id)).toEqual(["loop-1", "loop-2", "loop-3"]);
  });

  it("gives exact distances: the length of its points, and how far that is from the asked distance", () => {
    const r = suggestLoops(b.elements, { activity: "run", start, distanceM: 5000 });
    for (const loop of r.loops) {
      expect(Math.abs(loop.distanceM - loopLengthM(loop.points))).toBeLessThanOrEqual(1);
      expect(loop.offByM).toBe(loop.distanceM - 5000);
      expect(loop.offByShare).toBeCloseTo((loop.distanceM - 5000) / 5000, 2);
      // Grid streets are 250 m apart and every turn is a junction, so every loop is a whole number of blocks.
      const blocks = loop.distanceM / haversineM(at(0, 0), at(0, 250));
      expect(Math.abs(blocks - Math.round(blocks))).toBeLessThan(0.05);
    }
    // Closest first.
    const off = r.loops.map((l) => Math.abs(l.offByShare));
    expect([...off].sort((x, y) => x - y)).toEqual(off);
  });

  it("never offers near-copies", () => {
    const r = suggestLoops(b.elements, { activity: "run", start, distanceM: 5000 });
    const edges = (pts) => new Set(pts.slice(1).map((p, i) => [pts[i].join(), p.join()].sort().join("|")));
    for (let i = 0; i < r.loops.length; i++) {
      for (let j = i + 1; j < r.loops.length; j++) {
        const a = edges(r.loops[i].points);
        const c = edges(r.loops[j].points);
        const shared = [...a].filter((e) => c.has(e)).length;
        expect(shared / Math.min(a.size, c.size)).toBeLessThanOrEqual(MAX_OVERLAP_SHARE + 0.05);
      }
    }
  });

  it("is the same every time for the same map and request, and the order of the map does not matter", () => {
    const one = suggestLoops(b.elements, { activity: "run", start, distanceM: 5000 });
    const two = suggestLoops([...b.elements].reverse(), { activity: "run", start, distanceM: 5000 });
    expect(two).toEqual(one);
    const seeded = suggestLoops(b.elements, { activity: "run", start, distanceM: 5000, seed: 7 });
    expect(suggestLoops(b.elements, { activity: "run", start, distanceM: 5000, seed: 7 })).toEqual(seeded);
  });

  it("offers fewer when asked", () => {
    const r = suggestLoops(b.elements, { activity: "run", start, distanceM: 5000, max: 1 });
    expect(r.loops.length).toBe(1);
  });

  it("gives nothing rather than a bad loop when the map is too small for the distance", () => {
    expect(suggestLoops(b.elements, { activity: "run", start, distanceM: 21_000 })).toEqual({ ok: false, reason: "no-route" });
  });

  it("gives nothing when the start is far from any way", () => {
    expect(suggestLoops(b.elements, { activity: "run", start: at(-5000, -5000), distanceM: 3000 })).toEqual({ ok: false, reason: "no-route" });
  });
});

describe("a park loop", () => {
  // A ring footpath round a park (radius 500 m, about 3.1 km round), reached by a 200 m path from the start.
  const b = mapBuilder();
  b.way(ring(0, 0, 500), { highway: "footway" });
  b.way([[700, 0], [500, 0]], { highway: "footway" });
  const start = at(700, 0);

  it("goes round the park once, with the lead-in at each end", () => {
    const r = suggestLoops(b.elements, { activity: "run", start, distanceM: 3500 });
    expect(r.ok).toBe(true);
    // The ring is the only loop there is: one, not three copies of it.
    expect(r.loops.length).toBe(1);
    const loop = r.loops[0];
    expect(isLoop(loop.points)).toBe(true);
    expect(loop.pathShare).toBe(1);
    // About 3.14 km round plus 2 x 200 m.
    expect(Math.abs(loop.distanceM - (2 * Math.PI * 500 + 400))).toBeLessThan(40);
  });

  it("prefers the park path to a parallel road", () => {
    const withRoad = mapBuilder();
    withRoad.way(ring(0, 0, 500), { highway: "footway" });
    withRoad.way(ring(0, 0, 520), { highway: "secondary" });
    withRoad.way([[700, 0], [520, 0], [500, 0]], { highway: "footway" });
    const r = suggestLoops(withRoad.elements, { activity: "run", start: at(700, 0), distanceM: 3500 });
    expect(r.ok).toBe(true);
    expect(r.loops[0].pathShare).toBeGreaterThan(0.95);
  });
});

describe("maps with no loop", () => {
  it("a dead end: one path out and back is not a loop", () => {
    const b = mapBuilder();
    const line = [];
    for (let x = 0; x <= 6000; x += 100) line.push([x, 0]);
    b.way(line, { highway: "footway" });
    expect(suggestLoops(b.elements, { activity: "run", start: at(0, 0), distanceM: 5000 })).toEqual({ ok: false, reason: "no-route" });
  });

  it("a tree of paths with no circuit is not a loop either", () => {
    const b = mapBuilder();
    b.way([[0, 0], [2000, 0]], { highway: "path" });
    b.way([[1000, 0], [1000, 1500]], { highway: "path" });
    b.way([[1000, 1500], [0, 2500]], { highway: "path" });
    b.way([[1000, 1500], [2000, 2500]], { highway: "path" });
    expect(suggestLoops(b.elements, { activity: "walk", start: at(0, 0), distanceM: 4000 })).toEqual({ ok: false, reason: "no-route" });
  });

  it("an island: a start near a small separate loop, with the mainland out of reach, finds nothing", () => {
    const b = mapBuilder();
    b.way(ring(0, 0, 100, 12), { highway: "footway" });
    grid(b, { n: 8, step: 250, x0: 3000, y0: 0 });
    expect(suggestLoops(b.elements, { activity: "run", start: at(150, 0), distanceM: 5000 })).toEqual({ ok: false, reason: "no-route" });
  });

  it("an island next to the mainland: starts on the mainland, never on the island", () => {
    const b = mapBuilder();
    b.way(ring(0, 0, 60, 12), { highway: "footway" });
    grid(b, { n: 9, step: 250, x0: 300, y0: -1000 });
    const r = suggestLoops(b.elements, { activity: "run", start: at(0, 0), distanceM: 4000 });
    expect(r.ok).toBe(true);
    for (const loop of r.loops) for (const [lat, lng] of loop.points) expect(haversineM({ lat, lng }, at(0, 0))).toBeGreaterThan(70);
  });
});

describe("a map cut by a motorway", () => {
  // Two grids joined only by a motorway (and its slip road): the east side is out of reach.
  const b = mapBuilder();
  grid(b, { n: 7, step: 250 });
  grid(b, { n: 7, step: 250, x0: 2500 });
  b.way([[1500, 750], [2000, 750], [2500, 750]], { highway: "motorway" });
  b.way([[1500, 1000], [2500, 1000]], { highway: "motorway_link" });
  const east = at(2500, 0).lng;

  for (const activity of ROUTE_ACTIVITIES) {
    it(`a ${activity} stays on its own side`, () => {
      const distanceM = activity === "ride" ? 5000 : activity === "hike" ? 3000 : 3000;
      const r = suggestLoops(b.elements, { activity, start: at(750, 750), distanceM });
      if (r.ok) for (const loop of r.loops) for (const [, lng] of loop.points) expect(lng).toBeLessThan(east);
    });
  }

  it("and when only crossing it would give the distance, there is no route", () => {
    expect(suggestLoops(b.elements, { activity: "run", start: at(750, 750), distanceM: 12_000 })).toEqual({ ok: false, reason: "no-route" });
  });

  it("a trunk road with no pavement cuts it the same way on foot", () => {
    const t = mapBuilder();
    grid(t, { n: 7, step: 250 });
    grid(t, { n: 7, step: 250, x0: 2500 });
    t.way([[1500, 750], [2500, 750]], { highway: "trunk" });
    const r = suggestLoops(t.elements, { activity: "walk", start: at(750, 750), distanceM: 3000 });
    expect(r.ok).toBe(true);
    for (const loop of r.loops) for (const [, lng] of loop.points) expect(lng).toBeLessThan(east);
  });
});

describe("rides", () => {
  it("never go up steps, even when steps are the only link", () => {
    const b = mapBuilder();
    grid(b, { n: 5, step: 500 });
    grid(b, { n: 5, step: 500, x0: 2200 });
    b.way([[2000, 1000], [2200, 1000]], { highway: "steps" });
    const east = at(2200, 0).lng;
    const r = suggestLoops(b.elements, { activity: "ride", start: at(1000, 1000), distanceM: 10_000 });
    if (r.ok) for (const loop of r.loops) for (const [, lng] of loop.points) expect(lng).toBeLessThan(east);
    const walk = suggestLoops(b.elements, { activity: "walk", start: at(2000, 1000), distanceM: 3000 });
    expect(walk.ok).toBe(true);
  });

  it("follow one-way streets one way only", () => {
    // A ring that is one-way anticlockwise: any ride loop on it goes anticlockwise.
    const b = mapBuilder();
    b.way(ring(0, 0, 800, 64), { highway: "residential", oneway: "yes" });
    b.way([[1000, 0], [800, 0]], { highway: "residential" });
    const r = suggestLoops(b.elements, { activity: "ride", start: at(1000, 0), distanceM: 5500 });
    expect(r.ok).toBe(true);
    const pts = r.loops[0].points;
    // After the lead-in (heading west to the ring at (800, 0)), the next step goes north: anticlockwise.
    const ringStart = pts.findIndex(([lat, lng]) => haversineM({ lat, lng }, at(800, 0)) < 1);
    expect(pts[ringStart + 1][0]).toBeGreaterThan(pts[ringStart][0]);
    // On foot the one-way does not apply.
    expect(suggestLoops(b.elements, { activity: "run", start: at(1000, 0), distanceM: 5500 }).ok).toBe(true);
  });
});

describe("limits", () => {
  it("a map past the graph limit is refused at once, not searched", () => {
    const b = mapBuilder();
    const side = Math.ceil(Math.sqrt(MAX_GRAPH_NODES)) + 2;
    grid(b, { n: side, step: 20 });
    const t0 = performance.now();
    expect(suggestLoops(b.elements, { activity: "run", start: at(100, 100), distanceM: 5000 })).toEqual({ ok: false, reason: "too-big" });
    expect(performance.now() - t0).toBeLessThan(5000);
    expect(buildGraph(b.elements, "run")).toBe("too-big");
  });

  it("a dense map just inside the limit still finishes quickly", () => {
    const b = mapBuilder();
    grid(b, { n: 150, step: 40 });
    const t0 = performance.now();
    const r = suggestLoops(b.elements, { activity: "run", start: at(3000, 3000), distanceM: 8000 });
    expect(performance.now() - t0).toBeLessThan(8000);
    expect(r.ok).toBe(true);
  });

  it("skips ways whose points are missing", () => {
    const b = mapBuilder();
    grid(b, { n: 9, step: 250 });
    b.elements.push({ type: "way", id: 9999, nodes: [123456, 123457], tags: { highway: "footway" } });
    expect(suggestLoops(b.elements, { activity: "run", start: at(1000, 1000), distanceM: 4000 }).ok).toBe(true);
  });
});

describe("on the phone", () => {
  it("turns a loop to start at the point nearest the member, keeping its length", () => {
    const pts = [[51, -1], [51.001, -1], [51.001, -0.998], [51, -0.998], [51, -1]];
    const turned = loopFromNearest(pts, { lat: 51.00102, lng: -0.99802 });
    expect(turned.points[0]).toEqual([51.001, -0.998]);
    expect(turned.points.at(-1)).toEqual([51.001, -0.998]);
    expect(turned.points.length).toBe(pts.length);
    expect(Math.round(loopLengthM(turned.points))).toBe(Math.round(loopLengthM(pts)));
    expect(turned.toStartM).toBeLessThan(5);
  });

  it("seeded randomness repeats", () => {
    const a = seededRandom(42);
    const b = seededRandom(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(seedFrom("run:5000")).toBe(seedFrom("run:5000"));
    expect(seedFrom("run:5000")).not.toBe(seedFrom("run:5001"));
  });
});

describe("a real map: Hyde Park, London (OpenStreetMap)", () => {
  const elements = overpassElements(hydePark);
  // A start inside the park, rounded as the function rounds it.
  const start = roundStart({ lat: 51.5075, lng: -0.1675 });

  it("finds park loops for a run, mostly on paths", () => {
    const r = suggestLoops(elements, { activity: "run", start, distanceM: 3000 });
    expect(r.ok).toBe(true);
    expect(r.loops.length).toBeGreaterThanOrEqual(2);
    for (const loop of r.loops) {
      expect(isLoop(loop.points)).toBe(true);
      expect(Math.abs(loop.offByShare)).toBeLessThanOrEqual(ROUTE_TOLERANCE);
      expect(loop.pathShare).toBeGreaterThan(0.5);
    }
  });

  it("gives the same loops every time", () => {
    expect(suggestLoops(elements, { activity: "walk", start, distanceM: 3000 })).toEqual(suggestLoops(elements, { activity: "walk", start, distanceM: 3000 }));
  });

  it("finds nothing when the extract is too small for the distance", () => {
    expect(suggestLoops(elements, { activity: "run", start, distanceM: 21_000 })).toEqual({ ok: false, reason: "no-route" });
  });

  it("goes back over itself very little", () => {
    const r = suggestLoops(elements, { activity: "run", start, distanceM: 3000 });
    for (const loop of r.loops) {
      const seen = new Map();
      let again = 0;
      loop.points.slice(1).forEach((p, i) => {
        const key = [loop.points[i].join(), p.join()].sort().join("|");
        const d = haversineM({ lat: loop.points[i][0], lng: loop.points[i][1] }, { lat: p[0], lng: p[1] });
        if (seen.has(key)) again += d * 2;
        seen.set(key, true);
      });
      expect(again / loop.distanceM).toBeLessThanOrEqual(MAX_RETRACE_SHARE + 0.01);
    }
  });
});

// ---------------------------------------------------------------- Review round 1: closed ways, one-ways, pinned limits

describe("ways closed or unsafe for the activity", () => {
  it("never uses farm, forestry, permit or military tracks on foot, unless foot access is tagged", () => {
    for (const access of ["agricultural", "forestry", "permit", "military", "customers", "delivery"]) {
      for (const a of ROUTE_ACTIVITIES) expect(wayCost({ highway: "track", access }, a)).toBeNull();
      expect(wayCost({ highway: "track", access, foot: "permissive" }, "walk")).toBe(1.1);
    }
  });

  it("never takes a ride along a public footpath unless bikes are allowed on it", () => {
    expect(wayCost({ highway: "path", designation: "public_footpath" }, "ride")).toBeNull();
    expect(wayCost({ highway: "track", designation: "public_footpath" }, "ride")).toBeNull();
    expect(wayCost({ highway: "path", designation: "public_footpath", bicycle: "yes" }, "ride")).toBe(1.6);
    expect(wayCost({ highway: "path", designation: "public_footpath" }, "walk")).toBe(1);
    expect(wayCost({ highway: "path", designation: "public_bridleway" }, "ride")).toBe(1.6);
  });

  it("never runs or walks along a busy road mapped with no pavement, whatever else it says", () => {
    for (const highway of ["primary", "primary_link", "secondary", "secondary_link", "trunk"]) {
      for (const a of ["run", "walk", "hike"]) {
        expect(wayCost({ highway, sidewalk: "no" }, a)).toBeNull();
        expect(wayCost({ highway, sidewalk: "none", foot: "yes" }, a)).toBeNull();
        expect(wayCost({ highway, "sidewalk:both": "no" }, a)).toBeNull();
        expect(wayCost({ highway, "sidewalk:left": "no", "sidewalk:right": "no" }, a)).toBeNull();
      }
    }
    // One side is enough, an untagged road stays as it was, and bikes may still ride it.
    expect(wayCost({ highway: "primary", "sidewalk:left": "no", "sidewalk:right": "yes" }, "run")).toBe(3.2);
    expect(wayCost({ highway: "secondary" }, "run")).toBe(2.6);
    expect(wayCost({ highway: "primary", sidewalk: "no" }, "ride")).toBe(3);
    // Quiet streets mapped with no pavement stay usable.
    expect(wayCost({ highway: "residential", sidewalk: "no" }, "run")).toBe(1.3);
  });

  it("treats discouraged, use-the-side-path and dismount as closed", () => {
    expect(wayCost({ highway: "path", foot: "discouraged" }, "run")).toBeNull();
    expect(wayCost({ highway: "residential", bicycle: "discouraged" }, "ride")).toBeNull();
    expect(wayCost({ highway: "secondary", foot: "use_sidepath" }, "walk")).toBeNull();
    expect(wayCost({ highway: "secondary", bicycle: "use_sidepath" }, "ride")).toBeNull();
    expect(wayCost({ highway: "pedestrian", bicycle: "dismount" }, "ride")).toBeNull();
    expect(wayCost({ highway: "path", bicycle: "dismount" }, "ride")).toBeNull();
    expect(wayCost({ highway: "residential", bicycle: "dismount" }, "ride")).toBeNull();
    expect(wayCost({ highway: "path", bicycle: "dismount" }, "walk")).toBe(1);
  });
});

describe("one-way streets on a bike", () => {
  // ring() runs anticlockwise, so a ring way's own direction is anticlockwise.
  const ridesOn = (tags) => {
    const b = mapBuilder();
    b.way(ring(0, 0, 800, 64), { highway: "residential", ...tags });
    b.way([[1000, 0], [800, 0]], { highway: "residential" });
    const r = suggestLoops(b.elements, { activity: "ride", start: at(1000, 0), distanceM: 5500 });
    if (!r.ok) return r;
    const pts = r.loops[0].points;
    const i = pts.findIndex(([lat, lng]) => haversineM({ lat, lng }, at(800, 0)) < 1);
    return pts[i + 1][0] > pts[i][0] ? "anticlockwise" : "clockwise";
  };

  it("follows oneway=-1 against the way’s own direction", () => {
    expect(ridesOn({ oneway: "-1" })).toBe("clockwise");
    expect(ridesOn({ oneway: "yes" })).toBe("anticlockwise");
  });

  it("treats a roundabout as one-way, even untagged", () => {
    expect(ridesOn({ junction: "roundabout" })).toBe("anticlockwise");
    expect(ridesOn({ junction: "roundabout", oneway: "no", "oneway:bicycle": "-1" })).toBe("clockwise");
  });

  it("lets bikes both ways where oneway:bicycle=no says so, and ignores one-ways on foot", () => {
    const two = [{ type: "node", id: 1, lat: 51, lon: -1 }, { type: "node", id: 2, lat: 51.001, lon: -1 }];
    const g = (tags, activity = "ride") => buildGraph([...two, { type: "way", id: 1, nodes: [1, 2], tags: { highway: "residential", ...tags } }], activity).adj.map((a) => a.length);
    expect(g({ oneway: "yes" })).toEqual([1, 0]);
    expect(g({ oneway: "-1" })).toEqual([0, 1]);
    expect(g({ junction: "roundabout" })).toEqual([1, 0]);
    expect(g({ oneway: "yes", "oneway:bicycle": "no" })).toEqual([1, 1]);
    expect(g({ oneway: "-1" }, "run")).toEqual([1, 1]);
  });
});

describe("pinned limits", () => {
  it("keeps its limits where they were agreed", () => {
    expect(ROUTE_TOLERANCE).toBe(0.15);
    expect(MAX_RETRACE_SHARE).toBe(0.25);
    expect(MAX_OVERLAP_SHARE).toBe(0.6);
    expect(MAX_SEARCH_STEPS).toBe(250_000);
    expect(MAX_GRAPH_NODES).toBe(40_000);
    expect(MAX_GRAPH_EDGES).toBe(100_000);
    expect(MAX_ELEMENTS).toBe(150_000);
    expect(ROUTE_GRID_M).toBe(500);
    expect(ROUTE_DAILY_CAP).toBe(20);
    expect(ROUTE_USES_PER_MINUTE).toBe(3);
    expect(MAP_REPLY_MAX_BYTES).toBe(8_000_000);
    expect(MAP_TIMEOUT_MS).toBe(12_000);
    expect(MAP_CACHE_MS).toBe(6 * 3_600_000);
    expect(MAP_FAILED_MS).toBe(10 * 60_000);
    expect(MAP_PAUSE_MS).toBe(5 * 60_000);
    expect(MAP_PAUSE_MAX_MS).toBe(30 * 60_000);
  });

  it("offers nothing off the asked distance by more than the tolerance", () => {
    // The park ring is the only loop there is, about 3.54 km with its lead-in.
    const b = mapBuilder();
    b.way(ring(0, 0, 500), { highway: "footway" });
    b.way([[700, 0], [500, 0]], { highway: "footway" });
    const start = at(700, 0);
    const ringM = 2 * Math.PI * 500 + 400;
    expect(suggestLoops(b.elements, { activity: "run", start, distanceM: Math.round(ringM / 1.1) }).ok).toBe(true);
    expect(suggestLoops(b.elements, { activity: "run", start, distanceM: Math.round(ringM / 1.25) })).toEqual({ ok: false, reason: "no-route" });
    expect(suggestLoops(b.elements, { activity: "run", start, distanceM: Math.round(ringM / 0.75) })).toEqual({ ok: false, reason: "no-route" });
  });

  it("stops searching when the search budget runs out", () => {
    const b = mapBuilder();
    grid(b, { n: 13, step: 250 });
    const ask = { activity: "run", start: at(1500, 1500), distanceM: 5000 };
    expect(suggestLoops(b.elements, ask).ok).toBe(true);
    expect(suggestLoops(b.elements, { ...ask, searchSteps: 20 })).toEqual({ ok: false, reason: "no-route" });
    // Never above the limit, whatever is asked.
    expect(suggestLoops(b.elements, { ...ask, searchSteps: 1e12 })).toEqual(suggestLoops(b.elements, ask));
    expect(searchBudget()).toBe(MAX_SEARCH_STEPS);
    expect(searchBudget(1e12)).toBe(MAX_SEARCH_STEPS);
    expect(searchBudget(MAX_SEARCH_STEPS + 1)).toBe(MAX_SEARCH_STEPS);
    expect(searchBudget(20)).toBe(20);
    expect(searchBudget(-5)).toBe(0);
    expect(searchBudget(Number.NaN)).toBe(MAX_SEARCH_STEPS);
  });

  it("builds the same graph whatever order the ways arrive in", () => {
    const b = mapBuilder();
    grid(b, { n: 6, step: 250 });
    const nodes = b.elements.filter((e) => e.type === "node");
    const ways = b.elements.filter((e) => e.type === "way");
    const reversed = [...nodes, ...[...ways].reverse()];
    const strip = (g) => ({ ...g, compLen: [...g.compLen.entries()] });
    expect(strip(buildGraph(reversed, "run"))).toEqual(strip(buildGraph(b.elements, "run")));
  });

  it("refuses a map past each graph limit on its own", () => {
    // Too many elements, though none of them are ways.
    const lots = Array.from({ length: MAX_ELEMENTS + 1 }, (_, i) => ({ type: "node", id: i + 1, lat: 51, lon: -1 }));
    expect(buildGraph(lots, "run")).toBe("too-big");
    expect(buildGraph(lots.slice(0, MAX_ELEMENTS), "run")).not.toBe("too-big");
    // Too many points, on one long one-way street (so few edges).
    const chain = [];
    for (let i = 0; i <= MAX_GRAPH_NODES + 1; i++) chain.push({ type: "node", id: i + 1, lat: 51 + i * 1e-5, lon: -1 });
    const line = (n) => [...chain.slice(0, n), { type: "way", id: 1, nodes: chain.slice(0, n).map((c) => c.id), tags: { highway: "residential", oneway: "yes" } }];
    expect(buildGraph(line(MAX_GRAPH_NODES + 2), "ride")).toBe("too-big");
    expect(buildGraph(line(MAX_GRAPH_NODES), "ride")).not.toBe("too-big");
    // Too many edges, with points to spare: a 190 x 190 grid (36,100 points, about 143,000 directed edges).
    const b = mapBuilder();
    grid(b, { n: 190, step: 20 });
    expect(buildGraph(b.elements, "run")).toBe("too-big");
    const small = mapBuilder();
    grid(small, { n: 150, step: 20 });
    expect(buildGraph(small.elements, "run")).not.toBe("too-big");
  });

  it("gives the same loops whatever order the provider sends the ways in", () => {
    const elements = overpassElements(hydePark);
    const start = roundStart({ lat: 51.5075, lng: -0.1675 });
    const random = seededRandom(42);
    const shuffled = [...elements].map((e) => [random(), e]).sort((x, y) => x[0] - y[0]).map(([, e]) => e);
    for (const activity of ["run", "walk"]) {
      expect(suggestLoops(shuffled, { activity, start, distanceM: 3000 })).toEqual(suggestLoops(elements, { activity, start, distanceM: 3000 }));
    }
    // A grid is full of equally short ways, so only a fixed order keeps the choice between them the same.
    const b = mapBuilder();
    grid(b, { n: 13, step: 250 });
    const nodes = b.elements.filter((e) => e.type === "node");
    const ways = b.elements.filter((e) => e.type === "way");
    const ask = { activity: "run", start: at(1500, 1500), distanceM: 5000 };
    const want = suggestLoops(b.elements, ask);
    for (const seed of [1, 2, 3, 4]) {
      const r = seededRandom(seed);
      const mixed = [...ways].map((w) => [r(), w]).sort((x, y) => x[0] - y[0]).map(([, w]) => w);
      expect(suggestLoops([...nodes, ...mixed], ask)).toEqual(want);
    }
  });
});
