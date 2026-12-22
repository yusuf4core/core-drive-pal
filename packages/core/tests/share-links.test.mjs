import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  PUBLIC_LINK_CARDS,
  PUBLIC_SHARE_FIELDS,
  SHARE_IMAGE_MAX_BYTES,
  SHARE_LINK_ID_LENGTH,
  SHARE_LINK_MIN_AGE,
  SHARE_LINK_RANDOM_BYTES,
  SHARE_LINK_REFUSALS,
  SHARE_LINKS_A_DAY,
  SHARE_LINKS_A_MINUTE,
  SHARE_LINKS_LIVE_MAX,
  SHARE_LINKS_SWITCH,
  SHARE_REPORT_EMAIL,
  cleanShareLinkInput,
  shareLinksSwitchOn,
  shareReportHref,
  isShareImageSize,
  isShareLinkId,
  joinPath,
  mayMakePublicLink,
  offersCopyLink,
  publicShareView,
  shareLinkId,
  shareLinkName,
  shareLinkRateLimit,
  shareLinkRefusal,
  shareLinkUrl,
  shareLinkWords,
  sharePageWords,
} from "../src/share-links.ts";
import { SHARE_CARD_IDS } from "../src/share-cards.ts";

const WORKOUT = "0b7e3a52-8f1e-4d0a-9a51-3c2b1f6e7d10";
const random = (n = SHARE_LINK_RANDOM_BYTES) => crypto.getRandomValues(new Uint8Array(n));

describe("who may make a public link", () => {
  it("adults only in this version, in one rule", () => {
    expect(SHARE_LINK_MIN_AGE).toBe(18);
    expect(mayMakePublicLink(18)).toBe(true);
    expect(mayMakePublicLink(40)).toBe(true);
    expect(mayMakePublicLink(17)).toBe(false);
    expect(mayMakePublicLink(16)).toBe(false);
    expect(mayMakePublicLink(Number.NaN)).toBe(false);
  });

  it("under 18s are refused first, whatever the card", () => {
    expect(shareLinkRefusal({ age: 17, kind: "workout", card: "summary", source: "GPS" })).toBe("under18");
    expect(shareLinkRefusal({ age: 16, kind: "league", card: "league" })).toBe("under18");
    expect(offersCopyLink({ age: 17, kind: "workout", card: "summary", source: "Manual" })).toBe(false);
  });

  it("a paused member cannot make one", () => {
    expect(shareLinkRefusal({ age: 30, kind: "league", card: "league", suspended: true })).toBe("paused");
  });

  it("a card from Strava cannot have one", () => {
    for (const card of PUBLIC_LINK_CARDS.workout) expect(shareLinkRefusal({ age: 30, kind: "workout", card, source: "Strava" })).toBe("strava");
    expect(offersCopyLink({ age: 30, kind: "workout", card: "summary", source: "Strava" })).toBe(false);
  });

  it("no route maps for now (Yusuf's call), even from 4Core's own GPS", () => {
    expect(PUBLIC_LINK_CARDS.workout).not.toContain("route");
    expect(shareLinkRefusal({ age: 30, kind: "workout", card: "route", source: "GPS" })).toBe("card");
    expect(offersCopyLink({ age: 30, kind: "workout", card: "route", source: null })).toBe(false);
    expect(cleanShareLinkInput({ kind: "workout", card: "route", workoutId: WORKOUT })).toBeNull();
  });

  it("4Core's own sessions and other imports may", () => {
    for (const source of [null, "GPS", "Manual", "Google Health", "Health Connect"]) expect(shareLinkRefusal({ age: 30, kind: "workout", card: "summary", source })).toBeNull();
    expect(shareLinkRefusal({ age: 30, kind: "league", card: "league" })).toBeNull();
  });

  it("never the 4 Cores card (food and water), the photo card (the member), or the sticker", () => {
    for (const card of ["cores", "photo", "sticker"]) expect(shareLinkRefusal({ age: 30, kind: "workout", card, source: "GPS" })).toBe("card");
  });

  it("never cards that name other members, or anything unknown", () => {
    for (const [kind, card] of [["one-on-one", "summary"], ["together", "summary"], ["workout", "league"], ["league", "summary"], ["workout", "anything"]]) {
      expect(shareLinkRefusal({ age: 30, kind, card, source: "GPS" })).toBe("card");
    }
  });

  it("every workout card is either allowed or deliberately left out", () => {
    const left = SHARE_CARD_IDS.filter((id) => !PUBLIC_LINK_CARDS.workout.includes(id));
    expect(left.sort()).toEqual(["cores", "photo", "route", "sticker"]);
  });

  it("every refusal has words", () => {
    for (const words of Object.values(SHARE_LINK_REFUSALS)) expect(words().length).toBeGreaterThan(10);
  });
});

describe("rate limit", () => {
  it("a few a minute and a handful a day", () => {
    expect(shareLinkRateLimit({ lastMinute: 0, lastDay: 0 })).toBeNull();
    expect(shareLinkRateLimit({ lastMinute: SHARE_LINKS_A_MINUTE - 1, lastDay: 5 })).toBeNull();
    expect(shareLinkRateLimit({ lastMinute: SHARE_LINKS_A_MINUTE, lastDay: 5 })).toBe("slowDown");
    expect(shareLinkRateLimit({ lastMinute: 0, lastDay: SHARE_LINKS_A_DAY })).toBe("tooMany");
    expect(shareLinkRateLimit({ lastMinute: SHARE_LINKS_A_MINUTE, lastDay: SHARE_LINKS_A_DAY })).toBe("tooMany");
  });

  it("caps live links, so Shared links always lists them all", () => {
    expect(SHARE_LINKS_LIVE_MAX).toBe(100);
    expect(shareLinkRateLimit({ lastMinute: 0, lastDay: 0, live: SHARE_LINKS_LIVE_MAX - 1 })).toBeNull();
    expect(shareLinkRateLimit({ lastMinute: 0, lastDay: 0, live: SHARE_LINKS_LIVE_MAX })).toBe("full");
  });

  it("the database function claims with the same rule, under a lock, counting every attempt", () => {
    const dir = join(import.meta.dir, "../../../supabase/migrations");
    const sql = readFileSync(join(dir, readdirSync(dir).find((f) => f.endsWith("_share_links_safety.sql"))), "utf8");
    const claim = /function public\.claim_share_link[\s\S]*?\$\$;/.exec(sql)?.[0] ?? "";
    expect(claim).toMatch(/pg_advisory_xact_lock/);
    expect(claim).toMatch(/insert into public\.share_link_attempts/);
    expect(sql).toMatch(/revoke all on function public\.claim_share_link[^;]*from public, anon, authenticated/);
  });
});

describe("the server switch", () => {
  it("is off unless set to on", () => {
    expect(SHARE_LINKS_SWITCH).toBe("PUBLIC_SHARE_LINKS");
    expect(shareLinksSwitchOn("on")).toBe(true);
    expect(shareLinksSwitchOn(" ON ")).toBe(true);
    for (const off of [undefined, null, "", "off", "true", "1", "yes"]) expect(shareLinksSwitchOn(off)).toBe(false);
  });
});

describe("the picture", () => {
  it("only a whole card, Story or post size", () => {
    expect(isShareImageSize(1080, 1920)).toBe(true);
    expect(isShareImageSize(1080, 1350)).toBe(true);
    expect(isShareImageSize(1080, 720)).toBe(false);
    expect(isShareImageSize(4032, 3024)).toBe(false);
  });

  it("has a size limit", () => {
    expect(SHARE_IMAGE_MAX_BYTES).toBeLessThanOrEqual(2_000_000);
  });
});

describe("the link id", () => {
  it("is 22 letters and digits, long enough not to be guessed", () => {
    const id = shareLinkId(random());
    expect(id).toHaveLength(SHARE_LINK_ID_LENGTH);
    expect(id).toMatch(/^[A-Za-z0-9]{22}$/);
    expect(isShareLinkId(id)).toBe(true);
    expect(Math.log2(62) * SHARE_LINK_ID_LENGTH).toBeGreaterThan(128);
  });

  it("is different every time", () => {
    const ids = new Set(Array.from({ length: 2000 }, () => shareLinkId(random())));
    expect(ids.size).toBe(2000);
  });

  it("skips uneven bytes, and never makes a short id", () => {
    expect(shareLinkId(new Uint8Array([...Array(30).fill(250), ...Array(22).fill(0)]))).toBe("A".repeat(22));
    expect(() => shareLinkId(new Uint8Array(21))).toThrow();
    expect(() => shareLinkId(new Uint8Array(64).fill(255))).toThrow();
  });

  it("reads only ids of the right shape", () => {
    for (const bad of ["", "abc", "A".repeat(21), "A".repeat(23), `${"A".repeat(21)}-`, `${"A".repeat(21)}/`, null, 42]) expect(isShareLinkId(bad)).toBe(false);
  });

  it("links to the site", () => {
    expect(shareLinkUrl("A".repeat(22))).toBe(`https://app.4corefuel.com/s/${"A".repeat(22)}`);
  });
});

describe("what the app sends", () => {
  it("a workout card with its workout, title and stats", () => {
    const input = cleanShareLinkInput({ kind: "workout", card: "summary", workoutId: WORKOUT.toUpperCase(), title: "  Upper   A ", stats: [{ label: "Duration", value: "52 min" }, { label: "Volume", value: "8.2 t" }] });
    expect(input).toEqual({ kind: "workout", card: "summary", workoutId: WORKOUT, title: "Upper A", stats: [{ label: "Duration", value: "52 min" }, { label: "Volume", value: "8.2 t" }] });
  });

  it("a workout card needs its workout", () => {
    expect(cleanShareLinkInput({ kind: "workout", card: "summary", title: "Upper A" })).toBeNull();
    expect(cleanShareLinkInput({ kind: "workout", card: "summary", workoutId: "not-a-uuid" })).toBeNull();
  });

  it("a league card has no workout", () => {
    expect(cleanShareLinkInput({ kind: "league", card: "league", workoutId: WORKOUT, title: "Gold league" })?.workoutId).toBeNull();
  });

  it("refuses cards that may not have a link", () => {
    expect(cleanShareLinkInput({ kind: "workout", card: "cores", workoutId: WORKOUT })).toBeNull();
    expect(cleanShareLinkInput({ kind: "workout", card: "photo", workoutId: WORKOUT })).toBeNull();
    expect(cleanShareLinkInput(null)).toBeNull();
    expect(cleanShareLinkInput("summary")).toBeNull();
  });

  it("keeps text short, on one line, with nothing that could be markup", () => {
    const input = cleanShareLinkInput({ kind: "league", card: "league", title: `<script>alert(1)</script>\n${"x".repeat(200)}`, stats: Array.from({ length: 10 }, (_, i) => ({ label: `Stat ${i}\u0000`, value: "y".repeat(50) })) });
    expect(input?.title).not.toMatch(/[<>\n]/);
    expect(input?.title.length).toBeLessThanOrEqual(80);
    expect(input?.stats).toHaveLength(6);
    for (const s of input?.stats ?? []) {
      expect(s.value.length).toBeLessThanOrEqual(24);
      expect(s.label).not.toContain("\u0000");
    }
  });

  it("drops empty or odd stats", () => {
    expect(cleanShareLinkInput({ kind: "league", card: "league", stats: [{ label: "", value: "3" }, null, { label: "Sets", value: 3 }, "x"] })?.stats).toEqual([]);
  });

  it("all its words go through moderation as one", () => {
    expect(shareLinkWords({ title: "Upper A", stats: [{ label: "Duration", value: "52 min" }] })).toBe("Upper A\nDuration\n52 min");
  });

  it("the name is the first name only, and none under 18", () => {
    expect(shareLinkName("Yusuf Faisal", 30)).toBe("Yusuf");
    expect(shareLinkName("  Sam ", 30)).toBe("Sam");
    expect(shareLinkName("Sam", 17)).toBeNull();
    expect(shareLinkName(null, 30)).toBeNull();
  });
});

describe("what the public page may show", () => {
  const row = { first_name: "Yusuf", friend_code: "ABCD2345", kind: "workout", card: "summary", title: "Upper A", stats: [{ label: "Duration", value: "52 min" }], image_path: `${"A".repeat(22)}.jpg`, width: 1080, height: 1920, created_at: "2027-01-06T10:00:00Z" };

  it("the picture, a first name, the title and the stats on the card", () => {
    expect(publicShareView(row)).toEqual({ name: "Yusuf", friendCode: "ABCD2345", title: "Upper A", stats: [{ label: "Duration", value: "52 min" }], imagePath: `${"A".repeat(22)}.jpg`, width: 1080, height: 1920 });
  });

  it("only ever the first word of a name", () => {
    expect(publicShareView({ ...row, first_name: "Yusuf Faisal" })?.name).toBe("Yusuf");
    expect(publicShareView({ ...row, first_name: null })?.name).toBeNull();
  });

  it("nothing else, even if more were sent", () => {
    const view = publicShareView({ ...row, username: "yusuf", last_name: "Faisal", user_id: WORKOUT, email: "y@example.com", avatar_path: "x.jpg" });
    expect(JSON.stringify(view)).not.toMatch(/yusuf"|Faisal|example\.com|avatar/);
    expect(Object.keys(view ?? {}).sort()).toEqual(["friendCode", "height", "imagePath", "name", "stats", "title", "width"]);
  });

  it("nothing for a missing or odd row", () => {
    expect(publicShareView(null)).toBeNull();
    expect(publicShareView({ ...row, image_path: "../avatars/x.jpg" })).toBeNull();
    expect(publicShareView({ ...row, width: 400, height: 400 })).toBeNull();
  });

  it("no friend code unless it looks like one", () => {
    expect(publicShareView({ ...row, friend_code: null })?.friendCode).toBeNull();
    expect(publicShareView({ ...row, friend_code: "javascript:x" })?.friendCode).toBeNull();
  });

  it("Join 4Core carries the invite code", () => {
    expect(joinPath("ABCD2345")).toBe("/invite/ABCD2345");
    expect(joinPath(null)).toBe("/");
  });

  it("the database function returns exactly these fields, and nothing for a deleted link or a suspended member", () => {
    const dir = join(import.meta.dir, "../../../supabase/migrations");
    // The latest definition is the one that counts.
    const sql = readdirSync(dir)
      .sort()
      .map((f) => readFileSync(join(dir, f), "utf8"))
      .filter((s) => /function public\.public_share_link\(/.test(s))
      .at(-1);
    const returns = /function public\.public_share_link\(link_id text\)\s*returns table \(([^)]*)\)/.exec(sql)?.[1] ?? "";
    expect(returns.split(",").map((c) => c.trim().split(/\s+/)[0])).toEqual([...PUBLIC_SHARE_FIELDS]);
    expect(sql).toMatch(/l\.deleted_at is null/);
    expect(sql).toMatch(/not private\.suspended\(l\.user_id\)/);
  });

  it("Report this page emails support with the link id, and nothing else", () => {
    const id = "A".repeat(22);
    expect(SHARE_REPORT_EMAIL).toBe("support@4corenutrition.com");
    expect(shareReportHref(id)).toBe(`mailto:support@4corenutrition.com?subject=Report%20public%20page%20${id}`);
    expect(shareReportHref("<x>")).toBe("mailto:support@4corenutrition.com?subject=Report%20public%20page%20");
  });
});

describe("the page's words", () => {
  it("Train with a first name on 4Core, and Join 4Core", () => {
    expect(sharePageWords("Yusuf").title).toBe("Train with Yusuf on 4Core");
    expect(sharePageWords(null).title).toBe("Train on 4Core");
    expect(sharePageWords("Yusuf").join).toBe("Join 4Core");
    expect(sharePageWords("Yusuf").removedTitle).toBe("This link has been removed");
    expect(sharePageWords("Sam").description).toBe("Sam trains on 4Core. Join free and train together.");
    expect(sharePageWords("Sam").report).toBe("Report this page");
  });

  it("alt text names the card", () => {
    expect(sharePageWords("Sam", "Upper body strength").alt).toBe("Sam’s 4Core card: Upper body strength");
    expect(sharePageWords("Sam").alt).toBe("Sam’s 4Core card");
    expect(sharePageWords(null, "Gold league").alt).toBe("A 4Core card: Gold league");
  });

  it("says what 4Core is, with no health claim, as the store listing does", () => {
    const what = sharePageWords(null).what;
    expect(what).toBe("4Core is a free app for training plans, workouts and training with friends.");
    expect(what).not.toMatch(/health|weight|lose|burn|boost|improve|forever/i);
  });

  it("a removed page does not say who took it down", () => {
    expect(sharePageWords(null).removedBody).not.toMatch(/person|you|admin|moderat/i);
  });

  it("house style: no em dashes, no straight quotes, never forever", () => {
    const all = [...Object.values(sharePageWords("Sam", "Upper A")), ...Object.values(sharePageWords(null))].join(" ");
    expect(all).not.toMatch(/[—'"]|forever|\.\.\./i);
  });

  it("the site shows the same words", async () => {
    const page = await import("../../../apps/site/share-page.mjs");
    expect(page.pageWords("Sam", "Upper A")).toEqual(sharePageWords("Sam", "Upper A"));
    expect(page.pageWords("Sam")).toEqual(sharePageWords("Sam"));
    expect(page.pageWords(null)).toEqual(sharePageWords(null));
    expect(page.reportHref("A".repeat(22))).toBe(shareReportHref("A".repeat(22)));
  });
});
