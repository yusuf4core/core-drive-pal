// How a league badge is drawn: a bevelled metal hexagon on a 100 by 100 box, lit from the top left. Pure shapes, so
// the badge on screen and on a share card are the same drawing. LeagueBadge.tsx draws it.
import type { LeagueTier } from "@4core/core/game";
import { hexPath } from "@4core/core/hex";
import type { Scheme } from "@/ui/theme";
import { coreColours } from "../../ui/tokens";

const CORE = coreColours.dark;

export type Gradient = { id: string; x1: number; y1: number; x2: number; y2: number; stops: ReadonlyArray<readonly [number, string]> };
export type Shape = { d: string; fill?: string; /** A gradient's id. */ paint?: string; stroke?: string; width?: number; opacity?: number; transform?: string };
export type Art = { gradients: Gradient[]; shapes: Shape[] };

/** A metal or stone, darkest to lightest. */
type Ramp = readonly [string, string, string, string, string];
const RAMPS: Record<LeagueTier, Ramp> = {
  Bronze: ["#4a2410", "#86491f", "#b5713a", "#dfa16a", "#ffe1c4"],
  Silver: ["#4d555e", "#7f8993", "#aab3bc", "#d6dce2", "#ffffff"],
  Gold: ["#6b4703", "#a87412", "#d9a521", "#f5cf57", "#fff6cf"],
  Platinum: ["#1d3552", "#3f6a94", "#82b2dc", "#c9e6fb", "#f7fcff"],
  Diamond: ["#12306f", "#2360c4", "#3f9bf0", "#8fd6ff", "#effbff"],
  Core: ["#08050f", "#140b24", "#22123d", "#3a1d66", "#6a36b8"],
};

/** Each league's colour for tints and text: readable on the app's light and dark grounds. */
export const LEAGUE_COLOURS: Record<LeagueTier, Record<Scheme, { text: string; soft: string }>> = {
  Bronze: { light: { text: "#8a4b1c", soft: "#f7ebe0" }, dark: { text: "#e0a06a", soft: "#2b1f16" } },
  Silver: { light: { text: "#56616d", soft: "#eceff2" }, dark: { text: "#c3ccd6", soft: "#23272b" } },
  Gold: { light: { text: "#7d5a00", soft: "#fbf3da" }, dark: { text: "#f0c64a", soft: "#2a2412" } },
  Platinum: { light: { text: "#2d5f8c", soft: "#e6f2fc" }, dark: { text: "#a6d2f5", soft: "#152331" } },
  Diamond: { light: { text: "#1d58b5", soft: "#e2f0ff" }, dark: { text: "#7cc8ff", soft: "#122338" } },
  Core: { light: { text: "#5802ae", soft: "#f0e6fb" }, dark: { text: "#b98bff", soft: "#22163a" } },
};
/** Going down: a muted red, never an alarm. */
export const DOWN_COLOURS: Record<Scheme, { text: string; soft: string }> = { light: { text: "#9a3b3b", soft: "#f8eaea" }, dark: { text: "#e29a9a", soft: "#2b1a1a" } };

export const CONFETTI: Record<LeagueTier, readonly string[]> = {
  Bronze: ["#b5713a", "#dfa16a", "#ffe1c4", "#86491f"],
  Silver: ["#aab3bc", "#d6dce2", "#7f8993", "#ffffff"],
  Gold: ["#d9a521", "#f5cf57", "#fff0b0", "#a87412"],
  Platinum: ["#82b2dc", "#c9e6fb", "#3f6a94", "#eef8ff"],
  Diamond: ["#3f9bf0", "#8fd6ff", "#7b6bff", "#d9f4ff"],
  Core: [CORE.energy, CORE.performance, CORE.hydration, CORE.recovery],
};
export const BRAND_CONFETTI = ["#5802ae", CORE.performance, CORE.energy, CORE.hydration, CORE.recovery] as const;

const RAD = Math.PI / 180;
const C = 50;
const at = (r: number, deg: number) => [C + r * Math.cos(deg * RAD), C + r * Math.sin(deg * RAD)] as const;
const pt = (r: number, deg: number) => at(r, deg).map((n) => n.toFixed(2)).join(" ");
const CORNER = (i: number) => -90 + 60 * i;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function mix(a: string, b: string, t: number): string {
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, "0")).join("")}`;
}
/** The ramp's colour at a brightness from 0 to 1. */
export function shade(ramp: Ramp, t: number): string {
  const p = Math.max(0, Math.min(1, t)) * 4;
  const i = Math.min(3, Math.floor(p));
  return mix(ramp[i]!, ramp[i + 1]!, p - i);
}
/** How bright a side facing this way is: full from the top left. */
const lit = (deg: number) => 0.5 + 0.42 * Math.cos((deg + 125) * RAD);

/** The six sloping sides between two hexagons. */
function bevel(outer: number, inner: number, colour: (facing: number, i: number) => string): Shape[] {
  return Array.from({ length: 6 }, (_, i) => {
    const [a, b] = [CORNER(i), CORNER(i + 1)];
    const fill = colour(a + 30, i);
    // A hairline of the same colour closes the gap between neighbours.
    return { d: `M ${pt(outer, a)} L ${pt(outer, b)} L ${pt(inner, b)} L ${pt(inner, a)} Z`, fill, stroke: fill, width: 0.4 };
  });
}

function chevrons(n: number): string[] {
  const gap = 11;
  const top = C - ((n - 1) * gap) / 2 - 4;
  return Array.from({ length: n }, (_, i) => {
    const y = top + i * gap;
    return `M 35 ${y + 8} L 50 ${y} L 65 ${y + 8} L 65 ${y + 14} L 50 ${y + 6} L 35 ${y + 14} Z`;
  });
}

function star(outer: number, inner: number, points: number): string {
  return `${Array.from({ length: points * 2 }, (_, i) => `${i ? "L" : "M"} ${pt(i % 2 ? inner : outer, -90 + (180 / points) * i)}`).join(" ")} Z`;
}

/** Cut into the metal: dark, with the light catching its lower edge. Easy to make out on a small badge. */
const cut = (d: string, ramp: Ramp): Shape[] => [
  { d, fill: ramp[4], opacity: 0.9, transform: "translate(0.5 1)" },
  { d, paint: "cut" },
];

// Platinum is icier than Silver: a cool blue metal with a frosted, glassy band of light across its face.
const ICE_FACE: Gradient["stops"] = [[0, "#d6eeff"], [0.18, "#ffffff"], [0.3, "#bfe3ff"], [0.48, "#7fb0dc"], [0.6, "#d9f0ff"], [0.68, "#ffffff"], [0.82, "#8ab9e2"], [1, "#4f7ca8"]];

/** The hexagon itself: a dark edge, a bevelled rim and a brushed face. */
function plate(ramp: Ramp, face?: Gradient["stops"]): Art {
  return {
    gradients: [
      // Bands of light across the face are what make it look like metal.
      { id: "face", x1: 24, y1: 18, x2: 78, y2: 84, stops: face ?? [[0, ramp[3]], [0.24, ramp[4]], [0.46, ramp[2]], [0.62, ramp[3]], [0.8, ramp[2]], [1, ramp[1]]] },
      { id: "cut", x1: 35, y1: 32, x2: 64, y2: 68, stops: [[0, ramp[0]], [1, ramp[1]]] },
    ],
    shapes: [
      { d: hexPath(46, C), fill: ramp[0], stroke: ramp[0], width: 5 },
      ...bevel(46, 36.5, (facing) => shade(ramp, lit(facing))),
      // The rim's inner step, lit the other way round.
      ...bevel(36.5, 34.5, (facing) => shade(ramp, 1 - lit(facing))),
      { d: hexPath(34.5, C), paint: "face" },
    ],
  };
}

const EMBLEM: Record<"Bronze" | "Silver" | "Gold" | "Platinum", string[]> = { Bronze: chevrons(1), Silver: chevrons(2), Gold: chevrons(3), Platinum: [star(21, 9, 6)] };

/** A cut stone: facets round a bright table. */
function diamond(): Art {
  const ramp = RAMPS.Diamond;
  const facets = Array.from({ length: 12 }, (_, i): Shape => {
    const [a, b] = [CORNER(0) + 30 * i, CORNER(0) + 30 * (i + 1)];
    // A hexagon's side is nearer at its middle than at its corners.
    const r = (deg: number) => ((deg + 90) % 60 === 0 ? 36.5 : 36.5 * 0.8660254);
    const bright = Math.max(0.12, Math.min(1, lit(a + 15) + (i % 2 ? 0.16 : -0.12)));
    const fill = shade(ramp, bright);
    return { d: `M ${pt(r(a), a)} L ${pt(r(b), b)} L ${pt(19, b)} L ${pt(19, a)} Z`, fill, stroke: "#ffffff", width: 0.35 };
  });
  return {
    gradients: [{ id: "table", x1: 38, y1: 32, x2: 64, y2: 70, stops: [[0, "#ffffff"], [0.4, ramp[3]], [0.7, ramp[2]], [1, "#7b6bff"]] }],
    shapes: [
      { d: hexPath(46, C), fill: ramp[0], stroke: ramp[0], width: 5 },
      ...bevel(46, 36.5, (facing) => shade(["#5d6f92", "#93a5c4", "#c3d0e4", "#e6eef8", "#ffffff"], lit(facing))),
      ...facets,
      { d: `${Array.from({ length: 12 }, (_, i) => `${i ? "L" : "M"} ${pt(19, CORNER(0) + 30 * i)}`).join(" ")} Z`, paint: "table", stroke: "#ffffff", width: 0.6 },
      { d: star(9, 1.6, 4), fill: "#ffffff", transform: "translate(-9 -11)" },
      { d: star(4.5, 0.9, 4), fill: "#ffffff", opacity: 0.9, transform: "translate(11 10)" },
    ],
  };
}

/** The top league: black stone, with a rim in the colours of the 4 Cores. */
function core(four: string): Art {
  const ramp = RAMPS.Core;
  const rim = [CORE.energy, "#ff6fae", CORE.performance, CORE.hydration, CORE.recovery, "#ffd166"];
  return {
    gradients: [
      { id: "face", x1: 28, y1: 20, x2: 74, y2: 82, stops: [[0, "#2c1650"], [0.35, "#150a28"], [0.55, "#3a1d66"], [0.7, "#150a28"], [1, "#08050f"]] },
      { id: "mark", x1: 32, y1: 30, x2: 66, y2: 70, stops: [[0, "#ffffff"], [0.5, "#e3d2ff"], [1, "#b98bff"]] },
    ],
    shapes: [
      { d: hexPath(46, C), fill: ramp[0], stroke: ramp[0], width: 5 },
      ...bevel(46, 38, (facing, i) => mix(rim[i]!, lit(facing) > 0.5 ? "#ffffff" : "#1a0c30", Math.abs(lit(facing) - 0.5) * 0.7)),
      ...bevel(38, 34.5, (facing) => shade(ramp, 1 - lit(facing))),
      { d: hexPath(34.5, C), paint: "face" },
      // The 4Core mark, from its own 800-unit frame.
      { d: four, paint: "mark", transform: "translate(29 29) scale(0.0524) translate(-20 -20)" },
    ],
  };
}

export function leagueArt(tier: LeagueTier, four: string): Art {
  if (tier === "Diamond") return diamond();
  if (tier === "Core") return core(four);
  const art = plate(RAMPS[tier], tier === "Platinum" ? ICE_FACE : undefined);
  return { ...art, shapes: [...art.shapes, ...EMBLEM[tier].flatMap((d) => cut(d, RAMPS[tier]))] };
}

export type Medal = "level" | "streak" | "strength" | "fuel" | "explorer" | "social";
const MEDALS: Record<Medal, Ramp> = {
  level: ["#22004a", "#430086", "#6a1cc4", "#9b5cff", "#dcc6ff"],
  streak: ["#5a2a00", "#a34f00", "#dd7a00", CORE.energy, "#ffe6bf"],
  strength: ["#22004a", "#430086", "#6a1cc4", "#9b5cff", "#dcc6ff"],
  fuel: ["#00264d", "#004a8f", "#1a74d1", CORE.hydration, "#d3e9ff"],
  explorer: ["#0b3a17", "#146b2b", "#1f9c40", CORE.recovery, "#d4f7dc"],
  social: ["#4a0b2b", "#851650", "#bd2f78", "#ef6fae", "#ffd5e8"],
};
/** A plain hexagon in a colour of its own, for levels, streaks and badges. The number or icon goes on top. */
export const medalArt = (kind: Medal): Art => plate(MEDALS[kind]);
export const medalColour = (kind: Medal): string => MEDALS[kind][2];
/** What stands in for something not yet won. */
export const blankArt = (): Art => plate(["#26262a", "#3a3a40", "#4a4a52", "#5c5c66", "#74747f"]);
