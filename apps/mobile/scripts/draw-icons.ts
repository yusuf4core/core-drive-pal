// Draws the tab icons in the 4 Cores hexagon style and tidies the four core icons. Re-run after a change:
//
//   bun scripts/draw-icons.ts && bun scripts/export-icons.ts
//
// Writes:
// - assets/icons/cores/*.svg: the brand core icons with the Illustrator styles and fixed fill removed (currentColor).
// - assets/icons/<tab>.svg: inactive, a hexagon outline and glyph in black, for tinting as a template image.
// - assets/icons/<tab>-selected-light.svg and -dark.svg: a brand purple hexagon with the glyph in white.
// - src/components/icon-paths.ts: the core icon paths and the hexagon outline, for drawing them in the app.
// - src/components/tab-icon-svgs.ts: the tab icon SVGs, for the /dev/icons preview.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { tabIconColours as T } from "../src/ui/tokens";

const root = new URL("..", import.meta.url).pathname;
const icons = resolve(root, "assets/icons");

// The core icons' frame: a pointy-top hexagon in a 179.8 x 205.39 box.
const W = 179.8;
const H = 205.39;
const CX = W / 2;
const CY = H / 2;
// One stroke for every outline and glyph: 14 of 205 units is about 1.7 pt at 25 pt, so it reads on the tab bar.
const S = 14;
// Selected hexagon colours: the brand purple, and the lighter mark purple (accentMark) used on dark.
const PURPLE = T.purple;

const f = (n: number) => Number(n.toFixed(2));
const pt = (p: number[]) => `${f(p[0]!)} ${f(p[1]!)}`;

/** A pointy-top hexagon of vertex radius r with corners rounded over `round` units of each side. */
function hex(cx: number, cy: number, r: number, round = 0): string {
  const v = Array.from({ length: 6 }, (_, i) => {
    const a = ((-90 + 60 * i) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
  if (!round) return `M${v.map(pt).join("L")}Z`;
  const k = round / r;
  const lerp = (a: number[], b: number[]) => [a[0]! + (b[0]! - a[0]!) * k, a[1]! + (b[1]! - a[1]!) * k];
  let d = "";
  for (let i = 0; i < 6; i++) {
    const c = v[i]!;
    d += `${i ? "L" : "M"}${pt(lerp(c, v[(i + 5) % 6]!))}Q${pt(c)} ${pt(lerp(c, v[(i + 1) % 6]!))}`;
  }
  return `${d}Z`;
}

// Inactive frame: its outer edge sits where the selected hexagon's does.
const OUTLINE = hex(CX, CY, 95.5, 16);
const FILLED = hex(CX, CY, 102, 20);

type Glyph = (ink: string, cut: string) => string;
const stroke = (ink: string, w = S) => `fill="none" stroke="${ink}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;

// Today: four small hexagons, clustered like the 4 Cores. Solid in both states: outlined at this size they close up.
const today: Glyph = (ink) => {
  const r = 19;
  const step = r * Math.sqrt(3) + 7;
  const dy = step * (Math.sqrt(3) / 2);
  const at = [[CX, CY - dy], [CX - step / 2, CY], [CX + step / 2, CY], [CX, CY + dy]];
  return at.map(([x, y]) => `<path d="${hex(x!, y!, r, 5)}" fill="${ink}"/>`).join("");
};

// Fuel: the 4Core can, tapered at the lid and base, with a band under the lid.
const CAN = (() => {
  const top = CY - 54, shoulder = CY - 36, base = CY + 42, bottom = CY + 54;
  const band = shoulder + 14;
  return {
    d: `M${pt([CX - 17, top])}L${pt([CX + 17, top])}L${pt([CX + 30, shoulder])}L${pt([CX + 30, base])}L${pt([CX + 21, bottom])}L${pt([CX - 21, bottom])}L${pt([CX - 30, base])}L${pt([CX - 30, shoulder])}Z`,
    band: `M${pt([CX - 30, band])}L${pt([CX + 30, band])}`,
  };
})();
const fuel: Glyph = (ink, cut) =>
  cut
    ? `<path d="${CAN.d}" fill="${ink}" ${stroke(ink).replace('fill="none" ', "")}/><path d="${CAN.band}" ${stroke(cut, 8)}/>`
    : `<path d="${CAN.d}" ${stroke(ink)}/><path d="${CAN.band}" ${stroke(ink)}/>`;

// Train: a dumbbell, two plates a side on a bar.
const train: Glyph = (ink) =>
  [
    `<path d="M${pt([CX - 26, CY])}L${pt([CX + 26, CY])}" ${stroke(ink, 10)}/>`,
    ...[-1, 1].flatMap((s) => [
      `<path d="M${pt([CX + s * 28, CY - 30])}L${pt([CX + s * 28, CY + 30])}" ${stroke(ink)}/>`,
      `<path d="M${pt([CX + s * 49, CY - 17])}L${pt([CX + s * 49, CY + 17])}" ${stroke(ink)}/>`,
    ]),
  ].join("");

// Squad: two people, one in front and one just behind. Drawn on a 24-unit grid, then scaled into the hexagon.
const K = 4.6;
const g = (x: number, y: number) => pt([CX + (x - 12) * K, CY + (y - 12.5) * K]);
const gr = (r: number) => f(r * K);
const squad: Glyph = (ink, cut) => {
  if (!cut) {
    return [
      `<circle cx="${f(CX + (9 - 12) * K)}" cy="${f(CY + (7 - 12.5) * K)}" r="${gr(4)}" ${stroke(ink)}/>`,
      `<path d="M${g(2, 21)}V${f(CY + (19 - 12.5) * K)}A${gr(4)} ${gr(4)} 0 0 1 ${g(6, 15)}H${f(CX + (12 - 12) * K)}A${gr(4)} ${gr(4)} 0 0 1 ${g(16, 19)}V${f(CY + (21 - 12.5) * K)}" ${stroke(ink)}/>`,
      `<path d="M${g(16, 3.13)}A${gr(4)} ${gr(4)} 0 0 1 ${g(16, 10.88)}" ${stroke(ink)}/>`,
      `<path d="M${g(22, 21)}V${f(CY + (19 - 12.5) * K)}A${gr(4)} ${gr(4)} 0 0 0 ${g(19, 15.13)}" ${stroke(ink)}/>`,
    ].join("");
  }
  // Selected: solid figures. The one behind is drawn first, then a purple keyline sets the front one apart.
  const solid = (dx: number, dy: number, s: number) => {
    const hx = CX + (9 + dx - 12) * K, hy = CY + (7 + dy - 12.5) * K;
    const body = `M${g(2 + dx, 21 + dy)}V${f(CY + (19 + dy - 12.5) * K)}A${gr(4)} ${gr(4)} 0 0 1 ${g(6 + dx, 15 + dy)}H${f(CX + (12 + dx - 12) * K)}A${gr(4)} ${gr(4)} 0 0 1 ${g(16 + dx, 19 + dy)}V${f(CY + (21 + dy - 12.5) * K)}Z`;
    return { head: `<circle cx="${f(hx)}" cy="${f(hy)}" r="${f(gr(4) + s)}"`, body: `<path d="${body}"` };
  };
  const back = solid(6, -1.5, S / 2);
  const front = solid(0, 0, S / 2);
  const round = 'stroke-linejoin="round"';
  return [
    `${back.head} fill="${ink}"/>`,
    `${back.body} fill="${ink}" stroke="${ink}" stroke-width="${S}" ${round}/>`,
    `${front.head} fill="${ink}" stroke="${cut}" stroke-width="10"/>`,
    `${front.body} fill="${ink}" stroke="${cut}" stroke-width="${S + 10}" ${round}/>`,
    `${front.body} fill="${ink}" stroke="${ink}" stroke-width="${S}" ${round}/>`,
    `${front.head} fill="${ink}"/>`,
  ].join("");
};

const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${body}</svg>\n`;
const TABS: Record<string, Glyph> = { today, fuel, train, squad };

const tabSvgs: Record<string, Record<string, string>> = {};
for (const [name, glyph] of Object.entries(TABS)) {
  // The asset files carry real colours. The app's copy names them ({ink}, {paper}, {purple}) and paintTabIcon fills
  // them in from the tokens, so no colour is written down twice.
  const outline = (ink: string) => svg(`<path d="${OUTLINE}" ${stroke(ink)}/>${glyph(ink, "")}`);
  const selected = (paper: string, purple: string) => svg(`<path d="${FILLED}" fill="${purple}"/>${glyph(paper, purple)}`);
  writeFileSync(resolve(icons, `${name}.svg`), outline(T.ink));
  writeFileSync(resolve(icons, `${name}-selected-light.svg`), selected(T.paper, PURPLE.light));
  writeFileSync(resolve(icons, `${name}-selected-dark.svg`), selected(T.paper, PURPLE.dark));
  tabSvgs[name] = { outline: outline("{ink}"), selected: selected("{paper}", "{purple}") };
}
writeFileSync(
  resolve(root, "src/components/tab-icon-svgs.ts"),
  `// Generated by scripts/draw-icons.ts. The tab icon SVGs, so /dev/icons can draw them sharp at any size. Colours are
// named, not written: paintTabIcon fills them in from the tokens.
import { tabIconColours } from "@/ui/tokens";

export const TAB_ICON_SVGS = ${JSON.stringify(tabSvgs, null, 2)} as const;

/** A tab icon's SVG in real colours: the outline in a given ink, or the selected one in a mode's purple. */
export function paintTabIcon(xml: string, colours: { ink?: string; mode?: "light" | "dark" }): string {
  return xml
    .replaceAll("{ink}", colours.ink ?? tabIconColours.ink)
    .replaceAll("{paper}", tabIconColours.paper)
    .replaceAll("{purple}", tabIconColours.purple[colours.mode ?? "light"]);
}
`,
);

// Core icons: keep only the path data, so they can be tinted.
const cores: Record<string, string[]> = {};
for (const file of readdirSync(resolve(icons, "cores")).filter((f) => f.endsWith(".svg"))) {
  const src = readFileSync(resolve(icons, "cores", file), "utf8");
  const paths = [...src.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map((m) => m[1]!);
  cores[basename(file, ".svg")] = paths;
  writeFileSync(resolve(icons, "cores", file), svg(paths.map((d) => `<path d="${d}"/>`).join("")).replace("<svg ", '<svg fill="currentColor" '));
}

writeFileSync(
  resolve(root, "src/components/icon-paths.ts"),
  `// Generated by scripts/draw-icons.ts from assets/icons. Do not edit by hand.

/** The 4 Cores icons' frame. */
export const ICON_BOX = { width: ${W}, height: ${H} } as const;

/** A filled rounded hexagon in the icon frame, as on a selected tab and the + Log button. */
export const HEX_FILLED = "${FILLED}";

/** The core icons, each a hexagon and its glyph as filled paths. */
export const CORE_ICON_PATHS = ${JSON.stringify(cores, null, 2)} as const;
`,
);
console.log("Drew", Object.keys(TABS).join(", "), "and cleaned", Object.keys(cores).join(", "));
