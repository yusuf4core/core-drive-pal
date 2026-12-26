// Writes the website exercise library's generated files from packages/core, for the site build to read:
//   apps/site/data/exercises.json  every public exercise and the index page's data (core's siteLibrary)
//   apps/site/data/body.svg        the muscle map's body diagram, the same shapes the app draws
// Run from the repository root after any change to exercise data, words or the body diagram:
//   bun run site:exercises
// apps/site/tests/exercises.test.ts regenerates both and fails if the committed files differ by a byte, so the website
// and the app never differ on main. Never run with a member signed in: there is no member here, and siteLibrary
// refuses to run while any member's own exercises are loaded.
//
// Figures (PR #74): once core's APPROVED_FIGURES has entries, `bun run site:exercises -- --figures` also copies each
// approved still the website shows into apps/site/data/figures (copyFigures below).
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { siteLibrary, siteLibraryJson, type SiteLibrary } from "../../../packages/core/src/exercise-site.ts";
import { customExercises } from "../../../packages/core/src/exercises.ts";
import { regionForPart } from "../../../packages/core/src/muscle-map.ts";
import { figureAssetKey, type FigureBody, type FigurePosition, type FigureScheme } from "../../../packages/core/src/exercise-sheet.ts";

const site = join(import.meta.dir, "..");
const repo = join(site, "..", "..");
export const OUT_DIR = join(site, "data");
export const FIGURES_FROM = join(repo, "apps", "mobile", "assets", "exercise-figures");

type BodyPart = { slug: string; path: { common?: string[]; left?: string[]; right?: string[] } };

/** The diagram the app draws (react-native-body-highlighter, as installed for apps/mobile, MIT). */
function highlighter() {
  const require = createRequire(join(repo, "apps", "mobile", "package.json"));
  const pkg = dirname(require.resolve("react-native-body-highlighter/package.json"));
  const read = (name: string) => require(join(pkg, "dist", "assets", `${name}.js`))[name] as BodyPart[];
  const wrapper = readFileSync(join(pkg, "dist", "components", "SvgMaleWrapper.js"), "utf8");
  const outline = (side: string) => {
    const m = wrapper.match(new RegExp(`side === "${side}" && \\(<react_native_svg_1\\.Path stroke=\\{border\\} vectorEffect="non-scaling-stroke" d="([^"]+)"`));
    if (!m?.[1]) throw new Error(`body.svg: no ${side} outline in react-native-body-highlighter`);
    return m[1];
  };
  return { front: read("bodyFront"), back: read("bodyBack"), outlines: { front: outline("front"), back: outline("back") }, licence: readFileSync(join(pkg, "LICENSE"), "utf8").trim(), version: (require(join(pkg, "package.json")) as { version: string }).version };
}

/**
 * The body diagram as one SVG file of two symbols, front and back, the male body (the app's default, figureBody).
 * Every muscle part is filled by a CSS variable named for its side and part (--front-chest), so a page lights its
 * exercise's muscles with a few style lines and the shapes are fetched once. Parts that are no muscle stay empty.
 */
export function bodyMapSvg(): string {
  const h = highlighter();
  const symbol = (side: "front" | "back", parts: BodyPart[], viewBox: string) => {
    const paths = parts
      .filter((p) => p.slug !== "hair")
      .flatMap((p) => {
        const fill = regionForPart(p.slug, side) ? `var(--${side}-${p.slug}, var(--map-empty))` : "var(--map-empty)";
        return [...(p.path.common ?? []), ...(p.path.left ?? []), ...(p.path.right ?? [])].map((d) => `<path style="fill:${fill}" d="${d}"/>`);
      });
    return `<symbol id="${side}" viewBox="${viewBox}"><g style="stroke:var(--map-line);stroke-width:0.6">${paths.join("")}</g><path style="fill:none;stroke:var(--map-line);stroke-width:2" vector-effect="non-scaling-stroke" d="${h.outlines[side]}"/></symbol>`;
  };
  // The same view boxes as the app's SvgMaleWrapper.
  return `<svg xmlns="http://www.w3.org/2000/svg">
<!--
The body diagram from react-native-body-highlighter ${h.version}, https://github.com/HichamELBSI/react-native-body-highlighter.
Drawn in 4Core colours; the shapes are unchanged. Written by apps/site/scripts/exercises.ts.

${h.licence}
-->
${symbol("front", h.front, "0 0 724 1448")}
${symbol("back", h.back, "724 0 724 1448")}
</svg>
`;
}

/** The stills the website shows for each exercise with approved figures: the male body, both themes, every position. */
export function figureFiles(lib: Pick<SiteLibrary, "exercises">, body: FigureBody = "male"): string[] {
  return lib.exercises.flatMap((e) =>
    e.figure ? e.figure.positions.flatMap((p: FigurePosition) => (["light", "dark"] as FigureScheme[]).map((s) => `${figureAssetKey(e.figure!.clip, body, p, s)}.webp`)) : [],
  );
}

/**
 * Copies the approved stills the website shows from the app's figure folder (PR #74's apps/mobile/assets/exercise-figures)
 * into `to`, and removes any other still there, so the site holds exactly what core approves. Throws if one is missing.
 */
export function copyFigures(lib: Pick<SiteLibrary, "exercises">, from: string = FIGURES_FROM, to: string = join(OUT_DIR, "figures")): string[] {
  const files = figureFiles(lib);
  checkFigures(lib, from);
  mkdirSync(to, { recursive: true });
  const keep = new Set(files);
  for (const f of readdirSync(to)) if (!keep.has(f)) rmSync(join(to, f));
  for (const f of files) copyFileSync(join(from, f), join(to, f));
  return files;
}

/** Throws, naming them, if any approved still is not in `from`. Run before anything is written. */
export function checkFigures(lib: Pick<SiteLibrary, "exercises">, from: string = FIGURES_FROM): void {
  const missing = figureFiles(lib).filter((f) => !existsSync(join(from, f)));
  if (missing.length) throw new Error(`copyFigures: ${missing.length} approved stills are not in ${from}: ${missing.slice(0, 5).join(", ")}`);
}

/** The generated files, by name, as they should be committed. */
export function generated(): Record<string, string> {
  if (customExercises().length > 0) throw new Error("site:exercises: exercises made by a member are loaded. Run it with none.");
  return { "exercises.json": siteLibraryJson(), "body.svg": bodyMapSvg() };
}

if (import.meta.main) {
  const files = generated();
  const lib = siteLibrary();
  const withFigures = process.argv.includes("--figures");
  // A missing still stops the run before any file is written, so the data never runs ahead of the stills.
  if (withFigures) checkFigures(lib);
  mkdirSync(OUT_DIR, { recursive: true });
  for (const [name, text] of Object.entries(files)) writeFileSync(join(OUT_DIR, name), text);
  if (withFigures) console.log(`Copied ${copyFigures(lib).length} figure stills.`);
  else if (figureFiles(lib).length) console.log(`${figureFiles(lib).length} approved stills: run again with --figures to copy them.`);
  console.log(`Wrote ${lib.exercises.length} exercises to ${join("apps", "site", "data")}.`);
}
