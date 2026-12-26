// app.4corefuel.com: every route is built, the link files are what iOS and Android expect, link
// pages are private, and copy follows the house rules.
import { describe, expect, test } from "bun:test";
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// @ts-expect-error plain JavaScript build script
import { appleAppSiteAssociation, assetLinks, build, labelTables, readConfig, storeButtons } from "../build.mjs";
import { aiImageVerdict, aiTextVerdict } from "../../../packages/core/src/moderation.ts";
import { AI_DAILY_CAP } from "../../../packages/core/src/coach.ts";

const site = join(import.meta.dir, "..");
const repo = join(site, "..", "..");
const config = readConfig();
const out = mkdtempSync(join(tmpdir(), "4core-site-"));
build({ outDir: out, log: () => {} });
const read = (path: string) => readFileSync(join(out, path), "utf8");
const pages = readdirSync(join(site, "pages")).filter((f) => f.endsWith(".html"));

/** Path prefixes the Android app claims, from app.config.ts. */
const androidPrefixes = [...readFileSync(join(repo, "apps/mobile/app.config.ts"), "utf8").matchAll(/host: "app\.4corefuel\.com", pathPrefix: "([^"]+)"/g)].map((m) => m[1]);

describe("routes", () => {
  test.each(["index.html", "open.html", "privacy.html", "terms.html", "delete-account.html", "help.html", "404.html"])("%s is built", (file) => {
    expect(read(file)).toStartWith("<!doctype html>");
  });

  test("the email logo is served", () => {
    const templates = readFileSync(join(repo, "packages/api/src/email-templates.ts"), "utf8");
    expect(templates).toContain("/icon-192.png");
    expect(readFileSync(join(out, "icon-192.png")).length).toBeGreaterThan(1000);
  });

  test("invite, group and post links show the open page at the same address, never a redirect", () => {
    const rules = read("_redirects").split("\n").filter((l) => l.trim() && !l.startsWith("#")).map((l) => l.trim().split(/\s+/));
    expect(rules).toEqual(config.linkPaths.map((p: string) => [`${p}/*`, "/open", "200"]));
  });

  test("the app claims the same paths the site serves", () => {
    expect(androidPrefixes).toEqual(config.linkPaths);
  });

  test("an unknown path gets the 404 page, not the home page", () => {
    expect(read("404.html")).toContain("Page not found");
  });
});

describe("link files", () => {
  test("served as JSON with no redirect", () => {
    const headers = read("_headers");
    for (const path of ["/.well-known/apple-app-site-association", "/.well-known/assetlinks.json"]) {
      expect(headers).toMatch(new RegExp(`^${path.replaceAll(".", "\\.")}\\n  Content-Type: application/json$`, "m"));
      expect(read("_redirects")).not.toContain(path);
    }
  });

  test("written from site.config.json and valid JSON", () => {
    expect(JSON.parse(read(".well-known/apple-app-site-association"))).toEqual(appleAppSiteAssociation(config));
    expect(JSON.parse(read(".well-known/assetlinks.json"))).toEqual(assetLinks(config));
  });

  test("the bundle and package match the app", () => {
    const appConfig = readFileSync(join(repo, "apps/mobile/app.config.ts"), "utf8");
    expect(appConfig).toContain(`bundleIdentifier: "${config.iosBundleId}"`);
    expect(appConfig).toContain(`package: "${config.androidPackage}"`);
  });

  test("with a team ID, iOS opens every link path and nothing else", () => {
    const aasa = appleAppSiteAssociation({ ...config, appleTeamId: "ABCDE12345" });
    expect(aasa.applinks.details).toEqual([{ appIDs: ["ABCDE12345.com.fourcorenutrition.app"], components: [{ "/": "/invite/*" }, { "/": "/group/*" }, { "/": "/post/*" }] }]);
  });

  test("with a fingerprint, Android opens the app", () => {
    const fingerprint = Array(32).fill("AB").join(":");
    expect(assetLinks({ ...config, androidSha256CertFingerprints: [fingerprint] })).toEqual([
      { relation: ["delegate_permission/common.handle_all_urls"], target: { namespace: "android_app", package_name: "com.fourcorenutrition.app", sha256_cert_fingerprints: [fingerprint] } },
    ]);
  });

  test("fingerprints look like SHA-256 certificate fingerprints", () => {
    for (const f of config.androidSha256CertFingerprints) expect(f).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
    if (config.appleTeamId) expect(config.appleTeamId).toMatch(/^[A-Z0-9]{10}$/);
  });
});

describe("link pages are private", () => {
  test("the open page says noindex and shows nothing from the link", () => {
    const html = read("open.html");
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(html).toContain("Open in 4Core");
    expect(html).not.toMatch(/fetch\(|XMLHttpRequest|supabase|innerHTML|textContent/i);
  });

  test("search engines get noindex in the header too", () => {
    const headers = read("_headers");
    for (const p of [...config.linkPaths.map((p: string) => `${p}/*`), "/open"]) expect(headers).toMatch(new RegExp(`^${p.replace("*", "\\*")}\\n  X-Robots-Tag: noindex, nofollow$`, "m"));
  });

  test("the app button only opens the app's own link paths", () => {
    expect(read("open.html")).toContain(`/^\\/(${config.linkPaths.map((p: string) => p.slice(1)).join("|")})\\/([A-Za-z0-9-]{1,64})\\/?$/`);
  });
});

describe("store buttons", () => {
  test("say Coming soon until the app is in each store", () => {
    const html = storeButtons({ ...config, appStoreId: null, playStoreLive: false });
    expect(html).not.toContain("<a ");
    expect(html.match(/Coming soon to/g)).toHaveLength(2);
  });

  test("link to the stores once live", () => {
    const html = storeButtons({ ...config, appStoreId: "123456789", playStoreLive: true });
    expect(html).toContain('href="https://apps.apple.com/app/id123456789"');
    expect(html).toContain('href="https://play.google.com/store/apps/details?id=com.fourcorenutrition.app"');
  });
});

describe("legal pages", () => {
  const legal = ["privacy.html", "terms.html", "delete-account.html"];

  test.each(legal)("%s: published text, no draft notes or [placeholders]", (file) => {
    const html = read(file);
    expect(html).not.toMatch(/\[[^\]]*\]/);
    expect(html).not.toMatch(/draft|before publishing|confirm these|set up this address/i);
    expect(html).toContain("Last updated");
  });

  test("the logo link home has a name a screen reader says", () => {
    for (const file of ["privacy.html", "terms.html", "delete-account.html", "help.html"]) expect(read(file)).toContain('<a class="home" href="/" aria-label="4Core home">');
  });

  test("privacy and terms name the company", () => {
    for (const file of ["privacy.html", "terms.html"]) expect(read(file)).toContain("4Core Nutrition Ltd, a company registered in England and Wales (company number 16732284)");
  });

  test("the moderation provider matches the code", () => {
    expect(readFileSync(join(repo, "supabase/functions/_shared/ai-moderation.ts"), "utf8")).toContain("api.openai.com");
    expect(read("privacy.html")).toContain('<td data-label="Provider">OpenAI</td><td data-label="What they do for us">Checking posts, comments, messages, group names and descriptions, bios and photos for harmful content');
  });

  test("the moderation section names what the squad function checks today", () => {
    // A fixed list, checked against the function names that do the checks. It cannot notice a new check on its own.
    const squad = readFileSync(join(repo, "supabase/functions/squad/index.ts"), "utf8");
    for (const fn of ["addPost", "addComment", "createGroup", "updateGroup", "setBio", "setAvatar"]) expect(squad).toContain(`async function ${fn}(`);
    expect(readFileSync(join(repo, "supabase/functions/squad/messages.ts"), "utf8")).toContain("checkWords(raw, MESSAGE_MAX");
    const html = read("privacy.html");
    for (const words of ["<li>post titles and captions, and the workout and exercise names on a post</li>", "<li>comments and messages</li>", "<li>group names and descriptions</li>", "<li>photos on posts</li>", "<li>your bio and profile photo, even if Squad is off</li>"]) expect(html).toContain(words);
    // Only OpenAI’s sexual/minors category makes an item urgent, for words and for photos, so the page names only that.
    for (const verdict of [aiTextVerdict, aiImageVerdict]) {
      for (const category of ["sexual/minors", "sexual", "violence", "violence/graphic", "harassment", "harassment/threatening", "hate", "hate/threatening", "illicit", "illicit/violent", "self-harm", "self-harm/intent", "self-harm/instructions"]) {
        expect(verdict({ [category]: true }).urgent, `${verdict.name} ${category}`).toBe(category === "sexual/minors");
      }
    }
    expect(html).toContain("If OpenAI’s check suggests sexual content involving a child, it is held, our team is told at once");
    // Not everything is checked: the page must never say so.
    for (const file of ["privacy.html", "terms.html", "help.html"]) expect(read(file)).not.toMatch(/everything (you|members) post|are all checked/i);
  });

  test("the privacy anchors the docs link to exist, and On this page lists every section by its heading", () => {
    const html = read("privacy.html");
    for (const id of ["ai", "music", "others", "moderation", "notifications", "location", "rights", "under-18"]) expect(html).toContain(`id="${id}"`);
    const sections = [...html.matchAll(/<h2 id="([^"]+)">([^<]+)<\/h2>/g)].filter((m) => m[1] !== "contents").map((m) => `<li><a href="#${m[1]}">${m[2]}</a></li>`);
    const nav = html.slice(html.indexOf("<nav"), html.indexOf("</nav>"));
    expect(sections.length).toBeGreaterThan(10);
    expect([...nav.matchAll(/<li>.*<\/li>/g)].map((m) => m[0])).toEqual(sections);
    expect(read("terms.html")).toContain('href="/privacy#moderation"');
    expect(read("help.html")).toContain('href="/privacy#under-18"');
  });

  test("the AI section uses the consent screen’s own words, in its order", () => {
    // The app’s consent screen (packages/core/languages/en-GB/coach.json) and the page must not drift apart.
    const consent = JSON.parse(readFileSync(join(repo, "packages/core/languages/en-GB/coach.json"), "utf8")).consent;
    const html = read("privacy.html");
    const ai = html.slice(html.indexOf('id="ai"'), html.indexOf('id="notifications"'));
    const sent = ["sharedLogs", "sharedPlan", "sharedTargets", "sharedBody", "sharedBodyYouth", "sharedWords"].map((k) => consent[k] as string);
    const never = ["neverStrava", "neverPhotos", "neverOthers", "neverName"].map((k) => consent[k] as string);
    for (const list of [sent, never]) {
      const at = list.map((line) => ai.indexOf(line));
      for (const [i, line] of list.entries()) expect(at[i], line).toBeGreaterThan(-1);
      expect(at).toEqual([...at].sort((a, b) => a - b));
    }
  });

  test("the never-sent list says height, and the coach sends none", () => {
    // Height is read for targets only. Neither what the coach is given about the member nor the call that builds it has it.
    expect(read("privacy.html")).toContain("<li>Your height</li>");
    const prompt = readFileSync(join(repo, "packages/core/src/coach-prompt.ts"), "utf8");
    for (const type of ["export type CoachContextInput = {", "export type CoachBody = {", "export type ContextDay = {"]) {
      const at = prompt.indexOf(type);
      expect(at, type).toBeGreaterThan(-1);
      expect(prompt.slice(at, prompt.indexOf("};", at))).not.toMatch(/height/i);
    }
    expect(prompt).toContain("export function coachSystemPrompt(age: number, language");
    const fn = readFileSync(join(repo, "supabase/functions/coach/index.ts"), "utf8");
    const call = fn.split("\n").filter((line) => line.includes("coachContext({"));
    expect(call.length).toBeGreaterThan(0);
    for (const line of call) expect(line).not.toMatch(/height/i);
  });

  test("Google Health reads, as the connection code reads them", () => {
    const google = readFileSync(join(repo, "supabase/functions/connections/google-health.ts"), "utf8");
    for (const field of ["caloriesKcal", "distanceMillimeters", "averageHeartRateBeatsPerMinute", "steps", "elevationGainMillimeters"]) expect(google).toContain(field);
    expect(read("privacy.html")).toContain("with their time, distance, heart rate, calories, steps and elevation");
  });

  test("the copy of your data names what it leaves out, the same on privacy and Help", () => {
    const leaves = "It leaves out friendships, 1v1 challenges and group invites that others started, reports about you, and anything our checks held back.";
    for (const file of ["privacy.html", "help.html"]) expect(read(file)).toContain(leaves);
    const tables = readFileSync(join(repo, "supabase/functions/_shared/http.ts"), "utf8");
    for (const one of ['["friendships", "requester_id"]', '["one_on_ones", "challenger_id"]', '["group_invites", "from_id"]', '["reports", "user_id"]']) expect(tables).toContain(one);
    expect(tables).not.toContain('"held_items"');
  });

  test.each([...legal, "help.html"])("%s names no health app 4Core has not built", (file) => {
    // The same rule as packages/core/tests/unbuilt-integrations.test.mjs, for the site.
    expect(read(file)).not.toMatch(/Apple Health|HealthKit|Health Connect|Garmin|Apple Watch/);
  });

  test("the AI coach limit on the page is the one in core", () => {
    // The value itself, wherever core sets it (AI_DAILY_CAP is the free figure, FREE_AI_USES_A_DAY in plus.ts).
    const cap = AI_DAILY_CAP;
    expect(cap).toBeGreaterThan(0);
    expect(read("privacy.html")).toContain(`You get up to ${cap} AI uses a day.`);
  });

  test("the spreadsheet export is named as the app names it", () => {
    const label = JSON.parse(readFileSync(join(repo, "packages/core/languages/en-GB/export.json"), "utf8")).screen.rowLabel as string;
    for (const file of ["privacy.html", "help.html"]) expect(read(file)).toContain(`Account &gt; ${label}`);
  });

  test("every table has a caption for screen readers", () => {
    for (const file of [...legal, "help.html"]) {
      const html = read(file);
      expect((html.match(/<table/g) ?? []).length).toBe((html.match(/<caption class="visually-hidden">/g) ?? []).length);
    }
  });

  test("pages link to each other by their site paths", () => {
    expect(read("delete-account.html")).toContain('href="/privacy"');
    expect(read("terms.html")).toContain('href="/delete-account"');
    expect(read("privacy.html")).toContain('href="/delete-account"');
  });
});

describe("phone layout", () => {
  test("every table stacks on a phone, each cell labelled with its heading", () => {
    const html = labelTables("<table><thead><tr><th scope=\"col\">A</th><th scope=\"col\">B</th><th scope=\"col\">C</th></tr></thead><tbody><tr><td>1</td><td>2</td><td>3</td></tr></tbody></table>");
    expect(html).toContain('<table class="stack">');
    expect(html).toContain('<td data-label="A">1</td><td data-label="B">2</td><td data-label="C">3</td>');
    // Two columns too: at 200% text on a phone their longest words no longer fit side by side.
    expect(labelTables("<table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table>")).toBe('<table class="stack"><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td data-label="A">1</td><td data-label="B">2</td></tr></tbody></table>');
    for (const file of ["privacy.html", "delete-account.html"]) {
      const html = read(file);
      expect((html.match(/<table class="stack">/g) ?? []).length).toBe((html.match(/<table/g) ?? []).length);
    }
  });

  test("no table is forced wider than a phone, and stacked cells show their heading", () => {
    const css = read("styles.css");
    expect(css).not.toContain("min-width: 36rem");
    expect(css).toContain("table.stack td::before { content: attr(data-label)");
    expect(read("privacy.html")).toContain('<td data-label="Lawful basis">');
    expect(css).toContain("table.stack td:first-child::before { content: none; }");
  });

  test("links have room: anchors, long email addresses and footer targets", () => {
    const css = read("styles.css");
    expect(css).toContain("[id] { scroll-margin-top: 1.5rem; }");
    expect(css).toContain('main a[href^="mailto:"] { overflow-wrap: anywhere; }');
    expect(css).toContain("footer a { color: var(--muted); display: inline-block; padding: 0.35rem 0; }");
  });

  test("the Cloudflare build reads nothing outside apps/site", () => {
    // Cloudflare Pages builds with root apps/site. Copy only that folder into an empty temporary one, build there, and
    // expect the same pages: any read of ../ (packages, supabase, the repo) has nothing to find and fails.
    const alone = mkdtempSync(join(tmpdir(), "4core-site-alone-"));
    const copy = join(alone, "site");
    try {
      for (const part of ["build.mjs", "layout.mjs", "package.json", "site.config.json", "pages", "public"]) cpSync(join(site, part), join(copy, part), { recursive: true });
      const run = Bun.spawnSync(["node", "build.mjs"], { cwd: copy, env: { PATH: process.env.PATH ?? "" } });
      expect(run.exitCode, run.stderr.toString()).toBe(0);
      for (const page of pages) expect(readFileSync(join(copy, "dist", page), "utf8")).toBe(read(page));
    } finally {
      rmSync(alone, { recursive: true, force: true });
    }
  });
});

describe("logo", () => {
  test.each(pages)("%s shows the 4Core wordmark, light and dark", (file) => {
    const html = read(file);
    expect(html).toContain('<img src="/logo-black.png" alt="4Core"');
    expect(html).toContain('<source srcset="/logo-white.png" media="(prefers-color-scheme: dark)">');
  });

  test("both logo files are served", () => {
    for (const f of ["logo-black.png", "logo-white.png"]) expect(readFileSync(join(out, f)).length).toBeGreaterThan(1000);
  });
});

describe("copy", () => {
  const text = (html: string) =>
    html
      .replace(/<script[\s\S]*?<\/script>/g, "")
      .replace(/<style[\s\S]*?<\/style>/g, "")
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<[^>]+>/g, " ");

  test.each(pages)("%s: British English page, light and dark, house style", (file) => {
    const html = read(file);
    expect(html).toContain('<html lang="en-GB">');
    expect(html).toContain('<meta name="color-scheme" content="light dark">');
    expect(html).toMatch(/<title>[^<]+<\/title>/);
    const words = text(html);
    expect(words).not.toContain("—");
    expect(/\p{Extended_Pictographic}/u.test(html)).toBe(false);
    expect(words).not.toMatch(/['"]/);
  });

  test("both themes are styled", () => {
    expect(read("styles.css")).toContain("@media (prefers-color-scheme: dark)");
  });
});

describe("legal pages are dated", () => {
  const legal = ["privacy.html", "terms.html", "delete-account.html"];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const dated = (file: string) => readFileSync(join(site, "pages", file), "utf8").match(/<p class="updated">Last updated (\d{1,2}) ([A-Z][a-z]+) (\d{4})<\/p>/);

  test("each has a “Last updated” line with a real date, written as the pages write it (24 December 2026)", () => {
    for (const file of legal) {
      const m = dated(file);
      expect(m, file).not.toBeNull();
      const [, day, month, year] = m!;
      const monthIndex = MONTHS.indexOf(month!);
      expect(monthIndex, file).toBeGreaterThanOrEqual(0);
      const date = new Date(Date.UTC(Number(year), monthIndex, Number(day)));
      expect(date.getUTCDate(), file).toBe(Number(day));
      expect(Number(year), file).toBeGreaterThanOrEqual(2026);
    }
  });

  test("the three pages, changed together, carry the same date", () => {
    expect(new Set(legal.map((f) => dated(f)?.slice(1).join(" "))).size).toBe(1);
  });
});

describe("music and Spotify on the site", () => {
  const source = (file: string) => readFileSync(join(site, "pages", file), "utf8");

  test("no page says “forever” (the language files' rule)", () => {
    expect(pages.filter((f) => /forever/i.test(source(f)))).toEqual([]);
  });

  test("Spotify is named once, in the privacy page's sentence on older test builds", () => {
    const named = pages.flatMap((f) => [...source(f).matchAll(/Spotify/g)].map(() => f));
    expect(named).toEqual(["privacy.html"]);
    const sentence = source("privacy.html").match(/<p id="older-builds">([^<]*)<\/p>/)?.[1] ?? "";
    expect(sentence).toContain("Spotify");
    expect(sentence).toMatch(/^Test versions of the app from before 24 December 2026 could connect a Spotify account/);
  });

  test("crash reports record the screens before an error, never taps, in both places privacy says so", () => {
    const html = source("privacy.html");
    expect(html.match(/the screens just before it/g)?.length).toBe(2);
    expect(html).not.toMatch(/taps/);
    expect(html).toContain("<tr><td>Device and usage: crash reports (the error, the screens just before it,");
    expect(html).toContain("<tr><td>Sentry</td><td>Crash reports</td><td>The error and where in the app it happened, the screens just before it,");
  });

  test("the terms do not mention Spotify Premium", () => {
    expect(source("terms.html")).not.toMatch(/Premium/);
  });
});

describe("4Core Fuel (the drink, not the site’s own name)", () => {
  // The owner’s logo files (1980 by 813, transparent), straight scaled for the web, never recoloured or cropped.
  test.each(["black", "white"])("the %s logo is served at 240 and 480 wide, at its own proportions, transparent", (colour) => {
    for (const width of [240, 480]) {
      const png = readFileSync(join(out, `4corefuel-logo-${colour}-${width}.png`));
      expect(png.subarray(1, 4).toString("latin1")).toBe("PNG");
      expect(png.readUInt32BE(16)).toBe(width);
      expect(Math.abs(png.readUInt32BE(20) - (width * 813) / 1980)).toBeLessThan(1);
      expect(png[25]).toBe(6); // RGBA
    }
  });

  test("the privacy policy says the waitlist is open from 16, and links the drinks website", () => {
    const html = read("privacy.html");
    expect(html).toContain("4Core Fuel waitlist: that you joined and when. Members aged 16 and over</td>");
    expect(html).not.toMatch(/waitlist[^<]*18 and over|never news, offers or the 4Core Fuel waitlist/);
    expect(html).toContain('our drinks website, <a href="https://4corefuel.com">4corefuel.com</a>');
  });
});

process.on("exit", () => rmSync(out, { recursive: true, force: true }));
