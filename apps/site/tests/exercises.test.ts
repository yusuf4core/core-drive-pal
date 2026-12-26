// The public exercise library on app.4corefuel.com: web and app never differ. The committed data file is exactly what
// core generates; every built page says exactly what core's public form says; only public exercises appear; the
// switch off changes nothing; search engines get true titles, descriptions, canonical links and a sitemap; and the
// page's live search finds exactly what the app's library search finds.
import { afterAll, describe, expect, test } from "bun:test";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
// @ts-expect-error plain JavaScript build script
import { build, readConfig } from "../build.mjs";
// @ts-expect-error plain JavaScript
import { buildExercises, exercisePage, figureHtml, readLibrary, retiredRedirects, SITE_WORDS } from "../exercise-pages.mjs";
// @ts-expect-error plain JavaScript, the page's own script
import { matches, searchText as pageSearchText } from "../exercise-assets/library.js";
import { bodyMapSvg, checkFigures, copyFigures, figureFiles, generated } from "../scripts/exercises.ts";
import { siteDisplayName, siteLibrary } from "../../../packages/core/src/exercise-site.ts";
import { t } from "../../../packages/core/src/i18n.ts";
import { exerciseSeo, hasPublicPage, publicExercise } from "../../../packages/core/src/exercise-public.ts";
import { filterLibrary, libraryIndex, searchText } from "../../../packages/core/src/exercise-index.ts";
import { exerciseSheet, NOT_FOR_LAUNCH } from "../../../packages/core/src/exercise-sheet.ts";
import { EXERCISE_SLUGS, exerciseSlug, RETIRED_SLUGS } from "../../../packages/core/src/exercise-slugs.ts";
import { EXERCISES, exerciseById, setCustomExercises } from "../../../packages/core/src/exercises.ts";
import { customExerciseFromRow } from "../../../packages/core/src/custom-exercises.ts";

const site = join(import.meta.dir, "..");
/** For the tests that build, regenerate or sweep every exercise: well under a second when quiet, slower on a busy runner. */
const SLOW = 30_000;
const config = readConfig();
const temp = mkdtempSync(join(tmpdir(), "4core-exercises-"));
const on = join(temp, "on");
const off = join(temp, "off");
build({ outDir: on, config: { ...config, exerciseLibrary: true }, log: () => {} });
build({ outDir: off, config, log: () => {} });
afterAll(() => rmSync(temp, { recursive: true, force: true }));

const lib = readLibrary();
const PUBLIC = EXERCISES.filter((e) => hasPublicPage(e.id));
const HIDDEN = EXERCISES.filter((e) => !hasPublicPage(e.id));
const page = (slug: string) => readFileSync(join(on, "exercises", slug, "index.html"), "utf8");
const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
const files = (dir: string): string[] => walk(dir).map((f) => relative(dir, f)).sort();
const decode = (s: string) =>
  s.replace(/<[^>]+>/g, "").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&#123;", "{").replaceAll("&#125;", "}").replaceAll("&amp;", "&");
const all = (html: string, re: RegExp) => [...html.matchAll(re)].map((m) => decode(m[1] ?? ""));
/** The text of one section of a page, by its heading id. */
const sectionOf = (html: string, id: string) => {
  const at = html.indexOf(`<h2 id="${id}">`);
  return at < 0 ? null : html.slice(at, html.indexOf("</section>", at));
};

describe("the data file is core's, byte for byte", () => {
  test("data/exercises.json and data/body.svg equal a fresh generation from packages/core", () => {
    for (const [name, text] of Object.entries(generated())) {
      // Run `bun run site:exercises` when this fails: the exercise data, words or body diagram changed in core or the app.
      expect(readFileSync(join(site, "data", name), "utf8") === text, `apps/site/data/${name} is out of date: run bun run site:exercises`).toBe(true);
    }
  }, SLOW);

  test("the generator refuses to run while a member's own exercises are loaded", () => {
    setCustomExercises([customExerciseFromRow({ id: "11111111-1111-1111-1111-111111111111", name: "Prowler drive", primary_muscles: ["quads"], secondary_muscles: [], equipment: "machine", kind: "weight_reps" } as never)]);
    try {
      expect(() => generated()).toThrow(/made by a member/);
      expect(() => siteLibrary()).toThrow(/made by a member/);
    } finally {
      setCustomExercises([]);
    }
  }, SLOW);

  test("the body diagram is the app's, with its licence, and lights only the muscle parts", () => {
    const svg = bodyMapSvg();
    expect(svg).toContain("react-native-body-highlighter");
    expect(svg).toContain("Copyright (c) 2022 ELABBASSI Hicham");
    expect(svg).toContain('<symbol id="front" viewBox="0 0 724 1448">');
    expect(svg).toContain('<symbol id="back" viewBox="724 0 724 1448">');
    expect(svg).toContain("var(--front-chest, var(--map-empty))");
    expect(svg).toContain("var(--back-gluteal, var(--map-empty))");
    expect(svg).not.toMatch(/--(front|back)-(head|hands|feet|knees|ankles|neck|tibialis)/);
  });
});

describe("every page is core's public form", () => {
  test("the pages are exactly core's public exercises, at core's pinned slugs", () => {
    const built = readdirSync(join(on, "exercises")).filter((f) => statSync(join(on, "exercises", f)).isDirectory() && f !== "figures").sort();
    expect(built).toEqual(PUBLIC.map((e) => EXERCISE_SLUGS[e.id]!).sort());
    expect(lib.exercises.map((e: { slug: string }) => e.slug)).toEqual(PUBLIC.map((e) => exerciseSlug(e.id)));
    expect(lib.index.map((e: { slug: string }) => e.slug).sort()).toEqual(built);
    expect(built.length).toBe(190);
  });

  test.each(PUBLIC.map((e) => [e.id]))("%s: name, facts, muscles, sections, safety and alternatives", (id) => {
    const core = publicExercise(id)!;
    const sheet = exerciseSheet(id)!;
    const html = page(core.slug);
    const name = siteDisplayName(core);
    expect(all(html, /<h1>([\s\S]*?)<\/h1>/g)).toEqual([name]);
    expect(all(html, /<dd>([\s\S]*?)<\/dd>/g)).toEqual([core.equipment.label, core.difficulty.label, core.movement.label]);
    // Muscles: the names, written once; the map beside them is hidden from screen readers so they are not heard twice.
    expect(all(html, /<p class="muscles-main">([\s\S]*?)<\/p>/g)).toEqual([core.muscles.primary.join(", ") || t("screens:library.id.fullBody")]);
    expect(all(html, /<p class="muscles-also">([\s\S]*?)<\/p>/g)).toEqual(core.muscles.secondary.length ? [t("screens:library.id.also", { secondary: core.muscles.secondary.join(", ") })] : []);
    expect(html.match(/<div class="map" aria-hidden="true" style="[^"]*">/g)?.length).toBe(1);
    expect(html).not.toContain('role="img"');
    // The names come before the map.
    expect(html.indexOf('<p class="muscles-main">')).toBeLessThan(html.indexOf('<div class="map"'));
    // Sections: exactly core's headings, in the page's order, never an empty one.
    const h = core.headings;
    const expected = [
      h.musclesWorked,
      ...(h.beforeYouStart ? [h.beforeYouStart] : []),
      ...(h.howToDoIt ? [h.howToDoIt] : []),
      ...(core.cues.length ? [h.cues] : []),
      ...(core.mistakes.length ? [h.commonMistakes] : []),
      ...(core.alternatives.length ? [sheet.sheetHeadings.alternatives] : []),
      SITE_WORDS.getTheApp,
    ];
    expect(all(html, /<h2 id="[^"]+">([\s\S]*?)<\/h2>/g)).toEqual(expected);
    const items = (id2: string) => all(sectionOf(html, id2) ?? "", /<li>([\s\S]*?)<\/li>/g);
    expect(items("cues")).toEqual(core.cues);
    expect(items("common-mistakes")).toEqual(core.mistakes);
    expect(items("how-to-do-it")).toEqual(core.steps);
    expect(all(html, /<p class="note">([\s\S]*?)<\/p>/g)).toEqual(h.generalCuesNote ? [h.generalCuesNote] : []);
    expect(all(html, /<p class="safety">([\s\S]*?)<\/p>/g)).toEqual(core.safety ? [core.safety] : []);
    // Alternatives: core's, in core's order, each a link to its own page, named as that page names it.
    const alts = [...(sectionOf(html, "alternatives") ?? "").matchAll(/<a href="\/exercises\/([^/]+)\/">([^<]*)<\/a>/g)].map((m) => ({ slug: m[1], name: decode(m[2] ?? "") }));
    expect(alts.map((a) => a.slug)).toEqual(core.alternatives.map((a) => a.slug));
    for (const a of alts) {
      const target = publicExercise(exerciseById(Object.keys(EXERCISE_SLUGS).find((k) => EXERCISE_SLUGS[k] === a.slug)!)!.id)!;
      expect(a.name).toBe(siteDisplayName(target));
    }
    // No approved stills on main, so no figure block at all and no placeholder words: the muscles lead the page.
    expect(html).not.toContain("<figure");
    expect(html).not.toContain(sheet.spoken.figurePlaceholder);
    expect(html).not.toMatch(/no picture/i);
    expect(html).toContain('<div class="exercise-lead">\n<section aria-labelledby="muscles">');
    // The banner is outside <main>, and the logo link is a full-size target (styled in exercises.css).
    expect(html).toMatch(/<body class="page library library-exercise">\n<header class="top">[\s\S]*?<\/header>\n<main>\n<nav class="crumb"/);
    // Search engines: core's title and description, a canonical link, and Get the app.
    const seo = exerciseSeo(exerciseById(id)!, core);
    expect(all(html, /<title>([\s\S]*?)<\/title>/g)).toEqual([seo.title]);
    expect(all(html, /<meta name="description" content="([^"]*)">/g)).toEqual([seo.description]);
    expect(html).toContain(`<link rel="canonical" href="${config.origin}/exercises/${core.slug}/">`);
    expect(html).toContain(`<meta property="og:url" content="${config.origin}/exercises/${core.slug}/">`);
    expect(html).toContain('<a class="get-link" href="#get-the-app">Get the app</a>');
    expect(html).toContain('<section class="get" id="get-the-app"');
  });
});

describe("nothing else appears", () => {
  const dist = files(on).filter((f) => /\.(html|xml|txt|json|js|css|svg)$/.test(f) || f.startsWith("_"));
  const text = dist.map((f) => readFileSync(join(on, f), "utf8")).join("\n");
  const data = readFileSync(join(site, "data", "exercises.json"), "utf8");

  test("no not-for-launch or non-public exercise, by id, slug or name, in the site or the data file", () => {
    expect(HIDDEN.length).toBe(25);
    for (const id of NOT_FOR_LAUNCH) expect(HIDDEN.map((e) => e.id)).toContain(id);
    const shown = new Set(lib.exercises.map((e: { name: string }) => e.name));
    for (const ex of HIDDEN) {
      const slug = exerciseSlug(ex.id)!;
      for (const blob of [text, data]) {
        expect(blob, ex.id).not.toContain(`"${ex.id}"`);
        expect(blob, slug).not.toContain(`/exercises/${slug}/`);
        expect(blob, slug).not.toContain(`"${slug}"`);
      }
      // A name as a whole text or value. (Run, the timed one, shares its name with Run for distance, which is public.)
      if (shown.has(ex.name)) continue;
      expect(text, ex.name).not.toContain(`>${ex.name.replaceAll("’", "’")}<`);
      expect(data, ex.name).not.toContain(`"${ex.name}"`);
    }
  }, SLOW);

  test("the data file holds no member field", () => {
    const keys = new Set([...data.matchAll(/"([A-Za-z_]+)":/g)].map((m) => m[1]));
    for (const k of ["own", "custom", "history", "lastSession", "best", "oneRepMax", "sessions", "favourites", "favourite", "recent", "swapSpoken", "user", "userId", "email", "member", "age", "weight", "weightKg", "sex"]) expect(keys.has(k), k).toBe(false);
  });

  test("no page talks about max lifts, heavy singles, body fat or forever, and copy follows the house style", () => {
    const pages = files(join(on, "exercises")).filter((f) => f.endsWith(".html"));
    expect(pages.length).toBe(191);
    for (const f of pages) {
      const html = readFileSync(join(on, "exercises", f), "utf8");
      const words = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
      expect(words, f).not.toMatch(/one[- ]rep max|1RM|\bmax\b|heavy single|body fat|forever/i);
      expect(words, f).not.toContain("—");
      expect(/\p{Extended_Pictographic}/u.test(html), f).toBe(false);
      expect(decode(words), f).not.toMatch(/['"]/);
      expect(html.match(/<h1[ >]/g)?.length, f).toBe(1);
      expect(html, f).toContain("<main>");
      expect(html, f).toContain('<html lang="en-GB">');
      expect(html, f).not.toMatch(/https?:\/\/(?!app\.4corefuel\.com|www\.sitemaps\.org|www\.w3\.org)/);
    }
  }, SLOW);

  test("no page reaches another origin, sets a cookie or stores anything", () => {
    const js = readFileSync(join(on, "exercises", "library.js"), "utf8");
    expect(js).not.toMatch(/fetch\(|XMLHttpRequest|localStorage|sessionStorage|document\.cookie|import\(|https?:/);
    expect(readFileSync(join(on, "exercises", "exercises.css"), "utf8")).not.toMatch(/url\(|@import/);
  });
});

describe("the switch", () => {
  test("off: no exercise page, no link, no sitemap, and every shared file exactly as in public/", () => {
    const got = files(off);
    expect(got.some((f) => f.startsWith("exercises"))).toBe(false);
    expect(got).not.toContain("sitemap.xml");
    for (const f of ["_redirects", "_headers", "robots.txt", "styles.css"]) expect(readFileSync(join(off, f), "utf8")).toBe(readFileSync(join(site, "public", f), "utf8"));
    for (const f of got.filter((x) => x.endsWith(".html"))) expect(readFileSync(join(off, f), "utf8"), f).not.toMatch(/\/exercises|sitemap/i);
    // The files off writes are exactly public/, the pages and the two link files.
    const expected = [...files(join(site, "public")), ...readdirSync(join(site, "pages")).filter((f) => f.endsWith(".html")), ".well-known/apple-app-site-association", ".well-known/assetlinks.json"].sort();
    expect(got).toEqual(expected);
  }, SLOW);

  test("the committed switch is off", () => {
    expect(config.exerciseLibrary).toBe(false);
  });

  test("on: the other pages and headers are unchanged, but for the footer link into the library", () => {
    const LEGAL = '<nav aria-label="Legal"><a href="/help">';
    const SITE = '<nav aria-label="Site"><a href="/exercises/">Exercise library</a><a href="/help">';
    for (const f of files(off).filter((x) => x !== "robots.txt")) {
      if (f.endsWith(".html")) {
        const before = readFileSync(join(off, f), "utf8");
        expect(before, f).toContain(LEGAL);
        expect(readFileSync(join(on, f), "utf8"), f).toBe(before.replace(LEGAL, SITE));
      } else expect(readFileSync(join(on, f)).equals(readFileSync(join(off, f))), f).toBe(true);
    }
    for (const f of files(join(on, "exercises")).filter((x) => x.endsWith(".html"))) expect(readFileSync(join(on, "exercises", f), "utf8"), f).toContain(SITE);
    expect(readFileSync(join(on, "robots.txt"), "utf8")).toBe(`${readFileSync(join(off, "robots.txt"), "utf8").trimEnd()}\nSitemap: ${config.origin}/sitemap.xml\n`);
  }, SLOW);

  test("on: the sitemap lists exactly the index and every public page", () => {
    const locs = [...readFileSync(join(on, "sitemap.xml"), "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toEqual([`${config.origin}/exercises/`, ...PUBLIC.map((e) => `${config.origin}/exercises/${exerciseSlug(e.id)}/`)]);
  });

  test("on: private link pages stay noindex and untouched", () => {
    expect(readFileSync(join(on, "_headers"), "utf8")).toContain("/invite/*\n  X-Robots-Tag: noindex, nofollow");
    expect(readFileSync(join(on, "open.html"), "utf8")).toContain('<meta name="robots" content="noindex, nofollow">');
    for (const f of files(join(on, "exercises")).filter((x) => x.endsWith(".html"))) expect(readFileSync(join(on, "exercises", f), "utf8")).not.toContain("noindex");
  });
});

describe("the index page", () => {
  const html = readFileSync(join(on, "exercises", "index.html"), "utf8");

  test("lists every public exercise without JavaScript, grouped by movement, each linking to its page", () => {
    const links = [...html.matchAll(/<li [^>]*><a href="\/exercises\/([^/]+)\/">/g)].map((m) => m[1]).sort();
    expect(links).toEqual(PUBLIC.map((e) => exerciseSlug(e.id)!).sort());
    const groups = all(html, /<h2 id="group-[^"]+">([\s\S]*?)<\/h2>/g);
    expect(groups).toEqual(lib.filters.movement.filter((m: { id: string }) => lib.index.some((x: { movement: { id: string } }) => x.movement.id === m.id)).map((m: { label: string }) => m.label));
    // The search form appears only once the script runs, so a page without it shows no controls that do nothing.
    expect(html).toContain('<form class="finder" role="search" aria-label="Exercise library" hidden>');
    expect(html).toContain('<p class="count" id="count" role="status" aria-live="polite">190 exercises</p>');
    expect(html).toMatch(/<body class="page library">\n<header class="top">[\s\S]*?<\/header>\n<main>\n<h1>/);
  });

  test("a Clear search and filters button, in core's words, next to the count, shown by the script while anything is set", () => {
    expect(lib.words.clear).toBe(t("screens:train.libraryList.clearSearchAndFilters"));
    expect(html).toContain(`<p class="count" id="count" role="status" aria-live="polite">190 exercises</p>\n  <button class="clear" id="clear" type="button" hidden>${lib.words.clear}</button>`);
    const js = readFileSync(join(site, "exercise-assets", "library.js"), "utf8");
    expect(js).toContain("clear.hidden = !query");
    expect(js).toContain('field("q").focus()');
  });

  test("its words are the app's: title, search, filters, All, the count and the empty line", () => {
    const index = libraryIndex({ own: false });
    expect(index.length).toBeGreaterThan(190);
    expect(all(html, /<h1>([\s\S]*?)<\/h1>/g)).toEqual(["Exercise library"]);
    expect(all(html, /<label for="[^"]+">([\s\S]*?)<\/label>/g)).toEqual(["Search", "Muscle", "Equipment", "Movement", "Difficulty"]);
    expect(html).toContain('placeholder="Name, muscle or equipment"');
    expect(html).toContain('"nothing":"Nothing matches. Try another word or filter."');
    expect(html).toContain(`<title>${SITE_WORDS.indexTitle}</title>`);
    expect(SITE_WORDS.indexDescription.length).toBeLessThanOrEqual(155);
    expect(html).toContain(`<link rel="canonical" href="${config.origin}/exercises/">`);
    expect(html).toContain('<script type="module" src="/exercises/library.js"></script>');
  });

  test("every filter offers exactly core's choices, each with an All", () => {
    for (const [id, choices] of [["muscle", lib.filters.regions], ["equipment", lib.filters.equipment], ["movement", lib.filters.movement], ["difficulty", lib.filters.difficulty]] as const) {
      const sel = html.slice(html.indexOf(`<select id="${id}"`), html.indexOf("</select>", html.indexOf(`<select id="${id}"`)));
      expect([...sel.matchAll(/<option value="([^"]*)">([^<]*)<\/option>/g)].map((m) => [m[1], decode(m[2] ?? "")])).toEqual([["", "All"], ...choices.map((c: { id: string; label: string }) => [c.id, c.label])]);
    }
  });
});

describe("live search finds what the app's library search finds", () => {
  const html = readFileSync(join(on, "exercises", "index.html"), "utf8");
  // The rows as the page writes them, read back as the script reads them.
  const rows = [...html.matchAll(/<li ([^>]*)><a href="\/exercises\/([^/]+)\/">/g)].map((m) => {
    const attr = (name: string) => decode(m[1]!.match(new RegExp(`data-${name}="([^"]*)"`))?.[1] ?? "");
    const split = (s: string, by: string) => (s ? s.split(by) : []);
    return { slug: m[2]!, row: { name: attr("name"), other: split(attr("other"), "|"), equipment: attr("equipment"), movement: attr("movement"), difficulty: attr("difficulty"), primary: split(attr("primary"), " "), secondary: split(attr("secondary"), " ") } };
  });
  const core = libraryIndex({ own: false }).filter((e) => e.slug && hasPublicPage(e.id));
  const same = (f: Record<string, string>) => {
    const page = rows.filter((r) => matches(r.row, f)).map((r) => r.slug).sort();
    const app = filterLibrary(core, { query: f.query, region: (f.muscle || null) as never, equipment: (f.equipment || null) as never, movement: (f.movement || null) as never, difficulty: (f.difficulty || null) as never }).map((e) => e.slug).sort();
    expect(page, JSON.stringify(f)).toEqual(app as string[]);
  };

  test("the page's searchText is core's", () => {
    const samples = [...core.flatMap((e) => [e.name, ...e.muscleNames]), "Farmer’s carry", "PULL-UP", "pull up", "Café  crème", "T‑bar", "a – b", "  spaced   out  "];
    for (const s of samples) expect(pageSearchText(s)).toBe(searchText(s));
  });

  test("every filter on its own, and with each other", () => {
    for (const r of lib.filters.regions) same({ muscle: r.id });
    for (const q of lib.filters.equipment) same({ equipment: q.id });
    for (const m of lib.filters.movement) same({ movement: m.id });
    for (const d of lib.filters.difficulty) same({ difficulty: d.id });
    for (const r of lib.filters.regions) for (const q of lib.filters.equipment) same({ muscle: r.id, equipment: q.id });
  }, SLOW);

  test("searches: every word of every name, muscles, kit, shorthand, and nothing", () => {
    const words = new Set(core.flatMap((e) => e.name.split(/\s+/)));
    for (const w of [...words, "pull up", "pullup", "Pull-up", "tbar", "farmers", "farmer’s", "glute", "lats", "machine", "hinge", "zzz", "", "  "]) same({ query: w });
    for (const w of ["press", "row", "squat"]) for (const q of lib.filters.equipment) same({ query: w, equipment: q.id });
  }, SLOW);
});

describe("addresses", () => {
  test("slugs are core's pinned slugs and none is retired", () => {
    for (const ex of lib.exercises) {
      expect(EXERCISE_SLUGS[ex.id]).toBe(ex.slug);
      expect(Object.keys(RETIRED_SLUGS)).not.toContain(ex.slug);
    }
    expect(lib.retiredSlugs).toEqual(RETIRED_SLUGS);
  });

  test("a retired slug redirects to the page that replaced it, with and without the slash", () => {
    const redirects = retiredRedirects({ retiredSlugs: { "old-bench": "barbell-bench-press" } });
    expect(redirects).toBe("/exercises/old-bench/  /exercises/barbell-bench-press/  301\n/exercises/old-bench  /exercises/barbell-bench-press/  301");
    const dir = join(temp, "retired");
    const dataDir = join(temp, "retired-data");
    mkdirSync(dataDir, { recursive: true });
    cpSync(join(site, "data", "body.svg"), join(dataDir, "body.svg"));
    writeFileSync(join(dataDir, "exercises.json"), JSON.stringify({ ...lib, retiredSlugs: { "old-bench": "barbell-bench-press" } }));
    build({ outDir: dir, config, log: () => {} });
    buildExercises({ outDir: dir, config, dataDir, log: () => {} });
    const rules = readFileSync(join(dir, "_redirects"), "utf8");
    expect(rules).toStartWith(readFileSync(join(site, "public", "_redirects"), "utf8").trimEnd());
    expect(rules).toContain("/exercises/old-bench/  /exercises/barbell-bench-press/  301");
  }, SLOW);
});

describe("figures, once PR #74's stills are approved", () => {
  const bench = lib.exercises.find((x: { id: string }) => x.id === "bench-press");
  const withFigure = { ...bench, figure: { clip: "bench-press", positions: ["start", "end"] } };

  test("copyFigures brings exactly the approved stills the site shows, and refuses a missing one", () => {
    const from = join(temp, "fake-figures");
    const to = join(temp, "site-figures");
    mkdirSync(from, { recursive: true });
    mkdirSync(to, { recursive: true });
    writeFileSync(join(to, "old-still-male-start-light.webp"), "old");
    const want = figureFiles({ exercises: [withFigure] });
    expect(want).toEqual(["bench-press-male-start-light.webp", "bench-press-male-start-dark.webp", "bench-press-male-end-light.webp", "bench-press-male-end-dark.webp"]);
    expect(() => copyFigures({ exercises: [withFigure] }, from, to)).toThrow(/4 approved stills/);
    // The script checks this before it writes the data files, so a missing still changes nothing.
    expect(() => checkFigures({ exercises: [withFigure] }, from)).toThrow(/4 approved stills/);
    expect(readFileSync(join(site, "scripts", "exercises.ts"), "utf8")).toMatch(/if \(withFigures\) checkFigures\(lib\);\n  mkdirSync\(OUT_DIR/);
    for (const f of [...want, "bench-press-female-start-light.webp"]) writeFileSync(join(from, f), `fake ${f}`);
    expect(copyFigures({ exercises: [withFigure] }, from, to)).toEqual(want);
    expect(readdirSync(to).sort()).toEqual([...want].sort());
    expect(readFileSync(join(to, want[0]!), "utf8")).toBe(`fake ${want[0]}`);
  }, SLOW);

  test("a page with its stills shows them, labelled, light and dark, lazy and sized, then the muscles; without them, nothing", () => {
    const onDisk = new Set(figureFiles({ exercises: [withFigure] }));
    const html = figureHtml(withFigure, onDisk);
    expect(html).toContain('<figure class="figure stills stills-2">');
    expect(html).toContain('<source srcset="/exercises/figures/bench-press-male-start-dark.webp" media="(prefers-color-scheme: dark)">');
    expect(html).toContain('<img src="/exercises/figures/bench-press-male-end-light.webp" alt="Barbell bench press, end position" width="600" height="600" loading="lazy" decoding="async">');
    expect(figureHtml(withFigure, new Set())).toBe("");
    // Only some stills on disk: still nothing, never a broken image.
    expect(figureHtml(withFigure, new Set([...onDisk].slice(0, 3)))).toBe("");
    const withStills = exercisePage(withFigure, lib, config, onDisk);
    expect(withStills).toContain('<div class="exercise-lead">\n<figure class="figure stills stills-2">');
    expect(withStills.indexOf("<figure")).toBeLessThan(withStills.indexOf('<section aria-labelledby="muscles">'));
    const without = exercisePage(withFigure, lib, config, new Set());
    expect(without).not.toContain("<figure");
    expect(without).not.toMatch(/no picture/i);
  });

  test("on main no figure is approved, so the data file has none and the site holds no stills", () => {
    expect(lib.exercises.every((x: { figure: unknown }) => x.figure === null)).toBe(true);
    expect(existsSync(join(site, "data", "figures"))).toBe(false);
  });
});

describe("text from core is escaped", () => {
  test("the breadcrumb, like every other core word, is written as text", () => {
    const bench = lib.exercises.find((x: { id: string }) => x.id === "bench-press");
    const html = exercisePage(bench, { ...lib, words: { ...lib.words, libraryTitle: "<b>Lib & {{stores}}</b>" } }, config);
    expect(html).toContain('<a href="/exercises/">&lt;b&gt;Lib &amp; &#123;&#123;stores&#125;&#125;&lt;/b&gt;</a></nav>');
  });
});
