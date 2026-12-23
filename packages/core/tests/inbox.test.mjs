import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  headerLevel, INBOX_LIMIT, INBOX_STATES, inboxHasNew, inboxLink, inboxRowLabel, inboxRows, inboxSeenAt, inboxSections, inboxVisible, inboxWhen,
  inboxWords, newRowIds, parseSeenAt,
} from "../src/inbox.ts";
import { pushLink } from "../src/push.ts";
import { pushText } from "../src/push-text.ts";
import { pluralForm } from "../src/i18n.ts";
import { DEFAULT_NOTIFICATIONS } from "../src/preferences.ts";

const NOW = Date.parse("2027-01-14T12:00:00Z");
const ago = (min) => new Date(NOW - min * 60_000).toISOString();
let n = 0;
const item = (kind, payload = {}, minutes = 5) => ({ id: `i${++n}`, kind, payload, createdAt: ago(minutes), sentAt: ago(minutes - 1) });

const adultPrefs = { ...DEFAULT_NOTIFICATIONS };
const ctx = (more = {}) => ({
  lang: "en-GB",
  minor: false,
  prefs: adultPrefs,
  blocked: new Set(),
  names: new Map([["sam", "Sam"], ["kit", "Kit"]]),
  groups: new Map([["g1", "Cambridge Lifters"]]),
  myGroups: new Set(["g1"]),
  chats: new Set(["c1"]),
  friends: new Set(["sam"]),
  ...more,
});

describe("inbox: which rows show", () => {
  it("only sent items count, and the api reads only those", () => {
    expect(INBOX_STATES).toEqual(["sent"]);
  });

  it("never shows a development test push", () => {
    expect(inboxRows([item("test")], ctx())).toEqual([]);
  });

  it("hides anything from a member since blocked", () => {
    const rows = inboxRows([item("message", { from: "sam", chat: "c1" }), item("nudge", { from: "kit" })], ctx({ blocked: new Set(["sam"]) }));
    expect(rows.map((r) => r.title)).toEqual(["Kit nudged you"]);
  });

  it("under 18s: no social or messaging rows until they chose them, and only the ones still on", () => {
    const young = { ...adultPrefs, socialChosen: false };
    const items = [item("message", { from: "sam", chat: "c1" }), item("friend_request", { from: "kit" }), item("league_result", { tier: "Gold", outcome: "stayed", rank: 4 })];
    expect(inboxRows(items, ctx({ minor: true, prefs: young })).map((r) => r.title)).toEqual(["Staying in Gold"]);
    const chose = { ...adultPrefs, socialChosen: true, squadMessages: true, friendRequests: false };
    expect(inboxRows(items, ctx({ minor: true, prefs: chose })).map((r) => r.title)).toEqual(["Sam", "Staying in Gold"]);
  });

  it("under 18s never see offers; adults see the offer they were sent", () => {
    const offer = item("offer");
    expect(inboxVisible(offer, ctx({ minor: true, prefs: { ...adultPrefs, newsOffers: true, socialChosen: true } }))).toBe(false);
    expect(inboxVisible(offer, ctx())).toBe(true);
  });

  it("an adult's rows stay after they turn a switch off: they were sent", () => {
    expect(inboxRows([item("comment", { from: "sam", post: "p1" })], ctx({ prefs: { ...adultPrefs, likesComments: false } }))).toHaveLength(1);
  });

  it("a moderators' note shows, with no reason in it", () => {
    const [row] = inboxRows([item("warning", { reason: "harassment", from: "sam" })], ctx());
    expect(row).toMatchObject({ title: "A note from 4Core", body: "Open Squad to read it." });
    expect(JSON.stringify(row)).not.toContain("harassment");
  });
});

describe("inbox: the words are the push's own", () => {
  const cases = [
    ["friend_request", { from: "sam" }], ["friend_accepted", { from: "sam" }], ["nudge", { from: "sam" }], ["comment", { from: "sam", post: "p1" }],
    ["league_result", { tier: "Gold", outcome: "promoted", rank: 2 }], ["group_invite", { from: "sam", group: "g1" }], ["group_joined", { from: "sam", group: "g1" }],
    ["group_leader", { group: "g1" }], ["message", { from: "sam", chat: "c1" }], ["message", { from: "sam", chat: "c1", kind: "photo" }],
    ["challenge", { type: "one_on_one_invite", from: "sam", metric: "cores" }], ["nudge", { type: "together_invite", from: "sam", code: "K7QM4X", session: "s1" }], ["warning", {}], ["offer", {}],
  ];
  it("matches pushText for every kind, with the same names", () => {
    for (const [kind, payload] of cases) {
      const words = inboxWords({ id: "x", kind, payload, createdAt: ago(1), sentAt: null }, ctx());
      const names = { from: payload.from ? ctx().names.get(payload.from) ?? null : null, group: payload.group ? ctx().groups.get(payload.group) ?? null : null };
      expect(words).toEqual(pushText(kind, payload, names, "en-GB"));
    }
  });

  it("a message or photo names only the sender, never what was written", () => {
    const words = inboxWords(item("message", { from: "sam", chat: "c1", kind: "photo", body: "secret words", text: "secret words" }), ctx());
    expect(words).toEqual({ title: "Sam", body: "Sent you a photo." });
  });

  it("a sender the phone cannot name is “A friend”, as the push says with no name", () => {
    expect(inboxWords(item("friend_request", { from: "stranger" }), ctx()).body).toBe("A friend wants to be friends on 4Core.");
  });

  it("never adds food, body, health or Strava data the push did not say", () => {
    const extra = { from: "sam", chat: "c1", kcal: 2400, weightKg: 81.5, bodyFat: 18, heartRate: 151, strava: { activity: 99, distance: 5000 }, title: "Ate 2400 kcal", body: "Weighs 81.5 kg" };
    const [row] = inboxRows([item("message", extra)], ctx());
    expect(row.title + row.body).toBe("SamSent you a message.");
    expect(JSON.stringify(row)).not.toMatch(/2400|81\.5|kcal|kg|151|strava|5000/i);
  });
});

describe("inbox: a kind this build does not know (coach, recap and the rest)", () => {
  it("shows its saved words when it has them, and opens a safe path", () => {
    const [row] = inboxRows([item("coach", { title: "Your plan for today", body: "Upper A, 45 minutes.", url: "/" })], ctx());
    expect(row).toMatchObject({ title: "Your plan for today", body: "Upper A, 45 minutes.", link: "/" });
  });

  it("is hidden when it has no saved words, and never shows a key", () => {
    expect(inboxRows([item("coach", { type: "session", minutes: 45 }), item("recap", {})], ctx())).toEqual([]);
  });

  it("an unsafe link goes to Today", () => {
    expect(inboxLink(item("recap", { title: "a", body: "b", url: "https://example.com" }), ctx())).toBe("/");
  });

  it("from a blocked member, or about someone for an under 18 who has not chosen social pushes, it is hidden", () => {
    const x = item("cheer", { from: "sam", title: "Sam cheered", body: "Well done." });
    expect(inboxVisible(x, ctx({ blocked: new Set(["sam"]) }))).toBe(false);
    expect(inboxVisible(x, ctx({ minor: true, prefs: { ...adultPrefs, socialChosen: false } }))).toBe(false);
    expect(inboxVisible(x, ctx())).toBe(true);
  });
});

describe("inbox: where a tap goes", () => {
  it("goes where the push went", () => {
    for (const [kind, payload] of [["message", { chat: "c1", from: "sam" }], ["comment", { post: "p1" }], ["group_joined", { group: "g1" }], ["league_result", {}], ["friend_accepted", { from: "sam" }], ["nudge", { type: "together_invite", code: "K7QM4X", session: "s1" }]]) {
      expect(inboxLink({ id: "x", kind, payload, createdAt: ago(1), sentAt: null }, ctx())).toBe(pushLink({ kind, payload }));
    }
  });

  it("a deleted or left group, a chat they left, or someone no longer a friend opens the list instead of a broken screen", () => {
    expect(inboxLink(item("group_leader", { group: "gone" }), ctx())).toBe("/squad?segment=groups");
    expect(inboxLink(item("message", { chat: "gone", from: "sam" }), ctx())).toBe("/squad/chats");
    expect(inboxLink(item("friend_accepted", { from: "kit" }), ctx())).toBe("/squad?segment=friends");
  });

  it("leaves links alone when the lists are not known", () => {
    expect(inboxLink(item("group_leader", { group: "gone" }), ctx({ myGroups: null }))).toBe("/squad/group/gone");
  });

  it("a deleted post still opens the post screen, which says it is not there", () => {
    expect(inboxLink(item("comment", { post: "gone", from: "sam" }), ctx())).toBe("/squad/post/gone");
  });
});

describe("inbox: order, grouping, cap and new", () => {
  it("newest first, by when it was sent, at most the cap", () => {
    const items = Array.from({ length: 80 }, (_, i) => item("nudge", { from: "sam" }, 10 + i * 30));
    const rows = inboxRows([...items].reverse(), ctx());
    expect(rows).toHaveLength(INBOX_LIMIT);
    expect(rows.every((r, i) => i === 0 || rows[i - 1].at >= r.at)).toBe(true);
  });

  it("groups Today and Earlier in the member's time zone, leaving empty groups out", () => {
    const rows = inboxRows([item("nudge", { from: "sam" }, 30), item("nudge", { from: "sam" }, 60 * 20)], ctx());
    expect(inboxSections(rows, NOW, "Europe/London").map((s) => [s.key, s.rows.length])).toEqual([["today", 1], ["earlier", 1]]);
    expect(inboxSections(rows.slice(0, 1), NOW, "Europe/London").map((s) => s.key)).toEqual(["today"]);
    expect(inboxSections([], NOW, "Europe/London")).toEqual([]);
    // 11:30 UTC is already tomorrow in Auckland at 01:00 on the 15th: both are today there only if the same date.
    expect(inboxSections(rows, NOW, "Pacific/Auckland").map((s) => s.key)).toEqual(["today", "earlier"]);
  });

  it("new since the last look; before any look, everything is new", () => {
    const rows = inboxRows([item("nudge", { from: "sam" }, 5), item("nudge", { from: "sam" }, 120)], ctx());
    expect(newRowIds(rows, null).size).toBe(2);
    expect(newRowIds(rows, NOW - 60 * 60_000).size).toBe(1);
    expect(inboxHasNew(rows, NOW)).toBe(false);
    expect(inboxHasNew([], null)).toBe(false);
  });

  it("the seen mark moves forward only", () => {
    const rows = inboxRows([item("nudge", { from: "sam" }, 5)], ctx());
    expect(inboxSeenAt(rows, null)).toBe(rows[0].at);
    expect(inboxSeenAt(rows, NOW + 1000)).toBe(NOW + 1000);
    expect(inboxSeenAt([], 42)).toBe(42);
    expect(parseSeenAt("abc")).toBe(null);
    expect(parseSeenAt(null)).toBe(null);
    expect(parseSeenAt(String(NOW))).toBe(NOW);
  });

  it("says when: the time today, Yesterday, else a short date", () => {
    expect(inboxWhen(NOW - 30 * 60_000, NOW, "Europe/London")).toBe("11:30");
    expect(inboxWhen(NOW - 24 * 3_600_000, NOW, "Europe/London")).toBe("Yesterday");
    expect(inboxWhen(NOW - 3 * 24 * 3_600_000, NOW, "Europe/London")).toBe("Mon 11 Jan");
    expect(inboxWhen(NOW - 30 * 60_000, NOW, "Not/AZone")).toBe("11:30");
  });

  it("a row reads as one sentence to a screen reader", () => {
    const row = { id: "x", title: "Sam", body: "Sent you a message.", at: NOW, link: "/" };
    expect(inboxRowLabel(row, true, "11:30")).toBe("New. Sam. Sent you a message. 11:30.");
  });
});

describe("inbox: the level beside the streak", () => {
  it("shows the level, 1 for a brand-new member", () => {
    expect(headerLevel(undefined)).toEqual({ level: 1, label: "Level 1, Rookie" });
    expect(headerLevel(0).level).toBe(1);
    expect(headerLevel(12)).toEqual({ level: 12, label: "Level 12, Contender" });
  });
});

describe("inbox: the words", () => {
  const words = JSON.stringify(JSON.parse(readFileSync(join(import.meta.dir, "..", "languages", "en-GB", "inbox.json"), "utf8")));
  it("no em dashes, emoji, straight apostrophes or forever", () => {
    expect(words).not.toMatch(/—|forever/i);
    expect(words).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(words.replace(/\\"/g, "")).not.toMatch(/[a-z]'[a-z]/i);
  });
});

describe("inbox: words with a count on the phone", () => {
  it("still words a league result where Intl.PluralRules is missing (Hermes)", () => {
    const saved = Intl.PluralRules;
    try {
      Intl.PluralRules = undefined;
      expect(pluralForm("en-GB", 1)).toBe("one");
      expect(pluralForm("en-GB", 4)).toBe("other");
      const [row] = inboxRows([item("league_result", { tier: "Gold", outcome: "stayed", rank: 4 })], ctx());
      expect(row.title).toBe("Staying in Gold");
    } finally {
      Intl.PluralRules = saved;
    }
  });
});
