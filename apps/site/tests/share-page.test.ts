// Public share link pages (/s/<id>): what they show, what they never show, and that a deleted link shows nothing.
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
// @ts-expect-error plain JavaScript build script
import { readConfig } from "../build.mjs";
// @ts-expect-error plain JavaScript module
import { linkView, pageWords, respond, respondPicture, SHARE_HEADERS, tidy } from "../share-page.mjs";
// @ts-expect-error plain JavaScript module
import { escapeHtml, fill } from "../layout.mjs";
// @ts-expect-error plain JavaScript module
import { onRequestGet, onRequestHead } from "../functions/s/[id].js";
// @ts-expect-error plain JavaScript module
import * as pictureFunction from "../functions/s/[id]/picture.js";

const site = join(import.meta.dir, "..");
const repo = join(site, "..", "..");
const config = readConfig();
const ID = "Ab3dEf6hIj9kLm2nOp5qRs";
const env = { SUPABASE_URL: "https://example.supabase.co", SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test" };
const row = {
  first_name: "Yusuf",
  friend_code: "ABCD2345",
  kind: "workout",
  card: "summary",
  title: "Upper A",
  stats: [
    { id: "duration", label: "Duration", value: "52 min" },
    { id: "volume", label: "Volume", value: "8.2 t" },
  ],
  image_path: `${ID}.jpg`,
  width: 1080,
  height: 1920,
  created_at: "2027-01-06T10:00:00Z",
};

/**
 * A fake share-page edge function: records what was asked, answers with the first of `rows` as the live link (as the
 * function does), 404 when there is none, or `status` with the body as it is.
 */
function backEnd(rows: unknown, status = 200) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetchImpl = async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    if (status !== 200) return new Response(JSON.stringify(rows), { status, headers: { "Content-Type": "application/json" } });
    const link = Array.isArray(rows) ? rows[0] : null;
    if (!link) return new Response(JSON.stringify({ ok: false }), { status: 404, headers: { "Content-Type": "application/json" } });
    if (url.includes("picture=1")) return new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), { status: 200, headers: { "Content-Type": "image/jpeg" } });
    return new Response(JSON.stringify({ ok: true, link }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { calls, fetchImpl };
}

async function page(rows: unknown, id = ID, status = 200) {
  const api = backEnd(rows, status);
  const res: Response = await respond({ id, env, config, fetchImpl: api.fetchImpl });
  return { res, html: await res.text(), calls: api.calls };
}

describe("a live link", () => {
  test("shows the card, the first name, the title and the stats", async () => {
    const { res, html } = await page([row]);
    expect(res.status).toBe(200);
    expect(html).toContain("<h1>Train with Yusuf on 4Core</h1>");
    expect(html).toContain(`<img src="/s/${ID}/picture" alt="Yusuf’s 4Core card: Upper A" width="1080" height="1920">`);
    expect(html).toContain('<p class="lede">Upper A</p>');
    expect(html).toContain("<dt>Duration</dt><dd>52 min</dd>");
  });

  test("says what 4Core is, under Join 4Core (which stays near the top on a phone)", async () => {
    const { html } = await page([row]);
    const what = html.indexOf('<p class="share-what">4Core is a free app for training plans, workouts and sessions with friends.</p>');
    expect(what).toBeGreaterThan(html.indexOf('class="button"'));
  });

  test("Report this page emails support with the link id, and sends nothing to the back end", async () => {
    const { html, calls } = await page([row]);
    expect(html).toContain(`<p class="share-report">Report this page: <a href="mailto:support@4corenutrition.com?subject=Report%20public%20page%20${ID}">support@4corenutrition.com</a></p>`);
    expect(html).not.toMatch(/<form/);
    expect(calls).toHaveLength(1);
  });

  test("a content security policy: no script, pictures only from the site", async () => {
    const { res, html } = await page([row]);
    const csp = res.headers.get("Content-Security-Policy") ?? "";
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("script-src 'none'");
    expect(csp).toContain("img-src 'self';");
    expect(csp).toContain("style-src 'self'");
    expect(csp).toContain("font-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("form-action 'none'");
    // What the policy allows is all the page uses: no inline script or style, no other hosts.
    expect(html).not.toMatch(/<script|style=|<style/);
    for (const src of html.matchAll(/(?:src|href|srcset)="([^"]+)"/g)) {
      const value = src[1]!;
      if (value.startsWith("http")) expect(value).toMatch(/^https:\/\/(app\.4corefuel\.com|apps\.apple\.com|play\.google\.com)\//);
    }
    const removed = await page([]);
    expect(removed.res.headers.get("Content-Security-Policy")).toContain("default-src 'none'");
  });

  test("Join 4Core carries the sharer's invite code", async () => {
    const { html } = await page([row]);
    expect(html).toContain('<a class="button" href="/invite/ABCD2345">Join 4Core</a>');
  });

  test("without a friend code (they cannot be found), Join 4Core goes to the home page", async () => {
    const { html } = await page([{ ...row, friend_code: null }]);
    expect(html).toContain('<a class="button" href="/">Join 4Core</a>');
    expect(html).not.toContain("/invite/");
  });

  test("rich previews: Open Graph and Twitter card tags for this link", async () => {
    const { html } = await page([row]);
    const image = `https://app.4corefuel.com/s/${ID}/picture`;
    for (const tag of [
      '<meta property="og:title" content="Train with Yusuf on 4Core">',
      `<meta property="og:url" content="https://app.4corefuel.com/s/${ID}">`,
      `<meta property="og:image" content="${image}">`,
      '<meta property="og:image:width" content="1080">',
      '<meta property="og:image:height" content="1920">',
      '<meta name="twitter:card" content="summary_large_image">',
      `<meta name="twitter:image" content="${image}">`,
    ])
      expect(html).toContain(tag);
  });

  test("kept out of search, in the page and the headers", async () => {
    const { res, html } = await page([row]);
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(res.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    expect(res.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
    expect(res.headers.get("Referrer-Policy")).toBe("no-referrer");
  });

  test("asks for exactly this link through the share-page function, with the publishable key", async () => {
    const { calls } = await page([row]);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe(`https://example.supabase.co/functions/v1/share-page?id=${ID}`);
    expect(calls[0]!.init.method).toBe("GET");
    expect((calls[0]!.init.headers as Record<string, string>)["apikey"]).toBe(env.SUPABASE_PUBLISHABLE_KEY);
  });

  test("a name with markup in it is shown as text", async () => {
    const { html } = await page([{ ...row, first_name: '"><script>alert(1)</script>', title: "<img src=x onerror=alert(1)>" }]);
    expect(html).not.toContain("<script>alert");
    expect(html).not.toContain("<img src=x");
  });

  test("a layout placeholder in a title or name stays text, never the layout", async () => {
    const { html } = await page([{ ...row, first_name: "{{stores}}", title: "{{logo}} {{logohome}} {{stores}}" }]);
    expect(html).toContain('<p class="lede">&#123;&#123;logo&#125;&#125; &#123;&#123;logohome&#125;&#125; &#123;&#123;stores&#125;&#125;</p>');
    // The store buttons and logo appear once each, where the page puts them.
    expect(html.match(/class="stores"/g)).toHaveLength(1);
    expect(html.match(/class="logo"/g)).toHaveLength(1);
    expect(escapeHtml("{x}")).toBe("&#123;x&#125;");
    // One pass: what is filled in is never read again.
    expect(fill("{{logo}}", config).match(/class="logo"/g)).toHaveLength(1);
  });

  test("no right-to-left overrides or invisible characters in anything shown", async () => {
    const { html } = await page([{ ...row, first_name: "Fuck‮face Smith", title: "Upper⁦ A​⁩", stats: [{ id: "duration", label: "Dur‭ation", value: "52﻿ min" }] }]);
    expect(html).not.toMatch(/[​-‏‪-‮⁠-⁩﻿]/);
    expect(html).toContain("Train with Fuckface on 4Core");
    expect(html).toContain('<p class="lede">Upper A</p>');
    expect(html).toContain("<dt>Duration</dt><dd>52 min</dd>");
    expect(tidy("a‮b­c؜d", 20)).toBe("abcd");
  });

  test("only the stats the card shows: the Summary's four, and none on the other cards", async () => {
    const stats = [
      { id: "duration", label: "Duration", value: "52 min" },
      { id: "streak", label: "Streak", value: "12 days" },
      { id: "prs", label: "Personal bests", value: "3" },
      { id: "volume", label: "Volume", value: "8.2 t" },
      { id: "sets", label: "Sets", value: "18" },
      { id: "exercises", label: "Exercises", value: "6" },
      { id: "distance", label: "Distance", value: "5 km" },
      { label: "No id", value: "1" },
    ];
    const summary = await page([{ ...row, stats }]);
    expect(summary.html).not.toMatch(/Streak|Personal bests|No id|Distance/);
    expect(summary.html.match(/<dt>/g)).toHaveLength(4);
    for (const card of ["exercises", "muscles", "perspective"]) expect((await page([{ ...row, card, stats }])).html).not.toContain("<dl");
    expect((await page([{ ...row, kind: "league", card: "league", stats }])).html).not.toContain("<dl");
    expect((await page([{ ...row, card: "route" }])).res.status).toBe(404);
  });

  test("never more than the public fields, whatever the back end sends", async () => {
    const { html } = await page([{ ...row, last_name: "Faisal", username: "yusuf_f", email: "y@example.com", avatar_path: "me.jpg", user_id: "0b7e3a52-8f1e-4d0a-9a51-3c2b1f6e7d10", weight_kg: 80 }]);
    for (const secret of ["Faisal", "yusuf_f", "example.com", "me.jpg", "0b7e3a52", "80 kg"]) expect(html).not.toContain(secret);
    expect(Object.keys(linkView(row)).sort()).toEqual(["friendCode", "height", "name", "stats", "title", "width"]);
  });

  test("a first name only, even if a full name was saved", async () => {
    const { html } = await page([{ ...row, first_name: "Yusuf Faisal" }]);
    expect(html).toContain("Train with Yusuf on 4Core");
    expect(html).not.toContain("Faisal");
  });

  test("without a name: Train on 4Core", async () => {
    const { html } = await page([{ ...row, first_name: null }]);
    expect(html).toContain("<h1>Train on 4Core</h1>");
  });
});

describe("a removed link", () => {
  test("deleted, taken down, switched off or unknown: This link isn’t working, and nothing from the link", async () => {
    const { res, html } = await page([]);
    expect(res.status).toBe(404);
    expect(html).toContain("<h1>This link isn’t working</h1>");
    expect(html).toContain("It may have been deleted, or the address may be wrong.");
    expect(html).not.toMatch(/og:image|share-cards|Yusuf/);
    expect(res.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
  });

  test("an id of the wrong shape is never sent to the back end", async () => {
    for (const id of ["abc", `${ID}x`, "../../etc", `${ID.slice(0, 21)}-`]) {
      const { res, calls } = await page([row], id);
      expect(res.status).toBe(404);
      expect(calls).toHaveLength(0);
    }
  });

  test("a picture path or size that is not a card's: removed", async () => {
    expect((await page([{ ...row, image_path: "../avatars/me.jpg" }])).res.status).toBe(404);
    expect((await page([{ ...row, width: 400, height: 400 }])).res.status).toBe(404);
  });

  test("the back end down: try again, never cached", async () => {
    const { res, html } = await page({ message: "down" }, ID, 500);
    expect(res.status).toBe(503);
    expect(html).toContain("isn’t available right now");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  test("without the settings: try again", async () => {
    const res: Response = await respond({ id: ID, env: {}, config, fetchImpl: () => Promise.reject(new Error("no")) });
    expect(res.status).toBe(503);
  });
});

describe("the picture", () => {
  const picture = async (rows: unknown, id = ID, status = 200) => {
    const api = backEnd(rows, status);
    const res: Response = await respondPicture({ id, env, fetchImpl: api.fetchImpl });
    return { res, calls: api.calls };
  };

  test("served through the site while the link is live, cached for a minute", async () => {
    const { res, calls } = await picture([row]);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("image/jpeg");
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=60");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]));
    expect(calls[0]!.url).toBe(`https://example.supabase.co/functions/v1/share-page?id=${ID}&picture=1`);
  });

  test("gone with the page: deleted, taken down, suspended or switched off (the function answers 404)", async () => {
    const { res } = await picture([]);
    expect(res.status).toBe(404);
    expect(res.headers.get("Content-Type")).not.toBe("image/jpeg");
  });

  test("never asked for with an id of the wrong shape; back end down is not cached", async () => {
    const wrong = await picture([row], "../x");
    expect(wrong.res.status).toBe(404);
    expect(wrong.calls).toHaveLength(0);
    const down = await picture({ message: "down" }, ID, 500);
    expect(down.res.status).toBe(503);
    expect(down.res.headers.get("Cache-Control")).toBe("no-store");
  });

  test("its Pages Function answers GET and HEAD", () => {
    expect(existsSync(join(site, "functions/s/[id]/picture.js"))).toBe(true);
    expect(pictureFunction.onRequestHead).toBe(pictureFunction.onRequestGet);
  });

  test("the back end's public storage is never linked from the page", async () => {
    const { html } = await page([row]);
    expect(html).not.toMatch(/supabase|storage\/v1|share-cards/);
  });
});

describe("the Pages Function", () => {
  test("lives where Cloudflare Pages finds it, and answers GET and HEAD", () => {
    expect(existsSync(join(site, "functions/s/[id].js"))).toBe(true);
    expect(onRequestHead).toBe(onRequestGet);
  });

  test("a deleted link is cached for a minute at most", () => {
    expect(SHARE_HEADERS["Cache-Control"]).toBe("public, max-age=60");
  });

  test("/s/ is a web page, not an app link: the app's link paths are unchanged", () => {
    expect(config.linkPaths).not.toContain("/s");
    expect(readFileSync(join(repo, "apps/mobile/app.config.ts"), "utf8")).not.toContain('pathPrefix: "/s"');
  });
});

describe("words", () => {
  test("the same as the app's language file", () => {
    const links = JSON.parse(readFileSync(join(repo, "packages/core/languages/en-GB/links.json"), "utf8")).page;
    const words = pageWords("Sam");
    expect(words.title).toBe(links.title.replace("{{name}}", "Sam"));
    expect(words.description).toBe(links.description.replace("{{name}}", "Sam"));
    expect(words.alt).toBe(links.alt.replace("{{name}}", "Sam"));
    expect(pageWords("Sam", "Upper A").alt).toBe(links.altWithTitle.replace("{{alt}}", words.alt).replace("{{title}}", "Upper A"));
    expect(words.what).toBe(links.what);
    expect(words.report).toBe(links.report);
    expect(words.join).toBe(links.join);
    expect(words.removedTitle).toBe(links.removedTitle);
    expect(words.removedBody).toBe(links.removedBody);
    expect(words.unavailableTitle).toBe(links.unavailableTitle);
    expect(pageWords(null).title).toBe(links.titleNoName);
    expect(pageWords(null).description).toBe(links.descriptionNoName);
    expect(pageWords(null).alt).toBe(links.altNoName);
  });

  test("house style: British English page, light and dark, no em dashes, emoji or straight quotes", async () => {
    for (const { html } of [await page([row]), await page([])]) {
      expect(html).toContain('<html lang="en-GB">');
      expect(html).toContain('<meta name="color-scheme" content="light dark">');
      const words = html.replace(/<[^>]+>/g, " ");
      expect(words).not.toContain("—");
      expect(/\p{Extended_Pictographic}/u.test(html)).toBe(false);
      expect(words).not.toMatch(/['"]/);
    }
  });

  test("the share page is styled, with an edge on the button in dark mode", () => {
    const css = readFileSync(join(site, "public/styles.css"), "utf8");
    expect(css).toContain(".share-card img");
    expect(css).toContain(".share-report");
    expect(css).toMatch(/prefers-color-scheme: dark\) \{ \.button \{ box-shadow: inset 0 0 0 1px rgba\(255, 255, 255, 0\.12\)/);
  });

  test("what 4Core is matches the store listing: free, no health claim", () => {
    const listing = readFileSync(join(repo, "docs/store-listing.md"), "utf8");
    // The listing's free list has plans, workouts, and friends, groups and leagues: the line names nothing else.
    for (const part of ["plans", "workout", "Friends"]) expect(listing).toContain(part);
    expect(pageWords(null).what).not.toMatch(/health|weight|lose|burn|forever/i);
  });
});
