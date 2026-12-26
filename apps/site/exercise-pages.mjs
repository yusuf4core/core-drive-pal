// The public exercise library (/exercises/ and /exercises/<slug>/), written by build.mjs only while
// site.config.json has "exerciseLibrary": true. Every exercise word, heading and label comes from data/exercises.json,
// which scripts/exercises.ts writes from packages/core (siteLibrary), so web and app never differ. This file reads only
// apps/site: Cloudflare Pages builds with root apps/site and nothing else. Node only, no packages.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { escapeHtml, layout } from "./layout.mjs";

const here = dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = join(here, "data");
const ASSETS = join(here, "exercise-assets");

/** The few words only the website has. Every word the app also shows comes from the data file. */
export const SITE_WORDS = {
  indexTitle: "Exercise library | 4Core",
  indexDescription: "Exercises from the 4Core app, with the muscles each one works, cues and common mistakes. Search by name, or filter by muscle and equipment.",
  indexLede: "The muscles each exercise works, with cues and common mistakes.",
  getTheApp: "Get the app",
  getTheAppLine: "Log your sets and follow a training plan made for you.",
};

/** The figure box's size in CSS pixels: the stills are drawn into it, never stretched. */
const FIGURE_BOX = 600;

export function readLibrary(dir = DATA_DIR) {
  const lib = JSON.parse(readFileSync(join(dir, "exercises.json"), "utf8"));
  if (lib.version !== 1) throw new Error(`data/exercises.json is version ${lib.version}; this build reads version 1. Run bun run site:exercises.`);
  return lib;
}

export const exercisePath = (slug) => `/exercises/${slug}/`;
const e = escapeHtml;

/** Open Graph and a canonical link, so search engines and link previews show the page as it is. */
function headTags({ config, path, title, description }) {
  const url = `${config.origin}${path}`;
  return [
    `<link rel="canonical" href="${url}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${e(config.appName)}">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${config.origin}/icon-512.png">`,
    `<meta name="twitter:card" content="summary">`,
    `<link rel="stylesheet" href="/exercises/exercises.css">`,
  ].join("\n");
}

function getTheApp() {
  return `<section class="get" id="get-the-app" aria-labelledby="get-the-app-heading">
  <h2 id="get-the-app-heading">${SITE_WORDS.getTheApp}</h2>
  <p>${SITE_WORDS.getTheAppLine}</p>
  {{stores}}
</section>`;
}

/** The banner, outside <main> so it is its own landmark. */
const header = `<header class="top">
  {{logohome}}
  <a class="get-link" href="#get-the-app">${SITE_WORDS.getTheApp}</a>
</header>`;
const crumb = (text) => `<nav class="crumb" aria-label="Breadcrumb"><a href="/exercises/">${e(text)}</a></nav>`;

// ---------------------------------------------------------------- The index page

function indexRow(entry) {
  const data = {
    name: entry.search.name,
    other: entry.search.other.join("|"),
    equipment: entry.equipment.id,
    movement: entry.movement.id,
    difficulty: entry.difficulty.id,
    primary: entry.primaryRegions.join(" "),
    secondary: entry.secondaryRegions.join(" "),
  };
  const attrs = Object.entries(data).map(([k, v]) => `data-${k}="${e(v)}"`).join(" ");
  return `<li ${attrs}><a href="${exercisePath(entry.slug)}"><span class="row-name">${e(entry.displayName)}</span><span class="row-meta">${e(entry.muscles.join(", ") || "")}</span><span class="row-kit">${e(entry.equipment.label)}</span></a></li>`;
}

function select(id, label, all, choices) {
  return `<div class="field"><label for="${id}">${e(label)}</label><select id="${id}" name="${id}"><option value="">${e(all)}</option>${choices.map((c) => `<option value="${e(c.id)}">${e(c.label)}</option>`).join("")}</select></div>`;
}

export function indexPage(lib, config) {
  const w = lib.words;
  const groups = lib.filters.movement
    .map((m) => ({ m, entries: lib.index.filter((x) => x.movement.id === m.id) }))
    .filter((g) => g.entries.length)
    .map(
      ({ m, entries }) => `<section class="group" aria-labelledby="group-${m.id}">
  <h2 id="group-${m.id}">${e(m.label)}</h2>
  <ul class="rows">
    ${entries.map(indexRow).join("\n    ")}
  </ul>
</section>`,
    )
    .join("\n");
  const html = `<h1>${e(w.libraryTitle)}</h1>
<p class="lede">${SITE_WORDS.indexLede}</p>
<form class="finder" role="search" aria-label="${e(w.libraryTitle)}" hidden>
  <div class="field search"><label for="q">${e(w.search)}</label><input id="q" name="q" type="search" placeholder="${e(w.searchHint)}" autocomplete="off" spellcheck="false"></div>
  <div class="filters">
    ${select("muscle", w.filters.muscle, w.all, lib.filters.regions)}
    ${select("equipment", w.filters.equipment, w.all, lib.filters.equipment)}
    ${select("movement", w.filters.movement, w.all, lib.filters.movement)}
    ${select("difficulty", w.filters.difficulty, w.all, lib.filters.difficulty)}
  </div>
</form>
<div class="status">
  <p class="count" id="count" role="status" aria-live="polite">${e(w.counts[lib.index.length])}</p>
  <button class="clear" id="clear" type="button" hidden>${e(w.clear)}</button>
</div>
<div id="results">
${groups}
</div>
<script type="application/json" id="library-words">${JSON.stringify({ counts: w.counts, nothing: w.nothing }).replaceAll("<", "\\u003c")}</script>
<script type="module" src="/exercises/library.js"></script>
${getTheApp()}`;
  return layout(
    { title: SITE_WORDS.indexTitle, description: SITE_WORDS.indexDescription, bodyClass: "page library", top: header, head: headTags({ config, path: "/exercises/", title: SITE_WORDS.indexTitle, description: SITE_WORDS.indexDescription }), html },
    config,
  );
}

// ---------------------------------------------------------------- One exercise

/**
 * The figure: the approved stills (light and dark), once every one is on disk. Otherwise nothing at all: no empty box,
 * no "no picture" line and never a broken image. The muscles then lead the page.
 */
export function figureHtml(ex, figuresOnDisk) {
  const stills = ex.figure
    ? ex.figure.positions.map((p) => ({ p, light: `${ex.figure.clip}-male-${p}-light.webp`, dark: `${ex.figure.clip}-male-${p}-dark.webp` }))
    : [];
  const ready = stills.length >= 2 && stills.every((s) => figuresOnDisk.has(s.light) && figuresOnDisk.has(s.dark));
  if (!ready) return "";
  const pictures = stills
    .map(
      (s, i) =>
        `<picture style="--i:${i}"><source srcset="/exercises/figures/${s.dark}" media="(prefers-color-scheme: dark)"><img src="/exercises/figures/${s.light}" alt="${e(ex.spoken.figure[s.p])}" width="${FIGURE_BOX}" height="${FIGURE_BOX}" loading="lazy" decoding="async"></picture>`,
    )
    .join("");
  return `<figure class="figure stills stills-${stills.length}">${pictures}</figure>`;
}

/**
 * The small muscle map: the app's body diagram with the main and helping muscles lit. Hidden from screen readers: the
 * muscle names are written out just above it, so they are heard once.
 */
export function mapHtml(ex) {
  const lit = ex.map.map((m) => `--${m.side}-${m.part}:var(--map-${m.level})`).join(";");
  return `<div class="map" aria-hidden="true" style="${lit}"><svg viewBox="0 0 724 1448" aria-hidden="true" focusable="false"><use href="/exercises/body.svg#front"/></svg><svg viewBox="0 0 724 1448" aria-hidden="true" focusable="false"><use href="/exercises/body.svg#back"/></svg></div>`;
}

/** An alternative's name as its own page shows it (“Row for distance”), so two with one name read apart. */
const shownName = (lib, a) => lib.exercises.find((x) => x.slug === a.slug)?.displayName ?? a.name;

const list = (items, tag = "ul") => `<${tag}>${items.map((x) => `<li>${e(x)}</li>`).join("")}</${tag}>`;
const section = (id, heading, body) => `<section aria-labelledby="${id}"><h2 id="${id}">${e(heading)}</h2>${body}</section>`;

export function exercisePage(ex, lib, config, figuresOnDisk = new Set()) {
  const h = ex.headings;
  const w = lib.words;
  const facts = [
    [w.filters.equipment, ex.equipment.label],
    [w.filters.difficulty, ex.difficulty.label],
    [w.filters.movement, ex.movement.label],
  ];
  const parts = [
    h.beforeYouStart && ex.safety ? section("before-you-start", h.beforeYouStart, `<p class="safety">${e(ex.safety)}</p>`) : "",
    h.howToDoIt && ex.steps.length ? section("how-to-do-it", h.howToDoIt, list(ex.steps, "ol")) : "",
    ex.cues.length ? section("cues", h.cues, `${list(ex.cues)}${h.generalCuesNote ? `<p class="note">${e(h.generalCuesNote)}</p>` : ""}`) : "",
    ex.mistakes.length ? section("common-mistakes", h.commonMistakes, list(ex.mistakes)) : "",
    ex.alternatives.length ? section("alternatives", w.alternatives, `<ul class="alts">${ex.alternatives.map((a) => `<li><a href="${exercisePath(a.slug)}">${e(shownName(lib, a))}</a></li>`).join("")}</ul>`) : "",
  ].filter(Boolean);
  const muscles = section(
    "muscles",
    h.musclesWorked,
    `<p class="muscles-main"><span class="swatch swatch-primary" aria-hidden="true"></span>${e(ex.muscleLines.primary)}</p>${ex.muscleLines.also ? `<p class="muscles-also"><span class="swatch swatch-secondary" aria-hidden="true"></span>${e(ex.muscleLines.also)}</p>` : ""}${mapHtml(ex)}`,
  );
  // The lead column: the figure when there is one, then the muscles. With no figure the muscles lead.
  const html = `${crumb(w.libraryTitle)}
<article class="exercise">
<div class="exercise-head">
<h1>${e(ex.displayName)}</h1>
<dl class="facts">${facts.map(([k, v]) => `<div><dt>${e(k)}</dt><dd>${e(v)}</dd></div>`).join("")}</dl>
</div>
<div class="exercise-lead">
${[figureHtml(ex, figuresOnDisk), muscles].filter(Boolean).join("\n")}
</div>
<div class="exercise-body">
${parts.join("\n")}
</div>
</article>
${getTheApp()}`;
  return layout(
    { title: e(ex.seo.title), description: e(ex.seo.description), bodyClass: "page library library-exercise", top: header, head: headTags({ config, path: exercisePath(ex.slug), title: e(ex.seo.title), description: e(ex.seo.description) }), html },
    config,
  );
}

// ---------------------------------------------------------------- Search engines and old addresses

export function sitemap(lib, config) {
  const urls = ["/exercises/", ...lib.exercises.map((x) => exercisePath(x.slug))];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${config.origin}${u}</loc></url>`).join("\n")}
</urlset>
`;
}

/** A retired slug's old address goes to its new page, with and without the final slash. */
export function retiredRedirects(lib) {
  return Object.entries(lib.retiredSlugs)
    .flatMap(([from, to]) => [`/exercises/${from}/  /exercises/${to}/  301`, `/exercises/${from}  /exercises/${to}/  301`])
    .join("\n");
}

/** The map's colours from the data file (the app's), then the hand-written styles. */
export function stylesheet(lib) {
  const c = lib.mapColours;
  const vars = (s) => `--map-primary: ${s.primary}; --map-secondary: ${s.secondary}; --map-empty: ${s.empty}; --map-surface: ${s.surface};`;
  return `/* Written by build.mjs: the muscle map's colours come from packages/core (muscle-colours.ts) through data/exercises.json. */
:root { ${vars(c.light)} }
@media (prefers-color-scheme: dark) { :root { ${vars(c.dark)} } }
${readFileSync(join(ASSETS, "exercises.css"), "utf8")}`;
}

/** Writes every exercise page, the index, the shared files, the sitemap, and the robots and redirect lines. */
export function buildExercises({ outDir, config, dataDir = DATA_DIR, log = console.log }) {
  const lib = readLibrary(dataDir);
  const figuresDir = join(dataDir, "figures");
  const figuresOnDisk = new Set(existsSync(figuresDir) ? readdirSync(figuresDir).filter((f) => f.endsWith(".webp")) : []);
  const dir = join(outDir, "exercises");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.html"), indexPage(lib, config));
  let placeholders = 0;
  for (const ex of lib.exercises) {
    mkdirSync(join(dir, ex.slug), { recursive: true });
    const html = exercisePage(ex, lib, config, figuresOnDisk);
    if (ex.figure && !html.includes('class="figure stills')) placeholders++;
    writeFileSync(join(dir, ex.slug, "index.html"), html);
  }
  if (placeholders) log(`Warning: ${placeholders} exercises have approved figures but no stills in data/figures. Run bun run site:exercises -- --figures.`);
  cpSync(join(dataDir, "body.svg"), join(dir, "body.svg"));
  cpSync(join(ASSETS, "library.js"), join(dir, "library.js"));
  writeFileSync(join(dir, "exercises.css"), stylesheet(lib));
  if (figuresOnDisk.size) cpSync(figuresDir, join(dir, "figures"), { recursive: true });
  writeFileSync(join(outDir, "sitemap.xml"), sitemap(lib, config));
  writeFileSync(join(outDir, "robots.txt"), `${readFileSync(join(outDir, "robots.txt"), "utf8").trimEnd()}\nSitemap: ${config.origin}/sitemap.xml\n`);
  const redirects = retiredRedirects(lib);
  if (redirects) writeFileSync(join(outDir, "_redirects"), `${readFileSync(join(outDir, "_redirects"), "utf8").trimEnd()}\n# Retired exercise addresses go to the page that replaced them.\n${redirects}\n`);
  log(`Built the exercise library: ${lib.exercises.length} exercise pages and the index.`);
  return lib;
}
