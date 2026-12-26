// How the 4Core Plus mark is drawn: three options for the owner to choose from (26 December 2026), pictures in
// docs/screenshots/plus-brand/2026-12-26/. Until he picks, PLUS_MARK_PICK is null and the app draws no mark at all:
// choosing is the one line below. PlusMark.tsx draws a drawing from here; the brand sheet is drawn from it too.
//
// Only “Plus” and “+” are ours. The 4Core logo is used as it is: the wordmark is the brand's own artwork
// (assets/images/logo-black.png and logo-white.png, 800 by 222, the files the site and the share cards use), and the
// 4 on its own is FOUR_PATH, the outline in core, never redrawn. Both stay in their own black or white.
//
// Everything sits in the wordmark's box: 222 high, the 4 from top to bottom, CORE's capitals from 62 to its baseline
// at 181.5, slanted 10 degrees (the 4's upright leans 9.8). “Plus” and “+” take that cap height, baseline and slant.
// Pure shapes and numbers, no React.
import type { Scheme } from "@/ui/theme";
import { plusMarkColours } from "../../ui/tokens";

export type PlusMarkOption = "wordmark" | "lockup" | "badge";
export const PLUS_MARK_OPTIONS: readonly PlusMarkOption[] = ["wordmark", "lockup", "badge"];

/** The owner's pick. null until he chooses: then the app draws no mark anywhere. Choosing is this one line. */
export const PLUS_MARK_PICK: PlusMarkOption | null = null;

/** One line on each option, for the development preview of the options. Not member-facing. */
export const PLUS_MARK_NOTES: Record<PlusMarkOption, string> = {
  wordmark: "1, 4Core Plus wordmark: the 4Core logo, then PLUS in Saira Black, purple, on CORE’s baseline and slant.",
  lockup: "2, 4Core+ lockup: the 4Core logo, then a purple + at CORE’s cap height and slant.",
  badge: "3, the 4 with a + badge: the 4 mark, then a purple badge leaning like the 4, with a white +.",
};

/** The wordmark's own box (the PNG's pixels), and where its capitals sit in it. */
export const LOGO = { width: 800, height: 222, capTop: 62, baseline: 181.5 } as const;
/** The slant of CORE and the 4's upright, in degrees. */
export const SLANT = 10;
const LEAN = Math.tan((SLANT * Math.PI) / 180);

/** Below this height in points, the two wide options draw their compact form: the 4 alone in place of the wordmark. */
export const COMPACT_BELOW = 24;

/**
 * “PLUS” in Saira Black (the brand's display family), outlined so it is exact everywhere with no font to load: 1000
 * units an em, baseline at 0, the P's left edge at 0, tracked +50. Capitals are 688 high; the S overshoots to 696.
 */
export const PLUS_WORD = {
  d: "M234 0L0 0L0-688L353-688Q422-688 463.5-673.5Q505-659 527-629Q549-599 556.5-554Q564-509 564-448Q564-393 557.5-349Q551-305 530-273.5Q509-242 466.5-225.5Q424-209 353-209L234-209L234 0M234-525L234-372L265-372Q287-372 299.5-374Q312-376 318.5-383.5Q325-391 327-406Q329-421 329-448Q329-475 327-491Q325-507 318.5-514Q312-521 299.5-523Q287-525 265-525M1150 0L686 0L686-688L920-688L920-176L1150-176M1555 8Q1470 8 1416-2.5Q1362-13 1332-36Q1302-59 1288.5-96.5Q1275-134 1272-188.5Q1269-243 1269-316L1269-688L1503-688L1503-278Q1503-237 1504-213.5Q1505-190 1509.5-179Q1514-168 1525-165Q1536-162 1555-162Q1575-162 1585.5-165Q1596-168 1601-179Q1606-190 1607-213.5Q1608-237 1608-278L1608-688L1842-688L1842-316Q1842-243 1839-188.5Q1836-134 1822.5-96.5Q1809-59 1778.5-36Q1748-13 1694-2.5Q1640 8 1555 8M2263 8Q2220 8 2171 5.5Q2122 3 2076-1Q2030-5 1996-10L1996-169Q2033-166 2068.5-163.5Q2104-161 2135.5-160Q2167-159 2189-159Q2229-159 2249-160.5Q2269-162 2276-167Q2281-171 2283-176Q2285-181 2285.5-188Q2286-195 2286-204Q2286-219 2283-227Q2280-235 2271-239.5Q2262-244 2244-247Q2226-250 2196-254L2079-269Q2048-273 2028-289.5Q2008-306 1996.5-333.5Q1985-361 1980.5-399.5Q1976-438 1976-485Q1976-553 1997-594.5Q2018-636 2055.5-658Q2093-680 2142-688Q2191-696 2248-696Q2290-696 2334.5-693Q2379-690 2418.5-685.5Q2458-681 2484-675L2484-518Q2459-521 2424.5-523.5Q2390-526 2354-527.5Q2318-529 2286-529Q2262-529 2247-528Q2232-527 2224-522Q2216-517 2212.5-509.5Q2209-502 2209-491Q2209-474 2212-465Q2215-456 2227-452.5Q2239-449 2265-445L2370-432Q2396-429 2419-422Q2442-415 2462-400.5Q2482-386 2497-357Q2504-345 2508.5-326Q2513-307 2516-281.5Q2519-256 2519-223Q2519-160 2506.5-118Q2494-76 2470.5-51Q2447-26 2415-13Q2383 0 2344.5 4Q2306 8 2263 8",
  right: 2519,
  cap: 688,
  overshoot: 696,
} as const;

export type MarkPart =
  /** The 4Core wordmark artwork, in its own ink. */
  | { kind: "logo"; x: number; y: number; width: number; height: number; ink: "black" | "white" }
  /** The 4 (FOUR_PATH, in its 800 box from (20, 20)), placed by a transform. */
  | { kind: "four"; transform: string; fill: string }
  /** Any other shape: the word, the plus, the badge. */
  | { kind: "path"; d: string; fill: string; transform?: string };

export type MarkDrawing = { option: PlusMarkOption; compact: boolean; width: number; height: number; parts: MarkPart[] };

/** The 4 outline's bounds in its own box (measured from FOUR_PATH; a test checks them). */
export const FOUR_BOUNDS = { x0: 24, x1: 816, y0: 24, y1: 818 } as const;
/** The 4 drawn on its own at the wordmark's height: scale and width. */
const FOUR_SCALE = LOGO.height / (FOUR_BOUNDS.y1 - FOUR_BOUNDS.y0);
const FOUR_WIDTH = (FOUR_BOUNDS.x1 - FOUR_BOUNDS.x0) * FOUR_SCALE;
const fourAt = (x: number, fill: string): MarkPart => ({
  kind: "four",
  transform: `translate(${r(x)} 0) scale(${r(FOUR_SCALE, 5)}) translate(${-FOUR_BOUNDS.x0} ${-FOUR_BOUNDS.y0})`,
  fill,
});

function r(v: number, places = 2): number {
  return Number(v.toFixed(places));
}

/** A plus leaning like the logo: centre, overall size and stroke, square ends, sheared about its own middle. */
export function plusPath(cx: number, cy: number, size: number, stroke: number): string {
  const h = size / 2;
  const s = stroke / 2;
  const corners = [[-s, -h], [s, -h], [s, -s], [h, -s], [h, s], [s, s], [s, h], [-s, h], [-s, s], [-h, s], [-h, -s], [-s, -s]] as const;
  return `M${corners.map(([x, y]) => `${r(cx + x - LEAN * y)} ${r(cy + y)}`).join("L")}Z`;
}

/** A square with round corners, leaning like the logo: the badge under the plus. */
export function badgePath(cx: number, cy: number, size: number, radius: number): string {
  const h = size / 2;
  const k = radius * 0.4477; // a quarter circle's control distance (1 - 0.5523)
  const p = (x: number, y: number) => `${r(cx + x - LEAN * y)} ${r(cy + y)}`;
  return [
    `M${p(-h + radius, -h)}`,
    `L${p(h - radius, -h)}`,
    `C${p(h - k, -h)} ${p(h, -h + k)} ${p(h, -h + radius)}`,
    `L${p(h, h - radius)}`,
    `C${p(h, h - k)} ${p(h - k, h)} ${p(h - radius, h)}`,
    `L${p(-h + radius, h)}`,
    `C${p(-h + k, h)} ${p(-h, h - k)} ${p(-h, h - radius)}`,
    `L${p(-h, -h + radius)}`,
    `C${p(-h, -h + k)} ${p(-h + k, -h)} ${p(-h + radius, -h)}`,
    "Z",
  ].join("");
}

/** “PLUS” set at CORE's cap height on its baseline from x, leaning like the logo. */
function plusWord(x: number, fill: string): { part: MarkPart; right: number } {
  const k = (LOGO.baseline - LOGO.capTop) / PLUS_WORD.cap;
  return {
    part: { kind: "path", d: PLUS_WORD.d, fill, transform: `translate(${r(x)} ${LOGO.baseline}) skewX(${-SLANT}) scale(${r(k, 5)})` },
    right: x + PLUS_WORD.right * k + LEAN * PLUS_WORD.overshoot * k,
  };
}

/**
 * The lockup's plus, its top on CORE's cap line. Beside the wordmark it is raised: arms 90 long and 30 thick (CORE's
 * stems are 34), so it clears the logo's registered mark. Beside the 4 alone there is none, so it takes CORE's full cap height.
 */
const RAISED = { size: 90, stroke: 30 } as const;
const FULL = { size: LOGO.baseline - LOGO.capTop, stroke: 36 } as const;
function lockupPlus(left: number, fill: string, p: { size: number; stroke: number }): { part: MarkPart; right: number } {
  const cx = left + p.size / 2 + (LEAN * p.size) / 2;
  const cy = LOGO.capTop + p.size / 2;
  return { part: { kind: "path", d: plusPath(cx, cy, p.size, p.stroke), fill }, right: cx + p.size / 2 + (LEAN * p.size) / 2 };
}

/**
 * The badge: 136 square (three fifths of the 4's height, so its + still reads at 14 pt), standing on the 4's
 * baseline just clear of it, leaning like the 4. A square, not the hexagon: a purple hexagon with a white + is + Log.
 */
const BADGE = { size: 136, radius: 26, plus: 80, stroke: 24, clear: 12 } as const;

/**
 * The drawing for an option. `compact` swaps the wordmark for the 4 alone (the wide options at badge size); the badge
 * option is the same at every size.
 */
export function plusMark(option: PlusMarkOption, scheme: Scheme, compact = false): MarkDrawing {
  const ink = plusMarkColours[scheme === "dark" ? "dark" : "light"];
  const H = LOGO.height;
  const logo: MarkPart = { kind: "logo", x: 0, y: 0, width: LOGO.width, height: H, ink: ink.logo };
  if (option === "wordmark") {
    // Full: one word space after the logo's own edge (its registered mark ends there). Compact: PLUS where CORE would start.
    const w = plusWord(compact ? FOUR_WIDTH + 6 : LOGO.width + 36, ink.plus);
    return { option, compact, width: Math.ceil(w.right), height: H, parts: [compact ? fourAt(0, ink.ink) : logo, w.part] };
  }
  if (option === "lockup") {
    // Full: the + raised to CORE's cap line, clear of the registered mark. Compact: the same + by the 4's tip.
    const p = compact ? lockupPlus(FOUR_WIDTH + 4, ink.plus, FULL) : lockupPlus(LOGO.width + 10, ink.plus, RAISED);
    return { option, compact, width: Math.ceil(p.right), height: H, parts: [compact ? fourAt(0, ink.ink) : logo, p.part] };
  }
  const cx = FOUR_WIDTH + BADGE.clear + BADGE.size / 2 + (LEAN * BADGE.size) / 2;
  const cy = H - BADGE.size / 2;
  return {
    option,
    compact: true,
    width: Math.ceil(cx + BADGE.size / 2 + (LEAN * BADGE.size) / 2),
    height: H,
    parts: [
      fourAt(0, ink.ink),
      { kind: "path", d: badgePath(cx, cy, BADGE.size, BADGE.radius), fill: ink.badge },
      { kind: "path", d: plusPath(cx, cy, BADGE.plus, BADGE.stroke), fill: ink.onBadge },
    ],
  };
}

/** Whether a mark drawn `height` points high uses its compact form. */
export const compactAt = (height: number) => height < COMPACT_BELOW;
