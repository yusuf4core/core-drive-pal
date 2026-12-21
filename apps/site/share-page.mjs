// A public share link's page: app.4corefuel.com/s/<id>. Served by the Pages Function in functions/s/[id].js, which
// is the only part of the site that runs on a server, because each link needs its own Open Graph tags for previews.
//
// It asks the 4Core back end for the link through one narrow database function (public_share_link), with the
// publishable key, and shows only what that returns: the card picture, a first name, the card's title and stats, and
// Join 4Core carrying the sharer's invite link. A deleted or unknown link shows "This link has been removed".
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

/** The page's words, the same as sharePageWords in packages/core/src/share-links.ts. */
export function pageWords(name) {
  return {
    title: name ? `Train with ${name} on 4Core` : "Train on 4Core",
    description: name ? `${name} trains with 4Core. Join free and train together.` : "Join 4Core free and train together.",
    join: "Join 4Core",
    alt: name ? `${name}’s 4Core card` : "A 4Core card",
    removedTitle: "This link has been removed",
    removedBody: "The person who shared it has taken it down.",
    unavailableTitle: "This page isn’t available right now",
    unavailableBody: "Try again in a moment.",
  };
}

const tidy = (x, max) =>
  typeof x === "string"
    ? x
        .replace(/[\u0000-\u001f\u007f<>]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max)
    : "";

/** A row from public_share_link as the page shows it, or null. Only these fields, whatever else arrives. */
export function linkView(row) {
  if (!row || typeof row.image_path !== "string" || !IMAGE.test(row.image_path)) return null;
  const width = Number(row.width);
  const height = Number(row.height);
  if (!SIZES.some(([w, h]) => w === width && h === height)) return null;
  const stats = (Array.isArray(row.stats) ? row.stats : [])
    .map((s) => ({ label: tidy(s?.label, 24), value: tidy(s?.value, 24) }))
    .filter((s) => s.label && s.value)
    .slice(0, 6);
  return {
    name: tidy(row.first_name, 20).split(" ")[0] || null,
    friendCode: typeof row.friend_code === "string" && FRIEND_CODE.test(row.friend_code) ? row.friend_code : null,
    title: tidy(row.title, 80),
    stats,
    imagePath: row.image_path,
    width,
    height,
  };
}

export const imageUrl = (supabaseUrl, path) => `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/share-cards/${path}`;

/** The page for a live link. */
export function sharePage(view, { id, supabaseUrl, config }) {
  const words = pageWords(view.name);
  const image = imageUrl(supabaseUrl, view.imagePath);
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
<figure class="share-card"><img src="${e(image)}" alt="${e(words.alt)}" width="${view.width}" height="${view.height}"></figure>
${view.title ? `<p class="lede">${e(view.title)}</p>\n` : ""}${stats}
<a class="button" href="${e(join)}">${e(words.join)}</a>
{{stores}}`;
  return layout({ title: e(words.title), description: e(words.description), robots: "noindex", banner: "app", bodyClass: "hero share", head, html }, config);
}

/** The page for a deleted or unknown link, or (`unavailable`) one that could not be read. Says nothing about whose. */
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

/** Every share page's headers. Pages Functions do not get the ones in public/_headers. */
export const SHARE_HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "X-Robots-Tag": "noindex, nofollow",
  // A deleted link stops showing within a minute.
  "Cache-Control": "public, max-age=60",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
};

/**
 * Answers GET /s/<id>. `env` holds SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (Cloudflare Pages settings, not secret).
 * `fetchImpl` is the fetch to use, so the tests need no network.
 */
export async function respond({ id, env, config, fetchImpl = fetch }) {
  const removed = (status) => new Response(removedPage(config, { unavailable: status === 503 }), { status, headers: status === 503 ? { ...SHARE_HEADERS, "Cache-Control": "no-store" } : SHARE_HEADERS });
  if (typeof id !== "string" || !ID.test(id)) return removed(404);
  const supabaseUrl = env?.SUPABASE_URL;
  const key = env?.SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !key) {
    console.error("Share links need SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in the Pages settings.");
    return removed(503);
  }
  let rows;
  try {
    const res = await fetchImpl(`${supabaseUrl.replace(/\/+$/, "")}/rest/v1/rpc/public_share_link`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ link_id: id }),
    });
    if (!res.ok) throw new Error(`public_share_link answered ${res.status}`);
    rows = await res.json();
  } catch (error) {
    console.error("Could not read a share link", error);
    return removed(503);
  }
  const view = linkView(Array.isArray(rows) ? rows[0] : null);
  if (!view) return removed(404);
  return new Response(sharePage(view, { id, supabaseUrl, config }), { status: 200, headers: SHARE_HEADERS });
}
