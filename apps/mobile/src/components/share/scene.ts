// Lays a share card out as plain shapes on a 1080 wide canvas. Pure, so tests can check every card at both sizes
// without a screen. ShareCardView draws a scene; the picture on screen and the saved image are the same scene.
import { t as tx } from "@/lib/i18n";
import { routeOutline } from "@4core/core/gps-run";
import { hexDashOffset, hexPath, hexPerimeter } from "@4core/core/hex";
import type { MuscleRegion } from "@4core/core/muscle-regions";
import { SHARE_SIGN_OFF, SHARE_SIZES, STICKER_SIZE, streakText, type ShareCardId, type LeagueShare, type OneOnOneShare, type TogetherShare, type ShareCards, type ShareSize, type ShareStatId, type ShareStyle, summaryStats } from "@4core/core/share-cards";
import type { LeagueTier } from "@4core/core/game";
import type { StoryShare } from "@4core/core/recap";
import { coreColours, shareColours } from "../../ui/tokens";
import { LEAGUE_COLOURS } from "../league/art";
import { comparisonArt } from "./art";
import { FONT_WIDTHS } from "./font-widths";
import { STREAK_FLAME_PATH } from "@4core/core/streak-flame";

export type Font = keyof typeof FONT_WIDTHS;

export type Paint = { fill?: string; stroke?: string; strokeWidth?: number; opacity?: number; round?: boolean; dash?: number; dashOffset?: number };
export type Node =
  | ({ kind: "rect"; x: number; y: number; w: number; h: number; r?: number } & Paint)
  | ({ kind: "ellipse"; cx: number; cy: number; rx: number; ry: number } & Paint)
  | ({ kind: "path"; d: string } & Paint)
  | { kind: "text"; x: number; y: number; text: string; font: Font; size: number; fill: string; anchor?: "start" | "middle" | "end" }
  | { kind: "fade"; x: number; y: number; w: number; h: number; colour: string; from: number; to: number }
  | { kind: "logo"; x: number; y: number; w: number; h: number; ink: "white" | "black" }
  | { kind: "photo"; w: number; h: number }
  | { kind: "body"; side: "front" | "back"; x: number; y: number; h: number; shades: Array<{ region: MuscleRegion; color: string }>; empty: string; line: string }
  | { kind: "badge"; tier: LeagueTier; x: number; y: number; size: number }
  | { kind: "group"; x: number; y: number; scale: number; nodes: Node[] };

export type Scene = { width: number; height: number; nodes: Node[] };

type Theme = { art: string; bg: string; glow: string; text: string; muted: string; accent: string; panel: string; soft: string; empty: string; line: string; ink: "white" | "black"; core: Record<"energy" | "performance" | "hydration" | "recovery", string>; flame: string };
const THEMES: Record<ShareStyle, Theme> = {
  dark: { ...shareColours.dark, ink: "white", core: coreColours.dark, flame: shareColours.flame },
  light: { ...shareColours.light, ink: "black", core: coreColours.light, flame: shareColours.flame },
};

/** Space left clear at the sides, and at the top and bottom where Instagram puts its own buttons. */
export const MARGIN = 84;
export const SAFE: Record<ShareSize, { top: number; bottom: number }> = { story: { top: 220, bottom: 300 }, post: { top: 84, bottom: 84 } };
const W = 1080;
const INNER = W - MARGIN * 2;
// The logo artwork (assets/images/logo-*.png) is 800 x 222. Its letters run from row 62 to row 181, so the
// letters are 0.536 of its height tall and sit on a line 0.815 of the way down.
const LOGO_RATIO = 800 / 222;
const LOGO_CAP = (181 - 62) / 222;
const LOGO_BASE = 181 / 222;
/** The top row: first name on the left, the date on the right. */
const TOP_H = 48;

// ---------------------------------------------------------------- Text

export function textWidth(text: string, font: Font, size: number): number {
  let n = 0;
  for (const ch of text) n += FONT_WIDTHS[font][ch.codePointAt(0)!] ?? 1000;
  return (n / 1000) * size;
}

/** Cuts a line to fit, ending in an ellipsis. */
export function clip(text: string, font: Font, size: number, max: number): string {
  if (textWidth(text, font, size) <= max) return text;
  let t = [...text];
  while (t.length > 1 && textWidth(`${t.join("").trimEnd()}…`, font, size) > max) t = t.slice(0, -1);
  return `${t.join("").trimEnd()}…`;
}

function wrap(text: string, font: Font, size: number, max: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && textWidth(next, font, size) > max) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** The largest size, down to `min`, at which the text wraps into `maxLines`. Past that the last line is cut. */
export function fit(text: string, font: Font, opts: { max: number; size: number; min: number; maxLines: number }): { size: number; lines: string[] } {
  for (let size = opts.size; size >= opts.min; size -= 2) {
    const lines = wrap(text, font, size, opts.max);
    if (lines.length <= opts.maxLines && lines.every((l) => textWidth(l, font, size) <= opts.max)) return { size, lines };
  }
  const all = wrap(text, font, opts.min, opts.max);
  const lines = all.length > opts.maxLines ? [...all.slice(0, opts.maxLines - 1), all.slice(opts.maxLines - 1).join(" ")] : all;
  return { size: opts.min, lines: lines.map((l) => clip(l, font, opts.min, opts.max)) };
}

// ---------------------------------------------------------------- Blocks

/** A piece of a card with a height, drawn from its top edge. */
type Block = { h: number; draw: (y: number) => Node[] };

const CAP = 0.74;

function textBlock(text: string, o: { font: Font; size: number; min?: number; lines?: number; fill: string; leading?: number; max?: number; x?: number; anchor?: "start" | "middle" }): Block {
  const f = fit(text, o.font, { max: o.max ?? INNER, size: o.size, min: o.min ?? o.size, maxLines: o.lines ?? 1 });
  const lead = f.size * (o.leading ?? 1.12);
  return {
    h: f.size * CAP + lead * (f.lines.length - 1) + f.size * 0.22,
    draw: (y) => f.lines.map((line, i): Node => ({ kind: "text", x: o.x ?? MARGIN, y: Math.round(y + f.size * CAP + lead * i), text: line, font: o.font, size: f.size, fill: o.fill, ...(o.anchor ? { anchor: o.anchor } : {}) })),
  };
}

const gap = (h: number): Block => ({ h, draw: () => [] });
const heightOf = (blocks: readonly Block[]) => blocks.reduce((n, b) => n + b.h, 0);

function stack(blocks: readonly Block[], top: number): Node[] {
  const out: Node[] = [];
  let y = top;
  for (const b of blocks) {
    out.push(...b.draw(y));
    y += b.h;
  }
  return out;
}

/** The text of a card in the colour of its style. */
function header(eyebrow: string, title: string, t: Theme, opts: { size?: number; lines?: number } = {}): Block[] {
  return [textBlock(eyebrow, { font: "Geist_600SemiBold", size: 38, fill: t.accent }), gap(22), textBlock(title, { font: "Saira_700Bold", size: opts.size ?? 100, min: 56, lines: opts.lines ?? 2, fill: t.text, leading: 1.06 })];
}

// The streak flame: one drawing for the app, the home-screen widgets and the cards (STREAK_FLAME_PATH in core).
const FLAME = STREAK_FLAME_PATH;
const TROPHY = "M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z";

function statGrid(stats: ReadonlyArray<{ label: string; value: string }>, t: Theme, cellH: number): Block {
  const g = 24;
  const cols = stats.length === 1 ? 1 : 2;
  const rows = Math.ceil(stats.length / cols);
  return {
    h: rows * cellH + (rows - 1) * g,
    draw: (y) =>
      stats.flatMap((s, i): Node[] => {
        const last = i === stats.length - 1 && stats.length % 2 === 1;
        const w = cols === 1 || last ? INNER : (INNER - g) / 2;
        const x = MARGIN + (i % cols) * ((INNER - g) / 2 + g);
        const cy = y + Math.floor(i / cols) * (cellH + g);
        const v = fit(s.value, "Saira_700Bold", { max: w - 80, size: cellH > 200 ? 84 : 72, min: 44, maxLines: 1 });
        return [
          { kind: "rect", x, y: cy, w, h: cellH, r: 44, fill: t.panel },
          { kind: "text", x: x + 40, y: cy + 68, text: s.label, font: "Geist_500Medium", size: 34, fill: t.muted },
          { kind: "text", x: x + 40, y: cy + cellH - 46, text: v.lines[0] ?? "", font: "Saira_700Bold", size: v.size, fill: t.text },
        ];
      }),
  };
}

function prBlock(prs: readonly string[], t: Theme, max: number): Block[] {
  if (!prs.length) return [];
  const shown = prs.slice(0, prs.length > max ? max - 1 : max);
  const lines = shown.length < prs.length ? [...shown, tx("screens:share.scene.andMore", { value: prs.length - shown.length })] : [...shown];
  const h = 108 + lines.length * 58 + 12;
  return [
    gap(24),
    {
      h,
      draw: (y) => [
        { kind: "rect", x: MARGIN, y, w: INNER, h, r: 44, fill: t.panel },
        { kind: "group", x: MARGIN + 40, y: y + 34, scale: 1.9, nodes: [{ kind: "path", d: TROPHY, stroke: t.accent, strokeWidth: 2.2, round: true }] },
        { kind: "text", x: MARGIN + 104, y: y + 70, text: tx("screens:share.scene.newPersonalBest", { count: prs.length }), font: "Geist_600SemiBold", size: 36, fill: t.accent },
        ...lines.map((l, i): Node => ({ kind: "text", x: MARGIN + 40, y: y + 138 + i * 58, text: clip(l, "Geist_600SemiBold", 40, INNER - 80), font: "Geist_600SemiBold", size: 40, fill: t.text })),
      ],
    },
  ];
}

// ---------------------------------------------------------------- Cards

function summary(c: ShareCards, t: Theme, room: number, size: ShareSize): Block[] {
  // Personal bests have their own box, and the streak its own card.
  const stats = summaryStats(c.stats);
  if (c.route) return routeSummary(c, c.route, stats, t, room, size);
  const base = size === "story" ? 206 : 188;
  const rows = Math.ceil(stats.length / 2);
  const build = (cell: number) => [...header(c.done, c.title, t, { size: size === "story" ? 112 : 96 }), gap(size === "story" ? 56 : 40), statGrid(stats, t, cell)];
  // The boxes grow into any room left, so a short card fills the frame.
  const grown = (rest: Block[]) => build(Math.min(base + 90, base + Math.max(0, room - heightOf([...build(base), ...rest])) / Math.max(1, rows)));
  for (const n of [3, 2, 1]) {
    const pr = prBlock(c.prs, t, n);
    if (heightOf([...build(base), ...pr]) <= room) return [...grown(pr), ...pr];
  }
  return grown([]);
}

/** A GPS session's summary: the route's outline (its ends hidden in core) grows into the room the stats leave. */
function routeSummary(c: ShareCards, route: Array<[number, number]>, stats: ReadonlyArray<{ label: string; value: string }>, t: Theme, room: number, size: ShareSize): Block[] {
  const head = [...header(c.done, c.title, t, { size: size === "story" ? 112 : 96 }), gap(size === "story" ? 48 : 36)];
  const row = [gap(size === "story" ? 48 : 36), statRow(stats.slice(0, 3), t, 64)];
  const least = 260;
  const most = size === "story" ? 620 : 420;
  for (const n of [3, 2, 1, 0]) {
    const pr = n ? [gap(size === "story" ? 40 : 28), ...prBlock(c.prs, t, n)] : [];
    const left = room - heightOf([...head, ...row, ...pr]);
    if (left >= least || n === 0) return [...head, routePanel(route, t, Math.max(least, Math.min(most, left))), ...row, ...pr];
  }
  return [];
}


function exercises(c: ShareCards, t: Theme, room: number): Block[] {
  const head = [...header("Exercises", c.title, t, { size: 76 }), gap(36)];
  // Few exercises: taller rows and larger text, so the card fills the frame.
  const k = Math.min(1.5, Math.max(1, (room - heightOf(head)) / Math.max(1, c.exercises.length) / 116));
  const rowH = 116 * k;
  const big = Math.round(42 * Math.min(k, 1.25));
  const small = Math.round(32 * Math.min(k, 1.25));
  const fits = Math.max(1, Math.floor((room - heightOf(head)) / rowH));
  const shown = c.exercises.length > fits ? c.exercises.slice(0, Math.floor((room - heightOf(head) - 70) / rowH)) : c.exercises;
  const rows = shown.map((e, i): Block => {
    const best = clip(e.best, "Geist_600SemiBold", big, INNER * 0.5);
    const nameMax = INNER - textWidth(best, "Geist_600SemiBold", big) - 36;
    return {
      h: rowH,
      draw: (y) => [
        ...(i ? [{ kind: "rect", x: MARGIN, y, w: INNER, h: 2, fill: t.line, opacity: 0.6 } as Node] : []),
        { kind: "text", x: MARGIN, y: y + 56 * k, text: clip(e.name, "Geist_600SemiBold", big, nameMax), font: "Geist_600SemiBold", size: big, fill: t.text },
        { kind: "text", x: MARGIN, y: y + 98 * k, text: e.sets, font: "Geist_500Medium", size: small, fill: t.muted },
        { kind: "text", x: W - MARGIN, y: y + 56 * k, text: best, font: "Geist_600SemiBold", size: big, fill: t.accent, anchor: "end" },
        { kind: "text", x: W - MARGIN, y: y + 98 * k, text: tx("screens:share.scene.bestSet"), font: "Geist_500Medium", size: small, fill: t.muted, anchor: "end" },
      ],
    };
  });
  const more = c.exercises.length - shown.length;
  return [...head, ...rows, ...(more > 0 ? [gap(20), textBlock(tx("screens:share.scene.andMore2", { more }), { font: "Geist_500Medium", size: 36, fill: t.muted })] : [])];
}

function muscles(c: ShareCards, t: Theme, room: number): Block[] {
  const head = [...header(tx("screens:share.scene.musclesTrained"), c.muscles.line, t, { size: 76 }), gap(40)];
  const legend: Block = {
    h: 44,
    draw: (y) => {
      const items = [...(c.muscles.primary.length ? [{ label: tx("screens:share.scene.main"), fill: t.accent }] : []), ...(c.muscles.secondary.length ? [{ label: tx("screens:share.scene.helping"), fill: t.soft }] : [])];
      const widths = items.map((i) => 46 + textWidth(i.label, "Geist_500Medium", 34));
      let x = (W - widths.reduce((a, b) => a + b, 0) - (items.length - 1) * 56) / 2;
      return items.flatMap((it, i): Node[] => {
        const at = x;
        x += widths[i]! + 56;
        return [{ kind: "rect", x: at, y: y + 4, w: 30, h: 30, r: 9, fill: it.fill }, { kind: "text", x: at + 46, y: y + 32, text: it.label, font: "Geist_500Medium", size: 34, fill: t.muted }];
      });
    },
  };
  const h = Math.min(900, room - heightOf(head) - legend.h - 30);
  const shades = [...c.muscles.secondary.map((region) => ({ region, color: t.soft })), ...c.muscles.primary.map((region) => ({ region, color: t.accent }))];
  const w = h / 2;
  const between = Math.min(60, (INNER - w * 2) / 2);
  const left = (W - w * 2 - between) / 2;
  const bodies: Block = { h, draw: (y) => [{ kind: "body", side: "front", x: left, y, h, shades, empty: t.empty, line: t.line }, { kind: "body", side: "back", x: left + w + between, y, h, shades, empty: t.empty, line: t.line }] };
  return [...head, bodies, gap(30), legend];
}

/** A GPS session: the route's shape (its ends already hidden in core) over distance, time and pace. */
function routeCard(c: ShareCards, route: Array<[number, number]>, t: Theme, room: number, size: ShareSize): Block[] {
  const head = header(c.done, c.title, t, { size: size === "story" ? 96 : 80, lines: 1 });
  const stats = statRow(c.stats.filter((s) => s.id === "distance" || s.id === "duration" || s.id === "pace").slice(0, 3), t, 64);
  const panelH = Math.max(240, Math.min(size === "story" ? 860 : 560, room - heightOf(head) - stats.h - 90));
  return [...head, gap(44), routePanel(route, t, panelH), gap(46), stats];
}

/** The route's outline on a panel. */
function routePanel(route: Array<[number, number]>, t: Theme, panelH: number): Block {
  const pad = 70;
  const pts = routeOutline(route, { w: INNER - pad * 2, h: panelH - pad * 2 });
  return {
    h: panelH,
    draw: (y) => [
      { kind: "rect", x: MARGIN, y, w: INNER, h: panelH, r: 60, fill: t.panel },
      { kind: "path", d: pts.map(([x, py], i) => `${i ? "L" : "M"}${Math.round(MARGIN + pad + x)} ${Math.round(y + pad + py)}`).join(" "), stroke: t.accent, strokeWidth: 14, round: true },
    ],
  };
}


function perspective(c: ShareCards, t: Theme, room: number, size: ShareSize): Block[] {
  const eyebrow = textBlock("Perspective", { font: "Geist_600SemiBold", size: 38, fill: t.accent });
  const line = textBlock(c.comparison.text, { font: "Saira_700Bold", size: 80, min: 52, lines: 4, fill: t.text, leading: 1.12 });
  // A long line takes its room from the panel. Artwork is drawn on a 320 x 150 canvas.
  const panelH = Math.min(size === "story" ? 640 : 460, room - eyebrow.h - line.h - 82);
  const scale = 2.5;
  const panel: Block = {
    h: panelH,
    draw: (y) => [
      { kind: "rect", x: MARGIN, y, w: INNER, h: panelH, r: 60, fill: t.panel },
      { kind: "group", x: (W - 320 * scale) / 2, y: y + (panelH - 150 * scale) / 2, scale, nodes: comparisonArt(c.comparison.object, { main: t.accent, shade: t.soft, cut: t.panel, dark: t.art }) },
    ],
  };
  return [eyebrow, gap(30), panel, gap(52), line];
}

const CORE_NAMES = [["energy", "Energy"], ["performance", "Performance"], ["hydration", "Hydration"], ["recovery", "Recovery"]] as const;

function cores(c: ShareCards, rings4: NonNullable<ShareCards["cores"]>, t: Theme, room: number, size: ShareSize): Block[] {
  const head = [...header(rings4.heading, rings4.line, t, { size: 84, lines: 1 }), gap(40)];
  const list: Block = {
    h: 2 * 92,
    draw: (y) =>
      CORE_NAMES.flatMap(([key, name], i): Node[] => {
        const x = MARGIN + (i % 2) * (INNER / 2 + 20);
        const cy = y + Math.floor(i / 2) * 92;
        const pct = `${Math.round(Math.max(0, Math.min(100, rings4.values[key])))}%`;
        return [
          { kind: "ellipse", cx: x + 16, cy: cy + 36, rx: 16, ry: 16, fill: t.core[key] },
          { kind: "text", x: x + 52, y: cy + 50, text: name, font: "Geist_500Medium", size: 40, fill: t.text },
          { kind: "text", x: x + INNER / 2 - 20, y: cy + 50, text: pct, font: "Geist_600SemiBold", size: 40, fill: t.text, anchor: "end" },
        ];
      }),
  };
  const streak: Block[] = c.coresStreakDays > 0 ? [gap(36), {
    h: 130,
    draw: (y) => {
      // The number first, then the flame.
      const label = streakText(c.coresStreakDays);
      const w = textWidth(label, "Saira_700Bold", 64) + 84;
      const x = (W - w) / 2;
      return [
        { kind: "rect", x: MARGIN, y, w: INNER, h: 130, r: 44, fill: t.panel },
        { kind: "text", x, y: y + 88, text: label, font: "Saira_700Bold", size: 64, fill: t.text },
        { kind: "group", x: x + w - 66, y: y + 30, scale: 2.8, nodes: [{ kind: "path", d: FLAME, fill: t.flame }] },
      ];
    },
  }] : [];
  const ringH = Math.min(size === "story" ? 660 : 480, room - heightOf([...head, list, ...streak]) - 40);
  const rings: Block = {
    h: ringH,
    draw: (y) => {
      const stroke = ringH * 0.056;
      const step = (stroke + ringH * 0.018) / 0.8660254;
      return CORE_NAMES.flatMap(([key], i): Node[] => {
        const r = ringH / 2 - stroke / 2 - i * step;
        const d = hexPath(r, W / 2, y + ringH / 2);
        const value = rings4.values[key];
        return [
          { kind: "path", d, stroke: t.core[key], strokeWidth: stroke, opacity: 0.2, round: true },
          ...(value > 0 ? [{ kind: "path", d, stroke: t.core[key], strokeWidth: stroke, round: true, dash: hexPerimeter(r), dashOffset: hexDashOffset(r, value) } as Node] : []),
        ];
      });
    },
  };
  return [...head, rings, gap(40), list, ...streak];
}

/** The picked stats side by side, or two by two when they are four. */
function statRow(stats: ReadonlyArray<{ label: string; value: string }>, t: Theme, size = 72): Block {
  const cols = stats.length === 4 ? 2 : Math.max(1, stats.length);
  const colW = INNER / cols;
  const rows = Math.ceil(stats.length / cols);
  const rowH = size * 0.74 + 78;
  // One size for all, so they read as a set.
  const shared = Math.min(...stats.map((s) => fit(s.value, "Saira_700Bold", { max: colW - 44, size, min: 36, maxLines: 1 }).size));
  return {
    h: rows * rowH,
    draw: (y) =>
      stats.flatMap((s, i): Node[] => {
        const x = MARGIN + (i % cols) * colW;
        const top = y + Math.floor(i / cols) * rowH;
        return [
          { kind: "text", x, y: top + 34, text: s.label, font: "Geist_500Medium", size: 34, fill: t.muted },
          { kind: "text", x, y: top + 34 + shared * 0.74 + 24, text: clip(s.value, "Saira_700Bold", shared, colW - 44), font: "Saira_700Bold", size: shared, fill: t.text },
        ];
      }),
  };
}

const logo = (t: Theme, x: number, y: number, h: number): Node => ({ kind: "logo", x, y, w: h * LOGO_RATIO, h, ink: t.ink });

function topRow(name: string | null, date: string | null, t: Theme, y: number): Node[] {
  const base = y + 40;
  const out: Node[] = [];
  const dateW = date ? textWidth(date, "Geist_500Medium", 40) + 40 : 0;
  if (name) out.push({ kind: "text", x: MARGIN, y: base, text: clip(name, "Geist_600SemiBold", 40, INNER - dateW), font: "Geist_600SemiBold", size: 40, fill: t.text });
  if (date) out.push({ kind: "text", x: W - MARGIN, y: base, text: date, font: "Geist_500Medium", size: 40, fill: t.muted, anchor: "end" });
  return out;
}

/**
 * The sign-off at the foot of every card: “Train with”, then the logo, with the tagline under them. The logo's
 * letters are as tall as the words' capitals and stand on the same line, so it reads as one line, and at this size
 * it stays clear on a Story.
 */
const SIGN_OFF: Record<ShareSize, { size: number; clear: number }> = { story: { size: 68, clear: 48 }, post: { size: 54, clear: 36 } };
const signOffLogoH = (text: number) => Math.round((text * CAP) / LOGO_CAP);
/** From the line the words stand on to the logo's top. */
const signOffRise = (text: number) => Math.ceil(signOffLogoH(text) * LOGO_BASE);

/** “Train with” and the logo, standing on one line at y. */
function signOffLine(t: Theme, text: number, y: number): Node[] {
  const h = signOffLogoH(text);
  return [
    { kind: "text", x: MARGIN, y, text: SHARE_SIGN_OFF.lead, font: "Saira_700Bold", size: text, fill: t.text },
    logo(t, MARGIN + textWidth(SHARE_SIGN_OFF.lead, "Saira_700Bold", text) + text * 0.3, y - h * LOGO_BASE, h),
  ];
}

/** Nothing on a card goes below this, so the sign-off always has its own space. */
export function contentBottom(size: ShareSize): number {
  const { size: text, clear } = SIGN_OFF[size];
  return SHARE_SIZES[size].height - SAFE[size].bottom - 56 - signOffRise(text) - clear;
}

function signOff(t: Theme, size: ShareSize): Node[] {
  const bottom = SHARE_SIZES[size].height - SAFE[size].bottom;
  return [
    ...signOffLine(t, SIGN_OFF[size].size, bottom - 56),
    { kind: "text", x: MARGIN, y: bottom, text: SHARE_SIGN_OFF.tagline, font: "Geist_500Medium", size: 34, fill: t.muted },
  ];
}

export type SceneOptions = {
  style: ShareStyle;
  size: ShareSize;
  picked?: readonly ShareStatId[];
  hasPhoto?: boolean;
  /** For a public link's picture: never a route, so a GPS session's Summary is drawn as stats only. */
  forLink?: boolean;
};

/** Lays one card out. The photo card needs a photo: without one it has the stats on a plain ground. */
export function shareScene(id: ShareCardId, cards: ShareCards, o: SceneOptions): Scene {
  const t = THEMES[o.style];
  // A public link's picture never carries a route, not even with its ends trimmed.
  const c = o.forLink ? { ...cards, route: null } : cards;
  const picked = (o.picked ?? []).flatMap((p) => c.stats.find((s) => s.id === p) ?? []);

  if (id === "sticker") {
    // White or black ink on nothing, for placing over a Story.
    const ink: Theme = { ...t, muted: t.text };
    const blocks = [textBlock(c.title, { font: "Saira_700Bold", size: 84, min: 52, lines: 2, fill: t.text, leading: 1.06 }), gap(36), ...(picked.length ? [statRow(picked, ink), gap(30)] : [])];
    const text = SIGN_OFF.story.size;
    const h = heightOf(blocks) + signOffRise(text);
    const top = (STICKER_SIZE.height - h) / 2;
    return { ...STICKER_SIZE, nodes: [...stack(blocks, top), ...signOffLine(t, text, top + h)] };
  }

  const { width, height } = SHARE_SIZES[o.size];
  const safe = SAFE[o.size];
  const end = contentBottom(o.size);

  if (id === "photo") {
    const blocks = [textBlock(c.title, { font: "Saira_700Bold", size: 92, min: 56, lines: 2, fill: t.text, leading: 1.06 }), gap(32), ...(picked.length ? [statRow(picked, { ...t, muted: t.text })] : [])];
    const nodes: Node[] = [{ kind: "rect", x: 0, y: 0, w: width, h: height, fill: t.bg }];
    if (o.hasPhoto) {
      nodes.push({ kind: "photo", w: width, h: height });
      nodes.push({ kind: "fade", x: 0, y: 0, w: width, h: safe.top + 300, colour: t.bg, from: 0.75, to: 0 });
      // Strong by the first line of text, so it can be read over any photo.
      // Whole pixels, so the two fades meet without a line between them.
      const text = Math.round(end - heightOf(blocks));
      nodes.push({ kind: "fade", x: 0, y: text - 340, w: width, h: 340, colour: t.bg, from: 0, to: 0.8 });
      nodes.push({ kind: "fade", x: 0, y: text, w: width, h: height - text, colour: t.bg, from: 0.8, to: 0.95 });
    } else nodes.push({ kind: "fade", x: 0, y: 0, w: width, h: height * 0.6, colour: t.glow, from: 0.55, to: 0 });
    return { width, height, nodes: [...nodes, ...topRow(c.firstName, c.date, t, safe.top), ...stack(blocks, end - heightOf(blocks)), ...signOff({ ...t, muted: t.text }, o.size)] };
  }

  const top = safe.top + TOP_H + (o.size === "story" ? 64 : 52);
  const room = end - top;
  const blocks =
    id === "summary" ? summary(c, t, room, o.size)
    : id === "route" ? (c.route ? routeCard(c, c.route, t, room, o.size) : summary(c, t, room, o.size))
    : id === "exercises" ? exercises(c, t, room)
    : id === "muscles" ? muscles(c, t, room)
    : id === "perspective" ? perspective(c, t, room, o.size)
    : c.cores ? cores(c, c.cores, t, room, o.size) : [];
  const start = top + Math.max(0, (room - heightOf(blocks)) / 2);
  return {
    width,
    height,
    nodes: [
      { kind: "rect", x: 0, y: 0, w: width, h: height, fill: t.bg },
      { kind: "fade", x: 0, y: 0, w: width, h: height * 0.6, colour: t.glow, from: 0.55, to: 0 },
      ...topRow(c.firstName, c.date, t, safe.top),
      ...stack(blocks, start),
      // Anchors the foot of the card, so the bottom third is never empty.
      ...signOff(t, o.size),
    ],
  };
}

/** A week in a league: the badge, large, over what happened. */
export function leagueScene(l: LeagueShare, o: { style: ShareStyle; size: ShareSize }): Scene {
  const t = THEMES[o.style];
  const look = LEAGUE_COLOURS[l.tier][o.style];
  const { width, height } = SHARE_SIZES[o.size];
  const safe = SAFE[o.size];
  const top = safe.top + TOP_H + (o.size === "story" ? 64 : 52);
  const room = contentBottom(o.size) - top;
  const centred = { x: W / 2, anchor: "middle" as const };
  const words = [
    textBlock(l.eyebrow, { font: "Geist_600SemiBold", size: 40, fill: look.text, ...centred }),
    gap(20),
    textBlock(l.title, { font: "Saira_700Bold", size: o.size === "story" ? 116 : 100, min: 64, fill: t.text, ...centred }),
    gap(24),
    textBlock(l.body, { font: "Geist_500Medium", size: 44, min: 34, lines: 2, fill: t.muted, leading: 1.3, ...centred }),
  ];
  const size = Math.min(o.size === "story" ? 720 : 520, room - heightOf(words) - 56);
  const badge: Block = { h: size, draw: (y) => [{ kind: "badge", tier: l.tier, x: (W - size) / 2, y, size }] };
  const blocks = [badge, gap(56), ...words];
  return {
    width,
    height,
    nodes: [
      { kind: "rect", x: 0, y: 0, w: width, h: height, fill: t.bg },
      { kind: "fade", x: 0, y: 0, w: width, h: height * 0.7, colour: look.text, from: o.style === "dark" ? 0.3 : 0.2, to: 0 },
      ...topRow(l.firstName, l.date, t, safe.top),
      ...stack(blocks, top + Math.max(0, (room - heightOf(blocks)) / 2)),
      ...signOff(t, o.size),
    ],
  };
}

// ---------------------------------------------------------------- 1v1

/**
 * A settled 1v1: what it was, how it ended, and the two counts side by side. The other side is "Them": the card never
 * names the friend, and shows nothing but the counts.
 */
export function oneOnOneScene(r: OneOnOneShare, o: { style: ShareStyle; size: ShareSize }): Scene {
  const t = THEMES[o.style];
  const { width, height } = SHARE_SIZES[o.size];
  const safe = SAFE[o.size];
  const top = safe.top + TOP_H + (o.size === "story" ? 64 : 52);
  const room = contentBottom(o.size) - top;
  const centred = { x: W / 2, anchor: "middle" as const };
  const panelH = o.size === "story" ? 420 : 340;
  const half = (INNER - 32) / 2;
  const side = (x: number, label: string, value: string, lead: boolean): Node[] => {
    const v = fit(value, "Saira_700Bold", { max: half - 64, size: o.size === "story" ? 200 : 170, min: 72, maxLines: 1 });
    return [
      { kind: "rect", x, y: 0, w: half, h: panelH, r: 40, fill: t.panel, ...(lead ? { stroke: t.accent, strokeWidth: 6 } : {}) },
      { kind: "text", x: x + half / 2, y: 92, text: label, font: "Geist_600SemiBold", size: 40, fill: lead ? t.accent : t.muted, anchor: "middle" },
      { kind: "text", x: x + half / 2, y: Math.round(panelH / 2 + 40 + v.size * 0.37), text: v.lines[0] ?? value, font: "Saira_700Bold", size: v.size, fill: t.text, anchor: "middle" },
    ];
  };
  const mine = Number(r.mine.replace(/,/g, ""));
  const theirs = Number(r.theirs.replace(/,/g, ""));
  const scores: Block = { h: panelH, draw: (y) => [{ kind: "group", x: 0, y, scale: 1, nodes: [...side(MARGIN, "Me", r.mine, mine >= theirs), ...side(MARGIN + half + 32, "Them", r.theirs, theirs >= mine)] }] };
  const blocks = [
    textBlock(r.eyebrow, { font: "Geist_600SemiBold", size: 40, min: 32, fill: t.accent, ...centred }),
    gap(20),
    textBlock(r.title, { font: "Saira_700Bold", size: o.size === "story" ? 132 : 112, min: 72, fill: t.text, ...centred }),
    gap(o.size === "story" ? 72 : 48),
    scores,
    gap(o.size === "story" ? 64 : 44),
    textBlock(r.body, { font: "Geist_500Medium", size: 44, min: 34, lines: 2, fill: t.muted, leading: 1.3, ...centred }),
  ];
  return {
    width,
    height,
    nodes: [
      { kind: "rect", x: 0, y: 0, w: width, h: height, fill: t.bg },
      { kind: "fade", x: 0, y: 0, w: width, h: height * 0.6, colour: t.accent, from: o.style === "dark" ? 0.28 : 0.18, to: 0 },
      ...topRow(r.firstName, r.date, t, safe.top),
      ...stack(blocks, top + Math.max(0, (room - heightOf(blocks)) / 2)),
      ...signOff(t, o.size),
    ],
  };
}

// ---------------------------------------------------------------- Training together

/**
 * A training-together session: what it was, then a panel per person with their activity, time and distance. Only the
 * member is named ("Me"); everyone else is "Friend". No routes.
 */
export function togetherScene(r: TogetherShare, o: { style: ShareStyle; size: ShareSize }): Scene {
  const t = THEMES[o.style];
  const { width, height } = SHARE_SIZES[o.size];
  const safe = SAFE[o.size];
  const top = safe.top + TOP_H + (o.size === "story" ? 64 : 52);
  const room = contentBottom(o.size) - top;
  const centred = { x: W / 2, anchor: "middle" as const };
  const rowH = o.size === "story" ? 156 : 120;
  const rowGap = o.size === "story" ? 20 : 14;
  const row = (y: number, x: { me: boolean; who: string; activity: string; value: string }): Node[] => {
    const me = x.me;
    const value = fit(x.value, "Saira_700Bold", { max: INNER - 120, size: o.size === "story" ? 64 : 52, min: 36, maxLines: 1 });
    return [
      { kind: "rect", x: MARGIN, y, w: INNER, h: rowH, r: 36, fill: t.panel, ...(me ? { stroke: t.accent, strokeWidth: 6 } : {}) },
      { kind: "text", x: MARGIN + 48, y: y + (o.size === "story" ? 56 : 44), text: `${x.who} · ${x.activity}`, font: "Geist_600SemiBold", size: o.size === "story" ? 38 : 32, fill: me ? t.accent : t.muted },
      { kind: "text", x: MARGIN + 48, y: y + rowH - (o.size === "story" ? 30 : 24), text: value.lines[0] ?? x.value, font: "Saira_700Bold", size: value.size, fill: t.text },
    ];
  };
  const people: Block = {
    h: r.rows.length * rowH + Math.max(0, r.rows.length - 1) * rowGap,
    draw: (y) => r.rows.flatMap((x, i) => row(y + i * (rowH + rowGap), x)),
  };
  const blocks = [
    textBlock(r.eyebrow, { font: "Geist_600SemiBold", size: 40, min: 32, fill: t.accent, ...centred }),
    gap(20),
    textBlock(r.title, { font: "Saira_700Bold", size: o.size === "story" ? 120 : 96, min: 64, lines: 2, fill: t.text, ...centred }),
    gap(o.size === "story" ? 64 : 40),
    people,
    ...(r.more ? [gap(24), textBlock(tx("screens:share.scene.andMore2", { more: r.more }), { font: "Geist_500Medium", size: 40, min: 32, fill: t.muted, ...centred })] : []),
    gap(o.size === "story" ? 56 : 36),
    textBlock(r.body, { font: "Geist_500Medium", size: 44, min: 34, lines: 2, fill: t.muted, leading: 1.3, ...centred }),
  ];
  return {
    width,
    height,
    nodes: [
      { kind: "rect", x: 0, y: 0, w: width, h: height, fill: t.bg },
      { kind: "fade", x: 0, y: 0, w: width, h: height * 0.6, colour: t.accent, from: o.style === "dark" ? 0.28 : 0.18, to: 0 },
      ...topRow(r.firstName, r.date, t, safe.top),
      ...stack(blocks, top + Math.max(0, (room - heightOf(blocks)) / 2)),
      ...signOff(t, o.size),
    ],
  };
}

// ---------------------------------------------------------------- Weekly recap and Wrapped

/**
 * One story card from the weekly recap or Wrapped: what it is, the big figure, what the figure is, and a line under it.
 * A comparison card draws its object between them, as the perspective card does. Only the member is named.
 */
export function storyScene(r: StoryShare, o: { style: ShareStyle; size: ShareSize }): Scene {
  const t = THEMES[o.style];
  const { width, height } = SHARE_SIZES[o.size];
  const safe = SAFE[o.size];
  const top = safe.top + TOP_H + (o.size === "story" ? 64 : 52);
  const room = contentBottom(o.size) - top;
  const story = o.size === "story";
  const words = [
    textBlock(r.eyebrow, { font: "Geist_600SemiBold", size: 48, min: 40, fill: t.accent }),
    gap(story ? 28 : 20),
    textBlock(r.value, { font: "Saira_700Bold", size: story ? 200 : 160, min: 72, lines: 2, fill: t.text, leading: 1.02 }),
    gap(story ? 20 : 12),
    textBlock(r.title, { font: "Saira_700Bold", size: story ? 64 : 54, min: 40, lines: 2, fill: t.text, leading: 1.1 }),
  ];
  const detail = textBlock(r.detail, { font: "Geist_500Medium", size: 44, min: 34, lines: 3, fill: t.muted, leading: 1.3 });
  const art = r.art;
  // The comparison takes whatever room the words leave, and is left out when that is too little to read.
  const panelH = art ? Math.min(story ? 520 : 340, room - heightOf([...words, detail]) - 120) : 0;
  const scale = (panelH * 0.8) / 150;
  const panel: Block[] =
    art && panelH > 160
      ? [
          gap(story ? 56 : 36),
          {
            h: panelH,
            draw: (y) => [
              { kind: "rect", x: MARGIN, y, w: INNER, h: panelH, r: 60, fill: t.panel },
              { kind: "group", x: (W - 320 * scale) / 2, y: y + (panelH - 150 * scale) / 2, scale, nodes: comparisonArt(art, { main: t.accent, shade: t.soft, cut: t.panel, dark: t.art }) },
            ],
          },
        ]
      : [];
  const blocks = [...words, ...panel, gap(story ? 48 : 32), detail];
  return {
    width,
    height,
    nodes: [
      { kind: "rect", x: 0, y: 0, w: width, h: height, fill: t.bg },
      { kind: "fade", x: 0, y: 0, w: width, h: height * 0.6, colour: t.glow, from: 0.55, to: 0 },
      ...topRow(r.firstName, r.date, t, safe.top),
      ...stack(blocks, top + Math.max(0, (room - heightOf(blocks)) / 2)),
      ...signOff(t, o.size),
    ],
  };
}
