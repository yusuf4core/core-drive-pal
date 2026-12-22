// A public share link's page and picture: app.4corefuel.com/s/<id> and /s/<id>/picture. Served by the Pages Functions
// in functions/s, the only part of the site that runs on a server, because each link needs its own Open Graph tags.
//
// Both ask the 4Core back end's share-page edge function, the one way to a link: it checks the server switch
// (PUBLIC_SHARE_LINKS) and that the link is live before it answers, and serves the picture from a private bucket. So
// one switch turns every page and picture off, and a deleted or taken-down link's picture stops with its page, within
// the one-minute cache. The page shows only the card picture, a first name, the card's title and the stats that card
// shows, and Join 4Core carrying the sharer's invite link. Anything else shows "This link isn’t working".
// The rules are packages/core/src/share-links.ts; the words match packages/core/languages/en-GB/links.json (a test
// checks). No Node or browser APIs.
import { escapeHtml, layout } from "./layout.mjs";

const ID = /^[A-Za-z0-9]{22}$/;
const IMAGE = /^[A-Za-z0-9]{22}\.jpg$/;
const FRIEND_CODE = /^[A-HJ-NP-Z2-9]{8}$/;
const SIZES = [
  [1080, 1920],
  [1080, 1350],
];
/** The stats each card shows, the same as PUBLIC_LINK_STATS in core: the Summary's, and none on the others. */
const CARD_STATS = {
  summary: ["duration", "volume", "distance", "pace", "sets", "exercises"],
  exercises: [],
  muscles: [],
  perspective: [],
  league: [],
};
const KINDS = { workout: ["summary", "exercises", "muscles", "perspective"], league: ["league"] };
const STATS_MAX = 4;

/** Invisible and direction characters, removed: the same as tidyPublicText in core. */
const INVISIBLE = /[­͏؜ᅟᅠ឴឵᠎​-‏‪-‮⁠-⁯ㅤ︀-️﻿ﾠ]/g;
const CONTROL = /[\u0000-\u001f\u007f-\u009f<>]/g;

/** One line of plain text, as tidyPublicText in core: checked again here, whatever the back end sends. */
export const tidy = (x, max) =>
  typeof x === "string"
    ? x
        .replace(INVISIBLE, "")
        .replace(CONTROL, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max)
    : "";

export const REPORT_EMAIL = "support@4corenutrition.com";

/** The page's words, the same as sharePageWords in packages/core/src/share-links.ts. */
export function pageWords(name, cardTitle = "") {
  const card = tidy(cardTitle, 80);
  const alt = name ? `${name}’s 4Core card` : "A 4Core card";
  return {
    title: name ? `Train with ${name} on 4Core` : "Train on 4Core",
    description: name ? `${name} trains on 4Core. Join free and train together.` : "Join 4Core free and train together.",
    what: "4Core is a free app for training plans, workouts and sessions with friends.",
    join: "Join 4Core",
    alt: card ? `${alt}: ${card}` : alt,
    report: "Report this page:",
    reportEmail: REPORT_EMAIL,
    removedTitle: "This link isn’t working",
    removedBody: "It may have been deleted, or the address may be wrong.",
    unavailableTitle: "This page isn’t available right now",
    unavailableBody: "Try again in a moment.",
  };
}

/** Report this page: an email to support with the link id in the subject (shareReportHref in core). No form. */
export const reportHref = (id) => `mailto:${REPORT_EMAIL}?subject=${encodeURIComponent(`Report public page ${ID.test(id) ? id : ""}`)}`;

/** A link from the back end as the page shows it, or null. Only these fields, and only the stats its card shows. */
export function linkView(row) {
  if (!row || typeof row.image_path !== "string" || !IMAGE.test(row.image_path)) return null;
  if (!(KINDS[row.kind] ?? []).includes(row.card)) return null;
  const width = Number(row.width);
  const height = Number(row.height);
  if (!SIZES.some(([w, h]) => w === width && h === height)) return null;
  const allowed = CARD_STATS[row.card] ?? [];
  const seen = new Set();
  const stats = (Array.isArray(row.stats) ? row.stats : [])
    .filter((s) => s && allowed.includes(s.id) && !seen.has(s.id) && seen.add(s.id))
    .map((s) => ({ label: tidy(s.label, 24), value: tidy(s.value, 24) }))
    .filter((s) => s.label && s.value)
    .slice(0, STATS_MAX);
  return {
    name: tidy(row.first_name, 20).split(" ")[0] || null,
    friendCode: typeof row.friend_code === "string" && FRIEND_CODE.test(row.friend_code) ? row.friend_code : null,
    title: tidy(row.title, 80),
    stats,
    width,
    height,
  };
}

/** The picture's address: through this site, never the back end's storage. */
export const picturePath = (id) => `/s/${id}/picture`;

/** The page for a live link. */
export function sharePage(view, { id, config }) {
  const words = pageWords(view.name, view.title);
  const image = `${config.origin}${picturePath(id)}`;
  const url = `${config.origin}/s/${id}`;
  const join = view.friendCode ? `/invite/${view.friendCode}` : "/";
  const e = escapeHtml;
  const head = [
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="4Core">`,
    `<meta property="og:title" content="${e(words.title)}">`,
    `<meta property="og:description" content="${e(words.description)}">`,
    `<meta property="og:url" content="${e(url)}">`,
    `<meta property="og:image" content="${e(image)}">`,
    `<meta property="og:image:type" content="image/jpeg">`,
    `<meta property="og:image:width" content="${view.width}">`,
    `<meta property="og:image:height" content="${view.height}">`,
    `<meta property="og:image:alt" content="${e(words.alt)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${e(words.title)}">`,
    `<meta name="twitter:description" content="${e(words.description)}">`,
    `<meta name="twitter:image" content="${e(image)}">`,
    `<meta name="twitter:image:alt" content="${e(words.alt)}">`,
  ].join("\n");
  const stats = view.stats.length
    ? `<dl class="share-stats">${view.stats.map((s) => `<div><dt>${e(s.label)}</dt><dd>${e(s.value)}</dd></div>`).join("")}</dl>`
    : "";
  const html = `{{logohome}}
<h1>${e(words.title)}</h1>
<figure class="share-card"><img src="${e(picturePath(id))}" alt="${e(words.alt)}" width="${view.width}" height="${view.height}"></figure>
${view.title ? `<p class="lede">${e(view.title)}</p>\n` : ""}${stats}
<a class="button" href="${e(join)}">${e(words.join)}</a>
<p class="share-what">${e(words.what)}</p>
{{stores}}
<p class="share-report">${e(words.report)} <a href="${e(reportHref(id))}">${e(words.reportEmail)}</a></p>`;
  return layout({ title: e(words.title), description: e(words.description), robots: "noindex", banner: "app", bodyClass: "hero share", head, html }, config);
}

/**
 * The page for a deleted, taken-down, switched-off or unknown link ("This link isn’t working"), or (`unavailable`)
 * one that could not be read. Says nothing about whose it was or why.
 */
export function removedPage(config, { unavailable = false } = {}) {
  const words = pageWords(null);
  const title = unavailable ? words.unavailableTitle : words.removedTitle;
  const body = unavailable ? words.unavailableBody : words.removedBody;
  const html = `{{logo}}
<h1>${title}</h1>
<p class="lede">${body}</p>
<a class="button" href="/">${words.join}</a>
{{stores}}`;
  return layout({ title: `${title} | 4Core`, description: body, robots: "noindex", bodyClass: "hero", html }, config);
}

/**
 * The page's content security policy: no script at all, and styles, fonts, icons and the card picture from this site
 * only. No forms, no framing, no base changes.
 */
export const SHARE_POLICY = "default-src 'none'; img-src 'self'; style-src 'self'; font-src 'self'; script-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

/** Every share page's headers. Pages Functions do not get the ones in public/_headers. */
export const SHARE_HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "X-Robots-Tag": "noindex, nofollow",
  // A deleted link, and its picture, stop showing within a minute.
  "Cache-Control": "public, max-age=60",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Content-Security-Policy": SHARE_POLICY,
};

const PICTURE_HEADERS = {
  "Content-Type": "image/jpeg",
  "X-Robots-Tag": "noindex, nofollow",
  "Cache-Control": "public, max-age=60",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "cross-origin",
};

/**
 * Asks the share-page edge function. `env` holds SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (Cloudflare Pages
 * settings, not secret). Returns the Response, or null when the back end could not be reached.
 */
async function ask(env, id, picture, fetchImpl) {
  const base = env?.SUPABASE_URL;
  const key = env?.SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key) {
    console.error("Share links need SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in the Pages settings.");
    return null;
  }
  try {
    return await fetchImpl(`${base.replace(/\/+$/, "")}/functions/v1/share-page?id=${id}${picture ? "&picture=1" : ""}`, {
      method: "GET",
      headers: { apikey: key, Accept: picture ? "image/jpeg" : "application/json" },
    });
  } catch (error) {
    console.error("Could not reach share-page", error);
    return null;
  }
}

/** Answers GET /s/<id>. `fetchImpl` is the fetch to use, so the tests need no network. */
export async function respond({ id, env, config, fetchImpl = fetch }) {
  const removed = (status) =>
    new Response(removedPage(config, { unavailable: status === 503 }), { status, headers: { ...SHARE_HEADERS, ...(status === 503 ? { "Cache-Control": "no-store" } : {}) } });
  if (typeof id !== "string" || !ID.test(id)) return removed(404);
  const res = await ask(env, id, false, fetchImpl);
  if (!res) return removed(503);
  if (res.status === 404) return removed(404);
  let body;
  try {
    if (!res.ok) throw new Error(`share-page answered ${res.status}`);
    body = await res.json();
  } catch (error) {
    console.error("Could not read a share link", error);
    return removed(503);
  }
  const view = body?.ok === true ? linkView(body.link) : null;
  if (!view) return removed(404);
  return new Response(sharePage(view, { id, config }), { status: 200, headers: SHARE_HEADERS });
}

/** Answers GET /s/<id>/picture: the card's JPEG while the link is live, or 404. */
export async function respondPicture({ id, env, fetchImpl = fetch }) {
  const none = (status) => new Response(null, { status, headers: { ...PICTURE_HEADERS, "Content-Type": "text/plain", ...(status === 503 ? { "Cache-Control": "no-store" } : {}) } });
  if (typeof id !== "string" || !ID.test(id)) return none(404);
  const res = await ask(env, id, true, fetchImpl);
  if (!res) return none(503);
  if (res.status === 404) return none(404);
  if (!res.ok || !(res.headers.get("Content-Type") ?? "").startsWith("image/jpeg")) return none(503);
  return new Response(res.body, { status: 200, headers: PICTURE_HEADERS });
}
