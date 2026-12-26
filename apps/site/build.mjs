// Builds app.4corefuel.com: plain HTML, no framework. Cloudflare Pages runs `node build.mjs` in
// apps/site and serves dist. Node only, no packages.
//
// public/       copied as is: fonts, icons, styles.css, _headers, _redirects.
// pages/*.html  one file per page: the page's own HTML, wrapped in the shared layout (layout.mjs).
// site.config.json  app IDs and store links. The link files in /.well-known are written from it. With
//                   "exerciseLibrary": true it also writes the exercise library (exercise-pages.mjs, from data/).
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildExercises, readLibrary } from "./exercise-pages.mjs";
import { renderPage } from "./layout.mjs";

export { appStoreUrl, escapeHtml, layout, pageMeta, playStoreUrl, renderPage, storeButtons } from "./layout.mjs";

const here = dirname(fileURLToPath(import.meta.url));

export function readConfig() {
  return JSON.parse(readFileSync(join(here, "site.config.json"), "utf8"));
}

/** iOS universal links. Without a team ID there is nothing for iOS to match, so no details. */
export function appleAppSiteAssociation(config) {
  const details = config.appleTeamId
    ? [{ appIDs: [`${config.appleTeamId}.${config.iosBundleId}`], components: config.linkPaths.map((path) => ({ "/": `${path}/*` })) }]
    : [];
  return { applinks: { details } };
}

/** Android app links. Each fingerprint is the SHA-256 of a signing certificate (Play app signing, upload key). */
export function assetLinks(config) {
  if (config.androidSha256CertFingerprints.length === 0) return [];
  return [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: { namespace: "android_app", package_name: config.androidPackage, sha256_cert_fingerprints: config.androidSha256CertFingerprints },
    },
  ];
}

/**
 * Every table with two or more columns stacks as cards on a phone: each cell gets its column heading as data-label (shown
 * above the value by styles.css) and the table gets class="stack". Two columns cannot both fit at 200% text on a phone, so they stack too.
 */
export function labelTables(html) {
  return html.replace(/<table>([\s\S]*?)<\/table>/g, (whole, inner) => {
    const heads = [...inner.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((m) => m[1].replace(/<[^>]+>/g, "").trim());
    if (heads.length < 2) return whole;
    const rows = inner.replace(/<tr>([\s\S]*?)<\/tr>/g, (row, cells) => {
      let i = 0;
      return `<tr>${cells.replace(/<td>/g, () => `<td data-label="${heads[i++] ?? ""}">`)}</tr>`;
    });
    return `<table class="stack">${rows}</table>`;
  });
}

export function build({ outDir = join(here, "dist"), config: settings = readConfig(), log = console.log } = {}) {
  // On, every page's footer also links to the library. Off, the settings are used as they are.
  const config = settings.exerciseLibrary === true ? { ...settings, footerLinks: [{ href: "/exercises/", label: readLibrary().words.libraryTitle }] } : settings;
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(join(outDir, ".well-known"), { recursive: true });
  cpSync(join(here, "public"), outDir, { recursive: true });
  const pages = readdirSync(join(here, "pages")).filter((f) => f.endsWith(".html"));
  for (const file of pages) writeFileSync(join(outDir, file), renderPage(labelTables(readFileSync(join(here, "pages", file), "utf8")), config));
  writeFileSync(join(outDir, ".well-known", "apple-app-site-association"), `${JSON.stringify(appleAppSiteAssociation(config), null, 2)}\n`);
  writeFileSync(join(outDir, ".well-known", "assetlinks.json"), `${JSON.stringify(assetLinks(config), null, 2)}\n`);
  if (!config.appleTeamId) log("Warning: appleTeamId is not set in site.config.json, so links will not open the iOS app.");
  if (config.androidSha256CertFingerprints.length === 0) log("Warning: androidSha256CertFingerprints is empty, so links will not open the Android app.");
  if (!config.appStoreId) log("App Store button shows Coming soon: appStoreId is not set.");
  if (!config.playStoreLive) log("Google Play button shows Coming soon: playStoreLive is false.");
  // Off: nothing of the exercise library is written, so the site is exactly as before.
  if (config.exerciseLibrary === true) buildExercises({ outDir, config, log });
  log(`Built ${pages.length} pages into ${outDir}`);
  return outDir;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (!existsSync(join(here, "pages"))) throw new Error("Run from apps/site");
  build();
}
