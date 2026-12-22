// Public share link pages (/s/<id>): what they show, what they never show, and that a deleted link shows nothing.
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
// @ts-expect-error plain JavaScript build script
import { readConfig } from "../build.mjs";
// @ts-expect-error plain JavaScript module
import { linkView, pageWords, respond, SHARE_HEADERS } from "../share-page.mjs";
// @ts-expect-error plain JavaScript module
import { onRequestGet, onRequestHead } from "../functions/s/[id].js";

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
    { label: "Duration", value: "52 min" },
    { label: "Volume", value: "8.2 t" },
  ],
  image_path: `${ID}.jpg`,
  width: 1080,
  height: 1920,
  created_at: "2027-01-06T10:00:00Z",
};

/** A fake back end: records what was asked, answers with `rows`. */
function backEnd(rows: unknown, status = 200) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetchImpl = async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(rows), { status, headers: { "Content-Type": "application/json" } });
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
    expect(html).toContain(`<img src="https://example.supabase.co/storage/v1/object/public/share-cards/${ID}.jpg" alt="Yusuf’s 4Core card: Upper A" width="1080" height="1920">`);
    expect(html).toContain('<p class="lede">Upper A</p>');
    expect(html).toContain("<dt>Duration</dt><dd>52 min</dd>");
  });

  test("says what 4Core is, under Join 4Core (which stays near the top on a phone)", async () => {
    const { html } = await page([row]);
    const what = html.indexOf('<p class="share-what">4Core is a free app for training plans, workouts and training with friends.</p>');
    expect(what).toBeGreaterThan(html.indexOf('class="button"'));
  });

  test("Report this page emails support with the link id, and sends nothing to the back end", async () => {
    const { html, calls } = await page([row]);
    expect(html).toContain(`<p class="share-report"><a href="mailto:support@4corenutrition.com?subject=Report%20public%20page%20${ID}">Report this page</a></p>`);
    expect(html).not.toMatch(/<form/);
    expect(calls).toHaveLength(1);
  });

  test("a content security policy: no script, pictures only from the site and the back end", async () => {
    const { res, html } = await page([row]);
    const csp = res.headers.get("Content-Security-Policy") ?? "";
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("script-src 'none'");
    expect(csp).toContain("img-src 'self' https://example.supabase.co;");
    expect(csp).toContain("style-src 'self'");
    expect(csp).toContain("font-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("form-action 'none'");
    // What the policy allows is all the page uses: no inline script or style, no other hosts.
    expect(html).not.toMatch(/<script|style=|<style/);
    for (const src of html.matchAll(/(?:src|href|srcset)="([^"]+)"/g)) {
      const value = src[1]!;
      if (value.startsWith("http")) expect(value).toMatch(/^https:\/\/(example\.supabase\.co|app\.4corefuel\.com|apps\.apple\.com|play\.google\.com)\//);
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
    const image = `https://example.supabase.co/storage/v1/object/public/share-cards/${ID}.jpg`;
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

  test("asks for exactly this link through the one public database function, with the publishable key", async () => {
    const { calls } = await page([row]);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe("https://example.supabase.co/rest/v1/rpc/public_share_link");
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({ link_id: ID });
    expect((calls[0]!.init.headers as Record<string, string>)["apikey"]).toBe(env.SUPABASE_PUBLISHABLE_KEY);
  });

  test("a name with markup in it is shown as text", async () => {
    const { html } = await page([{ ...row, first_name: '"><script>alert(1)</script>', title: "<img src=x onerror=alert(1)>" }]);
    expect(html).not.toContain("<script>alert");
    expect(html).not.toContain("<img src=x");
  });

  test("never more than the public fields, whatever the back end sends", async () => {
    const { html } = await page([{ ...row, last_name: "Faisal", username: "yusuf_f", email: "y@example.com", avatar_path: "me.jpg", user_id: "0b7e3a52-8f1e-4d0a-9a51-3c2b1f6e7d10", weight_kg: 80 }]);
    for (const secret of ["Faisal", "yusuf_f", "example.com", "me.jpg", "0b7e3a52", "80 kg"]) expect(html).not.toContain(secret);
    expect(Object.keys(linkView(row)).sort()).toEqual(["friendCode", "height", "imagePath", "name", "stats", "title", "width"]);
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
  test("deleted or unknown: This link has been removed, and nothing from the link", async () => {
    const { res, html } = await page([]);
    expect(res.status).toBe(404);
    expect(html).toContain("<h1>This link has been removed</h1>");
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
