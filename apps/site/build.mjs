// Builds app.4corefuel.com: plain HTML, no framework. Cloudflare Pages runs `node build.mjs` in
// apps/site and serves dist. Node only, no packages.
//
// public/       copied as is: fonts, icons, styles.css, _headers, _redirects.
// pages/*.html  one file per page: the page's own HTML, wrapped in the shared layout below.
// site.config.json  app IDs and store links. The link files in /.well-known are written from it.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

export function readConfig() {
  return JSON.parse(readFileSync(join(here, "site.config.json"), "utf8"));
}

export function appStoreUrl(config) {
  return config.appStoreId ? `https://apps.apple.com/app/id${config.appStoreId}` : null;
}

export function playStoreUrl(config) {
  return config.playStoreLive ? `https://play.google.com/store/apps/details?id=${config.androidPackage}` : null;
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

const APPLE_ICON = `<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.7-1-2.7-4.1zM13.9 4.9c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.3 2-1.1 3.1 1.1.1 2.3-.6 3.1-1.5z"/></svg>`;
const PLAY_ICON = `<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M4 2.6c-.3.3-.5.8-.5 1.4v16c0 .6.2 1.1.5 1.4L13.2 12 4 2.6zm10.4 10.6 2.6 2.6-11.4 6.5 8.8-9.1zm0-2.4L5.6 1.7 17 8.2l-2.6 2.6zm3.9-1.8 3 1.7c.9.5.9 1.4 0 1.9l-3 1.7-2.8-2.7 2.8-2.6z"/></svg>`;

function storeButton({ url, icon, small, name }) {
  const inner = `${icon}<span><small>${url ? small : "Coming soon to"}</small>${name}</span>`;
  return url ? `<a class="store" href="${url}">${inner}</a>` : `<span class="store store-soon" aria-disabled="true">${inner}</span>`;
}

export function storeButtons(config) {
  return `<div class="stores">
      ${storeButton({ url: appStoreUrl(config), icon: APPLE_ICON, small: "Download on the", name: "App Store" })}
      ${storeButton({ url: playStoreUrl(config), icon: PLAY_ICON, small: "Get it on", name: "Google Play" })}
    </div>`;
}

const MARK = `<svg class="mark" aria-hidden="true" viewBox="0 0 840 820"><path fill="currentColor" d="M619 722L744 628L746 627L747 625L752 597L757 570L757 568L756 567L653 645L550 723L549 723L549 722L579 544L610 366L608 364L607 363L545 410L482 456L470 466L458 475L458 477L458 478L494 478L530 478L530 480L529 482L521 531L512 580L511 581L511 582L327 582L144 582L144 581L144 580L451 350L757 119L758 119L758 120L727 299L696 477L696 478L696 478L735 478L774 478L777 459L780 440L780 439L780 438L762 438L745 438L745 436L745 434L780 229L816 24L816 24L815 24L421 321L26 618L25 619L24 621L25 622L25 624L275 624L524 624L524 627L523 630L508 721L492 812L491 815L491 818L492 817L494 817L619 722Z"/></svg>`;

/** Reads the settings at the top of a page file: <!-- key: value --> lines. */
export function pageMeta(source) {
  const meta = {};
  for (const match of source.matchAll(/^<!--\s*([a-z]+):\s*(.*?)\s*-->\s*$/gm)) meta[match[1]] = match[2];
  return { meta, body: source.replace(/^<!--\s*[a-z]+:.*?-->\s*\n/gm, "").trim() };
}

export function renderPage(source, config) {
  const { meta, body } = pageMeta(source);
  const noindex = meta.robots === "noindex";
  const banner = meta.banner === "app" && config.appStoreId ? `\n<meta name="apple-itunes-app" content="app-id=${config.appStoreId}">` : "";
  const html = body.replaceAll("{{mark}}", MARK).replaceAll("{{stores}}", storeButtons(config));
  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${meta.title}</title>
<meta name="description" content="${meta.description ?? ""}">${noindex ? `\n<meta name="robots" content="noindex, nofollow">` : ""}${banner}
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#f5f5f5" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0a0a0a" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.png" sizes="64x64" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/Saira_700Bold.ttf" as="font" type="font/ttf" crossorigin>
<link rel="stylesheet" href="/styles.css">
</head>
<body class="${meta.layout ?? "page"}">
<main>
${html}
</main>
<footer>
  <nav aria-label="Legal"><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/delete-account">Delete your account</a></nav>
</footer>
</body>
</html>
`;
}

export function build({ outDir = join(here, "dist"), config = readConfig(), log = console.log } = {}) {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(join(outDir, ".well-known"), { recursive: true });
  cpSync(join(here, "public"), outDir, { recursive: true });
  const pages = readdirSync(join(here, "pages")).filter((f) => f.endsWith(".html"));
  for (const file of pages) writeFileSync(join(outDir, file), renderPage(readFileSync(join(here, "pages", file), "utf8"), config));
  writeFileSync(join(outDir, ".well-known", "apple-app-site-association"), `${JSON.stringify(appleAppSiteAssociation(config), null, 2)}\n`);
  writeFileSync(join(outDir, ".well-known", "assetlinks.json"), `${JSON.stringify(assetLinks(config), null, 2)}\n`);
  if (!config.appleTeamId) log("Warning: appleTeamId is not set in site.config.json, so links will not open the iOS app.");
  if (config.androidSha256CertFingerprints.length === 0) log("Warning: androidSha256CertFingerprints is empty, so links will not open the Android app.");
  if (!config.appStoreId) log("App Store button shows Coming soon: appStoreId is not set.");
  if (!config.playStoreLive) log("Google Play button shows Coming soon: playStoreLive is false.");
  log(`Built ${pages.length} pages into ${outDir}`);
  return outDir;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (!existsSync(join(here, "pages"))) throw new Error("Run from apps/site");
  build();
}
