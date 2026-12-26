// Draws the 4Core Plus brand sheets (docs/screenshots/plus-brand/2026-12-26/) from the app's own mark.ts, so they can
// be redrawn after the owner picks an option or after a refinement. Run from apps/mobile:
//
//   bun scripts/plus-brand-sheets.ts [output folder]
//
// With no folder it writes to docs/screenshots/plus-brand/2026-12-26/, replacing what is there. For each option and
// mode it writes an SVG (option-1-wordmark-light.svg and so on), one sheet per mode (all-options-light.svg,
// all-options-dark.svg) and one with both (all-options.svg). Each SVG is self-contained: the logo PNGs and a 256 px
// copy of the app icon are embedded, and every word is outlined from the font files, so nothing depends on fonts.
//
// PNGs: each SVG is then turned into a PNG beside it with sharp (apps/mobile devDependencies, as export-icons.ts
// uses), at 3x for the single options and 2x for the sheets. sharp draws SVG with librsvg; the sheets committed on 26
// December were drawn with resvg (not in the repo), so a redraw can differ from them by anti-aliasing and by kerning,
// which this script leaves out. If a PNG looks wrong, render the SVG in any browser instead, for example:
//   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --screenshot=out.png \
//     --window-size=<width>,<height> --force-device-scale-factor=3 file.svg
// (a browser is not in the repo).
//
// Words come from packages/core/languages/en-GB/plus.json; colours from src/ui/tokens.ts; the mark from mark.ts.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import sharp from "sharp";
import { FOUR_PATH } from "@4core/core/launch-mark";
import { compactAt, PLUS_MARK_OPTIONS, plusMark, type PlusMarkOption } from "../src/components/plus/mark";
import { palette } from "../src/ui/tokens";

type Scheme = "light" | "dark";
const here = new URL(".", import.meta.url).pathname;
const repo = resolve(here, "../../..");
const out = resolve(process.argv[2] ?? join(repo, "docs/screenshots/plus-brand/2026-12-26"));
mkdirSync(out, { recursive: true });

// ---------------------------------------------------------------------------------------------------------------
// Outlined type: a small TrueType reader (glyph outlines and advance widths; no kerning), enough for the sheet's words.

type Font = { glyph: (code: number) => number; advance: (g: number) => number; outline: (g: number) => number[][][]; upm: number };

function loadFont(spec: string): Font {
  const b = readFileSync(require.resolve(spec));
  const tables = new Map<string, number>();
  for (let i = 0; i < b.readUInt16BE(4); i++) tables.set(b.toString("latin1", 12 + i * 16, 16 + i * 16), b.readUInt32BE(12 + i * 16 + 8));
  const at = (t: string) => {
    const o = tables.get(t);
    if (o === undefined) throw new Error(`${spec}: no ${t} table`);
    return o;
  };
  const upm = b.readUInt16BE(at("head") + 18);
  const longLoca = b.readInt16BE(at("head") + 50) === 1;
  const metrics = b.readUInt16BE(at("hhea") + 34);
  const hmtx = at("hmtx");
  const loca = at("loca");
  const glyf = at("glyf");
  const cmap = at("cmap");
  let sub = 0;
  for (let i = 0; i < b.readUInt16BE(cmap + 2); i++) {
    const o = cmap + b.readUInt32BE(cmap + 4 + i * 8 + 4);
    if (b.readUInt16BE(o) === 4) sub = o;
  }
  const segX2 = b.readUInt16BE(sub + 6);
  const glyph = (code: number) => {
    for (let i = 0; i < segX2; i += 2) {
      const end = b.readUInt16BE(sub + 14 + i);
      if (code > end) continue;
      const start = b.readUInt16BE(sub + 16 + segX2 + i);
      if (code < start) return 0;
      const delta = b.readInt16BE(sub + 16 + 2 * segX2 + i);
      const rangeAt = sub + 16 + 3 * segX2 + i;
      const range = b.readUInt16BE(rangeAt);
      if (range === 0) return (code + delta) & 0xffff;
      const g = b.readUInt16BE(rangeAt + range + 2 * (code - start));
      return g === 0 ? 0 : (g + delta) & 0xffff;
    }
    return 0;
  };
  const advance = (g: number) => b.readUInt16BE(hmtx + 4 * Math.min(g, metrics - 1));
  const offset = (g: number) => (longLoca ? b.readUInt32BE(loca + 4 * g) : b.readUInt16BE(loca + 2 * g) * 2);
  /** Contours of [x, y, onCurve (1 or 0)] in font units, y up. */
  const outline = (g: number): number[][][] => {
    const start = glyf + offset(g);
    if (offset(g + 1) === offset(g)) return [];
    const contours = b.readInt16BE(start);
    let p = start + 10;
    if (contours >= 0) {
      const ends: number[] = [];
      for (let i = 0; i < contours; i++, p += 2) ends.push(b.readUInt16BE(p));
      const count = (ends[ends.length - 1] ?? -1) + 1;
      p += 2 + b.readUInt16BE(p);
      const flags: number[] = [];
      while (flags.length < count) {
        const f = b[p++]!;
        flags.push(f);
        if (f & 8) for (let n = b[p++]!; n > 0; n--) flags.push(f);
      }
      const coords = (short: number, same: number) => {
        const v: number[] = [];
        let c = 0;
        for (const f of flags) {
          if (f & short) c += f & same ? b[p++]! : -b[p++]!;
          else if (!(f & same)) (c += b.readInt16BE(p)), (p += 2);
          v.push(c);
        }
        return v;
      };
      const xs = coords(2, 16);
      const ys = coords(4, 32);
      const result: number[][][] = [];
      let from = 0;
      for (const end of ends) {
        result.push(xs.slice(from, end + 1).map((x, i) => [x, ys[from + i]!, flags[from + i]! & 1]));
        from = end + 1;
      }
      return result;
    }
    const result: number[][][] = [];
    for (let more = true; more; ) {
      const f = b.readUInt16BE(p);
      const part = b.readUInt16BE(p + 2);
      p += 4;
      const dx = f & 1 ? b.readInt16BE(p) : b.readInt8(p);
      const dy = f & 1 ? b.readInt16BE(p + 2) : b.readInt8(p + 1);
      p += f & 1 ? 4 : 2;
      let [a, bb, c, d] = [1, 0, 0, 1];
      const f2 = (o: number) => b.readInt16BE(o) / 16384;
      if (f & 8) (a = d = f2(p)), (p += 2);
      else if (f & 0x40) (a = f2(p)), (d = f2(p + 2)), (p += 4);
      else if (f & 0x80) (a = f2(p)), (bb = f2(p + 2)), (c = f2(p + 4)), (d = f2(p + 6)), (p += 8);
      for (const contour of outline(part)) result.push(contour.map(([x, y, on]) => [x! * a + y! * c + dx, x! * bb + y! * d + dy, on!]));
      more = (f & 0x20) !== 0;
    }
    return result;
  };
  return { glyph, advance, outline, upm };
}

const n = (v: number) => Number(v.toFixed(2));
/** One contour of quadratic TrueType points as SVG path commands, placed at (x, y) baseline and scale s. */
function contourPath(points: number[][], x: number, y: number, s: number): string {
  const P = points.map(([px, py, on]) => ({ x: x + px! * s, y: y - py! * s, on: on === 1 }));
  if (P.length === 0) return "";
  const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, on: true });
  let first = P.findIndex((q) => q.on);
  const pts = first >= 0 ? [...P.slice(first), ...P.slice(0, first)] : [mid(P[0]!, P[1] ?? P[0]!), ...P];
  first = 0;
  let d = `M${n(pts[0]!.x)} ${n(pts[0]!.y)}`;
  for (let i = 1; i <= pts.length; i++) {
    const cur = pts[i % pts.length]!;
    if (cur.on) d += `L${n(cur.x)} ${n(cur.y)}`;
    else {
      const next = pts[(i + 1) % pts.length]!;
      const end = next.on ? next : mid(cur, next);
      d += `Q${n(cur.x)} ${n(cur.y)} ${n(end.x)} ${n(end.y)}`;
      if (next.on) i++;
    }
  }
  return `${d}Z`;
}

const width = (f: Font, s: string, size: number) => [...s].reduce((w, ch) => w + (f.advance(f.glyph(ch.codePointAt(0)!)) * size) / f.upm, 0);
function words(f: Font, s: string, x: number, y: number, size: number, fill: string, anchor: "start" | "middle" = "start") {
  const k = size / f.upm;
  let cx = anchor === "middle" ? x - width(f, s, size) / 2 : x;
  let d = "";
  for (const ch of s) {
    const g = f.glyph(ch.codePointAt(0)!);
    for (const c of f.outline(g)) d += contourPath(c, cx, y, k);
    cx += f.advance(g) * k;
  }
  return `<path d="${d}" fill="${fill}"/>`;
}
function wrap(f: Font, s: string, size: number, max: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const w of s.split(" ")) {
    const next = line ? `${line} ${w}` : w;
    if (width(f, next, size) > max && line) (lines.push(line), (line = w));
    else line = next;
  }
  return line ? [...lines, line] : lines;
}

const G400 = loadFont("@expo-google-fonts/geist/400Regular/Geist_400Regular.ttf");
const G600 = loadFont("@expo-google-fonts/geist/600SemiBold/Geist_600SemiBold.ttf");
const S600 = loadFont("@expo-google-fonts/saira/600SemiBold/Saira_600SemiBold.ttf");
const S700 = loadFont("@expo-google-fonts/saira/700Bold/Saira_700Bold.ttf");

// ---------------------------------------------------------------------------------------------------------------
// The sheets.

const asset = (p: string) => join(repo, "apps/mobile/assets/images", p);
const pngUri = (b: Buffer) => `data:image/png;base64,${b.toString("base64")}`;
const LOGOS = { black: pngUri(readFileSync(asset("logo-black.png"))), white: pngUri(readFileSync(asset("logo-white.png"))) };
// The app icon, scaled to 256 px and nothing else: 64 pt at 3x is 192 px.
const ICON = pngUri(await sharp(asset("icon.png")).resize(256).png().toBuffer());
const copy = JSON.parse(readFileSync(join(repo, "packages/core/languages/en-GB/plus.json"), "utf8"));

const NAMES: Record<PlusMarkOption, string> = { wordmark: "Option 1: 4Core Plus wordmark", lockup: "Option 2: 4Core+ lockup", badge: "Option 3: the 4 with a + badge" };
const FILES: Record<PlusMarkOption, string> = { wordmark: "option-1-wordmark", lockup: "option-2-lockup", badge: "option-3-badge" };
const CAPTIONS = ["Paywall, 40 pt", "Badge size, 14 to 18 pt, on locked feature rows", "Beside the app icon, 28 pt and 16 pt"];
const W = 390;

/** The mark at `height` points, its top left at (x, y), exactly as PlusMark draws it. */
function mark(option: PlusMarkOption, scheme: Scheme, height: number, x: number, y: number) {
  const d = plusMark(option, scheme, compactAt(height));
  const k = height / d.height;
  const body = d.parts
    .map((p) =>
      p.kind === "logo"
        ? `<image href="${LOGOS[p.ink]}" x="${p.x}" y="${p.y}" width="${p.width}" height="${p.height}"/>`
        : p.kind === "four"
          ? `<path d="${FOUR_PATH}" transform="${p.transform}" fill="${p.fill}"/>`
          : `<path d="${p.d}" fill="${p.fill}"${p.transform ? ` transform="${p.transform}"` : ""}/>`,
    )
    .join("");
  return { svg: `<g transform="translate(${x} ${y}) scale(${k})">${body}</g>`, width: d.width * k };
}

/** (a) The top of the paywall sheet: title, the mark at 40 pt, the opening line, the list's label. */
function paywall(o: PlusMarkOption, s: Scheme) {
  const p = palette[s];
  let body = `<rect x="${W / 2 - 18}" y="6" width="36" height="5" rx="2.5" fill="${p.borderStrong}"/>`;
  body += words(S600, copy.paywall.title, W / 2, 46, 17, p.text, "middle");
  body += mark(o, s, 40, 20, 76).svg;
  let y = 146;
  for (const line of wrap(G400, copy.paywall.intro, 16, W - 40)) (body += words(G400, line, 20, y, 16, p.text)), (y += 22);
  y += 22;
  body += words(G600, copy.paywall.compareTitle, 20, y, 15, p.textMuted);
  const h = y + 20;
  return { svg: `<rect width="${W}" height="${h}" fill="${p.surface}"/>${body}`, h };
}

/** (b) Rows of locked Plus features: the mark at 16 pt at the row's end, 14 pt beside a name, 18 pt at the end. */
function badges(o: PlusMarkOption, s: Scheme) {
  const p = palette[s];
  const rows = [
    { label: copy.benefits.advancedMetrics.title as string, size: 16, beside: false },
    { label: copy.benefits.sessionInsights.title as string, size: 14, beside: true },
    { label: copy.benefits.mealIdeas.title as string, size: 18, beside: false },
  ];
  const rowH = 56;
  const h = 32 + rowH * rows.length;
  let svg = `<rect width="${W}" height="${h}" fill="${p.bg}"/><rect x="16" y="16" width="${W - 32}" height="${rowH * rows.length}" rx="16" fill="${p.surface}"/>`;
  rows.forEach((r, i) => {
    const y0 = 16 + i * rowH;
    const mid = y0 + rowH / 2;
    svg += words(G400, r.label, 32, mid + 6, 17, p.text);
    const cx = W - 36;
    svg += `<path d="M${cx - 4} ${mid - 7}L${cx + 3} ${mid}L${cx - 4} ${mid + 7}" stroke="${p.textMuted}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    const x = r.beside ? 32 + width(G400, r.label, 17) + 8 : cx - 14 - mark(o, s, r.size, 0, 0).width;
    svg += mark(o, s, r.size, x, mid - r.size / 2).svg;
    if (i < rows.length - 1) svg += `<rect x="32" y="${y0 + rowH - 0.5}" width="${W - 48}" height="1" fill="${p.border}"/>`;
  });
  return { svg, h };
}

/** (c) Beside the app icon (unaltered): as on a store graphic or a share card footer (28 pt), and a header (16 pt). */
function besideIcon(o: PlusMarkOption, s: Scheme) {
  const p = palette[s];
  const icon = (x: number, y: number, size: number, id: string) =>
    `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${size * 0.2237}"/></clipPath><image href="${ICON}" x="${x}" y="${y}" width="${size}" height="${size}" clip-path="url(#${id})"/>`;
  const svg = `<rect width="${W}" height="168" fill="${p.bg}"/>${icon(20, 20, 64, `i64${o}${s}`)}${mark(o, s, 28, 100, 38).svg}${icon(20, 112, 32, `i32${o}${s}`)}${mark(o, s, 16, 62, 120).svg}`;
  return { svg, h: 164 };
}

/** One option in one mode: the three sizes stacked, each with a caption above it. */
function column(o: PlusMarkOption, s: Scheme) {
  const p = palette[s];
  const muted = p.textMuted;
  let body = words(S700, NAMES[o], 20, 34, 20, p.text) + words(G400, s === "light" ? "Light" : "Dark", 20, 56, 14, muted);
  let y = 72;
  [paywall, badges, besideIcon].forEach((scene, i) => {
    body += words(G600, CAPTIONS[i]!, 20, y + 18, 13, muted);
    y += 28;
    const sc = scene(o, s);
    body += `<g transform="translate(0 ${y})">${sc.svg}</g>`;
    y += sc.h + 20;
  });
  return { svg: `<rect width="${W}" height="${y}" fill="${s === "light" ? "#e4e4e4" : "#000000"}"/>${body}`, h: y };
}

const doc = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>\n`;
async function save(name: string, svg: string, scale: number) {
  writeFileSync(join(out, `${name}.svg`), svg);
  await sharp(Buffer.from(svg), { density: 72 * scale }).png().toFile(join(out, `${name}.png`));
  console.log(`${name}: svg and png`);
}

const schemes: Scheme[] = ["light", "dark"];
const cols = new Map<string, { svg: string; h: number }>();
for (const o of PLUS_MARK_OPTIONS) {
  for (const s of schemes) {
    const col = column(o, s);
    cols.set(`${o}-${s}`, col);
    await save(`${FILES[o]}-${s}`, doc(W, col.h, col.svg), 3);
  }
}
const GAP = 16;
const sheetW = W * 3 + GAP * 2;
const tallest = (s: Scheme) => Math.max(...PLUS_MARK_OPTIONS.map((o) => cols.get(`${o}-${s}`)!.h));
const row = (s: Scheme, y: number) => PLUS_MARK_OPTIONS.map((o, i) => `<g transform="translate(${i * (W + GAP)} ${y})">${cols.get(`${o}-${s}`)!.svg}</g>`).join("");
for (const s of schemes) await save(`all-options-${s}`, doc(sheetW, tallest(s), `<rect width="${sheetW}" height="${tallest(s)}" fill="${s === "light" ? "#e4e4e4" : "#000000"}"/>${row(s, 0)}`), 2);
const both = tallest("light") + GAP + tallest("dark");
await save("all-options", doc(sheetW, both, `<rect width="${sheetW}" height="${both}" fill="#7a7a7a"/>${row("light", 0)}${row("dark", tallest("light") + GAP)}`), 2);
