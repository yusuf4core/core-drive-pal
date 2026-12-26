// The page layout for app.4corefuel.com, shared by the build (build.mjs, every page in pages/) and the share link
// pages (share-page.mjs, served by the Pages Function in functions/s). No Node or browser APIs: it runs in both.
export function appStoreUrl(config) {
  return config.appStoreId ? `https://apps.apple.com/app/id${config.appStoreId}` : null;
}

export function playStoreUrl(config) {
  return config.playStoreLive ? `https://play.google.com/store/apps/details?id=${config.androidPackage}` : null;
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

/** The 4Core wordmark, black on light and white on dark. Same files as the app's share cards. */
const LOGO = `<picture class="logo"><source srcset="/logo-white.png" media="(prefers-color-scheme: dark)"><img src="/logo-black.png" alt="4Core" width="800" height="222"></picture>`;

/** Reads the settings at the top of a page file: <!-- key: value --> lines. */
export function pageMeta(source) {
  const meta = {};
  for (const match of source.matchAll(/^<!--\s*([a-z]+):\s*(.*?)\s*-->\s*$/gm)) meta[match[1]] = match[2];
  return { meta, body: source.replace(/^<!--\s*[a-z]+:.*?-->\s*\n/gm, "").trim() };
}

/**
 * Fills a page's placeholders: {{logo}}, {{logohome}} and {{stores}}, in one pass, so nothing put in is read again.
 * Text from members never matches: escapeHtml writes its braces as entities.
 */
export function fill(body, config) {
  const parts = { logohome: `<a class="home" href="/" aria-label="4Core home">${LOGO}</a>`, logo: LOGO, stores: storeButtons(config) };
  return body.replace(/\{\{(logohome|logo|stores)\}\}/g, (_, name) => parts[name]);
}

/** Text for HTML, in an element or an attribute. Braces too, so member text can never be a layout placeholder. */
export const escapeHtml = (text) =>
  String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
    .replaceAll("{", "&#123;")
    .replaceAll("}", "&#125;");

/**
 * The shared layout around a page's own HTML. `title` and `description` are written as they are: escape anything
 * that did not come from this repository. `head` is extra tags for the head (a share page's Open Graph tags).
 */
export function layout({ title, description = "", robots, banner, bodyClass = "page", head = "", top = "", html }, config) {
  const noindex = robots === "noindex";
  // Extra footer links (the exercise library, while its switch is on). None: the footer is as it always was.
  const links = config.footerLinks ?? [];
  const footerNav = links.length
    ? `<nav aria-label="Site">${links.map((l) => `<a href="${l.href}">${escapeHtml(l.label)}</a>`).join("")}<a href="/help">Help</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/delete-account">Delete your account</a></nav>`
    : `<nav aria-label="Legal"><a href="/help">Help</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/delete-account">Delete your account</a></nav>`;
  const appBanner = banner === "app" && config.appStoreId ? `\n<meta name="apple-itunes-app" content="app-id=${config.appStoreId}">` : "";
  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${description}">${noindex ? `\n<meta name="robots" content="noindex, nofollow">` : ""}${appBanner}${head ? `\n${head}` : ""}
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#f5f5f5" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0a0a0a" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.png" sizes="64x64" type="image/png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/Saira_700Bold.ttf" as="font" type="font/ttf" crossorigin>
<link rel="stylesheet" href="/styles.css">
</head>
<body class="${bodyClass}">${top ? `\n${fill(top, config)}` : ""}
<main>
${fill(html, config)}
</main>
<footer>
  ${footerNav}
</footer>
</body>
</html>
`;
}

export function renderPage(source, config) {
  const { meta, body } = pageMeta(source);
  return layout({ title: meta.title, description: meta.description ?? "", robots: meta.robots, banner: meta.banner, bodyClass: meta.layout ?? "page", html: body }, config);
}
