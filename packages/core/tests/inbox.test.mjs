import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  headerLevel, INBOX_LIMIT, INBOX_LOOK_START, INBOX_STATES, inboxHasNew, inboxLink, inboxLookStep, inboxReach, inboxRowLabel, inboxRows, inboxSeenAt, inboxSections,
  inboxVisible, inboxWhen, inboxWords, newRowIds, parseSeenAt, unreadChatIds, wordsHaveHole,
  inboxSquadSection,
} from "../src/inbox.ts";
import { tabBadge } from "../src/messages.ts";
import { pushLink } from "../src/push.ts";
import { pushText } from "../src/push-text.ts";
import { FALLBACK_PLURAL_RULES, LANGUAGES } from "../src/i18n.ts";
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
  it("matches pushText for every kind, with the same names (a friend request not yet answered)", () => {
    for (const [kind, payload] of cases) {
      const words = inboxWords({ id: "x", kind, payload, createdAt: ago(1), sentAt: null }, ctx({ friends: new Set() }));
      const names = { from: payload.from ? ctx().names.get(payload.from) ?? null : null, group: payload.group ? ctx().groups.get(payload.group) ?? null : null };
      expect(words).toEqual(pushText(kind, payload, names, "en-GB"));
    }
  });

  it("a message or photo names only the sender, never what was written", () => {
    const words = inboxWords(item("message", { from: "sam", chat: "c1", kind: "photo", body: "secret words", text: "secret words" }), ctx());
    expect(words).toEqual({ title: "Sam", body: "Sent you a photo." });
  });

  it("a sender the phone cannot name is “A friend”, as the push says with no name", () => {
    expect(inboxWords(item("nudge", { from: "stranger" }), ctx()).title).toBe("A friend nudged you");
  });

  it("a friend request from someone with no name says so plainly, never “A friend wants to be friends”", () => {
    expect(inboxWords(item("friend_request", { from: "stranger" }), ctx())).toEqual({ title: "Friend request", body: "Someone sent you a friend request." });
    expect(inboxWords(item("friend_request", { from: "blank" }), ctx({ names: new Map([["blank", "  "]]) })).body).toBe("Someone sent you a friend request.");
    expect(inboxWords(item("friend_request", {}), ctx()).body).toBe("Someone sent you a friend request.");
    // Named, it is the push's own words.
    expect(inboxWords(item("friend_request", { from: "sam" }), ctx({ friends: new Set() })).body).toBe("Sam wants to be friends on 4Core.");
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

describe("inbox: the level in the header (its own flag)", () => {
  it("is words, Level 1 for a brand-new member, spoken the same", () => {
    expect(headerLevel(undefined)).toEqual({ level: 1, text: "Level 1", label: "Level 1" });
    expect(headerLevel(0).level).toBe(1);
    expect(headerLevel(12)).toEqual({ level: 12, text: "Level 12", label: "Level 12" });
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
  // A fresh process, so no plural rule is cached from earlier tests, as on a phone that has just started.
  it("still words a league result and a message count where Intl.PluralRules is missing (Hermes)", () => {
    const src = join(import.meta.dir, "..", "src");
    const script = `
      delete Intl.PluralRules;
      const { pluralForm } = await import(${JSON.stringify(join(src, "i18n.ts"))});
      const { inboxRows } = await import(${JSON.stringify(join(src, "inbox.ts"))});
      const { DEFAULT_NOTIFICATIONS } = await import(${JSON.stringify(join(src, "preferences.ts"))});
      const at = new Date().toISOString();
      const ctx = { lang: "en-GB", minor: false, prefs: DEFAULT_NOTIFICATIONS, blocked: new Set(), names: new Map([["sam", "Sam"]]), groups: new Map(), myGroups: null, chats: null, friends: null };
      const rows = inboxRows([
        { id: "a", kind: "league_result", payload: { tier: "Gold", outcome: "stayed", rank: 4 }, createdAt: at, sentAt: at },
        { id: "b", kind: "message", payload: { from: "sam", chat: "c" }, createdAt: at, sentAt: at },
        { id: "c", kind: "message", payload: { from: "sam", chat: "c" }, createdAt: at, sentAt: at },
      ], ctx);
      console.log(JSON.stringify({ missing: typeof Intl.PluralRules, one: pluralForm("en-GB", 1), other: pluralForm("en-GB", 4), rows: rows.map((r) => r.title + "|" + r.body) }));
    `;
    const run = Bun.spawnSync([process.execPath, "-e", script], { stderr: "pipe" });
    expect(run.stderr.toString()).toBe("");
    expect(JSON.parse(run.stdout.toString())).toEqual({ missing: "undefined", one: "one", other: "other", rows: ["Staying in Gold|Your league week is over. See where you finished.", "Sam|Sent you 2 messages."] });
  });

  it("every language has a plural rule for the phone, so none silently gets English's", () => {
    for (const language of LANGUAGES) {
      const base = language.locale.split("-")[0];
      if (!FALLBACK_PLURAL_RULES[base]) throw new Error(`add a plural rule for ${language.code} (${base}) in FALLBACK_PLURAL_RULES`);
    }
  });
});

describe("inbox: never a sentence with a hole in it", () => {
  const KINDS = ["friend_request", "friend_accepted", "nudge", "comment", "league_result", "group_invite", "group_joined", "group_leader", "message", "challenge", "warning", "offer"];
  const empty = ctx({ names: new Map(), groups: new Map() });
  const payloads = [
    {}, { from: "nobody" }, { group: "gone" }, { from: "nobody", group: "gone", chat: "c9", post: "p9" },
    { type: "one_on_one_invite" }, { type: "one_on_one_result" }, { type: "together_invite" }, { kind: "photo" },
    { tier: "Plutonium", outcome: "sideways", rank: "x", metric: "juggling", type: "mystery" }, { tier: 7, outcome: null, rank: null },
  ];

  it("every kind, with every slot missing or junk, reads whole or is hidden", () => {
    for (const kind of KINDS) {
      for (const payload of payloads) {
        const words = inboxWords({ id: "x", kind, payload, createdAt: ago(1), sentAt: null }, empty);
        if (words === null) continue;
        expect({ kind, payload, words, hole: wordsHaveHole(words) }).toEqual({ kind, payload, words, hole: false });
        expect(words.title.trim()).not.toBe("");
      }
    }
  });

  it("a group they left, declined or could not look up has its own words, never a blank", () => {
    expect(inboxWords(item("group_invite", { from: "sam", group: "gone" }), ctx())).toEqual({ title: "Group invite", body: "Sam invited you to a group." });
    expect(inboxWords(item("group_joined", { from: "kit", group: "gone" }), ctx())).toEqual({ title: "Your group", body: "Kit joined your group." });
    expect(inboxWords(item("group_leader", { group: "gone" }), ctx())).toEqual({ title: "Your group", body: "You’re now a group leader." });
    expect(inboxWords(item("group_joined", { group: "g1", from: "x" }), ctx())).toEqual({ title: "Cambridge Lifters", body: "A friend joined the group." });
  });

  it("a league result with an unknown league is hidden, not “Up to ”", () => {
    expect(inboxWords(item("league_result", { outcome: "promoted" }), ctx())).toBe(null);
    expect(inboxWords(item("league_result", { tier: "Plutonium", outcome: "promoted" }), ctx())).toBe(null);
  });

  it("finds the holes it is meant to", () => {
    for (const bad of [" x", "x ", "to .", "a  b", "{{group}}", "undefined", "game:tiers.plutonium", "tiers.plutonium", "notifications:push.x.title", ""]) {
      expect(wordsHaveHole({ title: bad, body: "Fine." })).toBe(true);
    }
    expect(wordsHaveHole({ title: "Sam", body: "1v1, workouts finished, 7 days. Accept within 48 hours." })).toBe(false);
  });

  it("a real name with dots, colons, spaces or braces never hides a row: holes are looked for with stand-in names", () => {
    const odd = ["run.club", "the a.m. crew", "gym:legs", "o.k", "to .", " Lead", "Trail ", "Mr: X", "{{x}}", "", "   ", "\u00a0"];
    const kinds = [["friend_request", { from: "p" }], ["message", { from: "p", chat: "c1" }], ["group_joined", { from: "p", group: "g" }], ["group_invite", { from: "p", group: "g" }], ["group_leader", { group: "g" }]];
    const none = ctx({ names: new Map(), groups: new Map() });
    for (const name of odd) {
      const c = ctx({ names: new Map([["p", name]]), groups: new Map([["g", name]]) });
      const real = name.trim() || null;
      for (const [kind, payload] of kinds) {
        const words = inboxWords({ id: "x", kind, payload, createdAt: ago(1), sentAt: null }, c);
        // A padded name shows trimmed; a blank one reads as no name at all (“A friend”, or the group's no-name words).
        const expected = real === null ? inboxWords({ id: "x", kind, payload, createdAt: ago(1), sentAt: null }, none) : pushText(kind, payload, { from: real, group: payload.group ? real : null }, "en-GB");
        expect({ name, kind, words }).toEqual({ name, kind, words: expected });
        expect({ name, kind, hole: words !== null && /^\s|\s$|\s\s|\s[.,]|\|\s|\s\|/.test((words.title + "|" + words.body).split(real ?? "\u0000").join("X")) }).toEqual({ name, kind, hole: false });
      }
      // Chat rows with a count, and “… and others”, carry the same name.
      const rows = inboxRows([item("message", { from: "p", chat: "c1" }, 5), item("message", { from: "p", chat: "c1" }, 6), item("message", { from: "q", chat: "c2" }, 7), item("message", { from: "p", chat: "c2" }, 8)], ctx({ names: new Map([["p", name], ["q", name]]) }));
      for (const r of rows) expect({ name, title: r.title, body: r.body, hole: wordsHaveHole({ title: r.title.split(real ?? "\u0000").join("X"), body: r.body.split(real ?? "\u0000").join("X") }) }).toEqual({ name, title: r.title, body: r.body, hole: false });
      if (real === null) expect(rows.map((r) => r.body)).toEqual(["Sent you 2 messages.", "A friend and others sent 2 messages."]);
    }
  });

  it("an unknown kind's saved words with a hole are hidden too", () => {
    expect(inboxRows([item("coach", { title: "Hi {{name}}", body: "Your plan is ready." })], ctx())).toEqual([]);
  });
});

describe("inbox: one row per chat", () => {
  it("messages and photos in one chat are one row, the newest, with how many", () => {
    const rows = inboxRows([item("message", { from: "sam", chat: "c1" }, 5), item("message", { from: "sam", chat: "c1", kind: "photo" }, 20), item("message", { from: "sam", chat: "c1" }, 40), item("nudge", { from: "kit" }, 10)], ctx());
    expect(rows.map((r) => [r.title, r.body])).toEqual([["Sam", "Sent you 3 messages."], ["Kit nudged you", "Time to train?"]]);
    expect(rows[0].at).toBe(Date.parse(ago(4)));
    expect(rows[0].link).toBe("/squad/chat/c1");
  });

  it("one message stays the push's own words; another chat is its own row", () => {
    const rows = inboxRows([item("message", { from: "sam", chat: "c1" }, 5), item("message", { from: "kit", chat: "c2" }, 6)], ctx());
    expect(rows.map((r) => r.body)).toEqual(["Sent you a message.", "Sent you a message."]);
  });

  it("a group chat with more than one sender names the newest and says others, never what was said", () => {
    const rows = inboxRows([item("message", { from: "sam", chat: "c1", text: "secret" }, 5), item("message", { from: "kit", chat: "c1" }, 9)], ctx());
    expect(rows.map((r) => [r.title, r.body])).toEqual([["Messages", "Sam and others sent 2 messages."]]);
    expect(JSON.stringify(rows)).not.toContain("secret");
  });

  it("a blocked sender's messages are not counted", () => {
    const rows = inboxRows([item("message", { from: "sam", chat: "c1" }, 5), item("message", { from: "kit", chat: "c1" }, 9)], ctx({ blocked: new Set(["kit"]) }));
    expect(rows.map((r) => r.body)).toEqual(["Sent you a message."]);
  });

  it("a chat's row carries its chat, so the bell can agree with Squad", () => {
    const rows = inboxRows([item("message", { from: "sam", chat: "c1" }, 5), item("nudge", { from: "kit" }, 9)], ctx());
    expect(rows.map((r) => r.chat)).toEqual(["c1", undefined]);
  });
});

describe("inbox: group chats are the group's, never a direct message", () => {
  const group = (more = {}) => ctx({ chats: new Set(["c1", "gc"]), chatGroups: new Map([["gc", "g1"]]), ...more });

  it("one message names the group, then the sender", () => {
    const [row] = inboxRows([item("message", { from: "sam", chat: "gc" }, 5)], group());
    expect([row.title, row.body]).toEqual(["Cambridge Lifters", "Sam sent a message."]);
    expect(row.link).toBe("/squad/chat/gc");
  });

  it("a photo, several from one sender, and several senders", () => {
    expect(inboxRows([item("message", { from: "sam", chat: "gc", kind: "photo" }, 5)], group()).map((r) => r.body)).toEqual(["Sam sent a photo."]);
    expect(inboxRows([item("message", { from: "sam", chat: "gc" }, 5), item("message", { from: "sam", chat: "gc", kind: "photo" }, 6), item("message", { from: "sam", chat: "gc" }, 7)], group()).map((r) => [r.title, r.body]))
      .toEqual([["Cambridge Lifters", "Sam sent 3 messages."]]);
    expect(inboxRows([item("message", { from: "sam", chat: "gc" }, 5), item("message", { from: "kit", chat: "gc" }, 6)], group()).map((r) => [r.title, r.body]))
      .toEqual([["Cambridge Lifters", "Sam and others sent 2 messages."]]);
  });

  it("a group whose name the phone cannot see reads “Group chat”; a sender with no name is “A friend”", () => {
    const rows = inboxRows([item("message", { from: "stranger", chat: "gc" }, 5)], group({ groups: new Map() }));
    expect(rows.map((r) => [r.title, r.body])).toEqual([["Group chat", "A friend sent a message."]]);
  });

  it("never what was written, and no name but the newest sender's", () => {
    const rows = inboxRows([item("message", { from: "sam", chat: "gc", text: "secret", body: "secret" }, 5), item("message", { from: "kit", chat: "gc" }, 6)], group());
    expect(JSON.stringify(rows)).not.toMatch(/secret|Kit/);
  });

  it("a direct chat is unchanged: the sender, then what they sent you", () => {
    expect(inboxRows([item("message", { from: "sam", chat: "c1" }, 5)], group()).map((r) => [r.title, r.body])).toEqual([["Sam", "Sent you a message."]]);
  });

  it("a blocked member's group messages are not counted, and their name never shows", () => {
    const rows = inboxRows([item("message", { from: "kit", chat: "gc" }, 4), item("message", { from: "sam", chat: "gc" }, 5)], group({ blocked: new Set(["kit"]) }));
    expect(rows.map((r) => [r.title, r.body])).toEqual([["Cambridge Lifters", "Sam sent a message."]]);
  });

  it("a group or name with odd characters still reads whole", () => {
    const rows = inboxRows([item("message", { from: "p", chat: "gc" }, 5)], group({ names: new Map([["p", "o.k"]]), groups: new Map([["g1", "run.club"]]) }));
    expect(rows.map((r) => [r.title, r.body])).toEqual([["run.club", "o.k sent a message."]]);
  });

  it("under 18s who have not chosen social pushes see no group chat rows", () => {
    expect(inboxRows([item("message", { from: "sam", chat: "gc" }, 5)], group({ minor: true, prefs: { ...adultPrefs, socialChosen: false } }))).toEqual([]);
  });
});

describe("inbox: messages folded into one push still count", () => {
  const folded = (payload, minutes) => ({ ...item("message", payload, minutes), folded: true });

  it("three messages in one send run read “Sent you 3 messages.”", () => {
    const rows = inboxRows([item("message", { from: "sam", chat: "c1" }, 5), folded({ from: "sam", chat: "c1" }, 6), folded({ from: "sam", chat: "c1" }, 7)], ctx());
    expect(rows.map((r) => [r.title, r.body])).toEqual([["Sam", "Sent you 3 messages."]]);
  });

  it("a folded message never makes a row of its own, even when the push it went into was not sent", () => {
    expect(inboxRows([folded({ from: "sam", chat: "c1" }, 6)], ctx())).toEqual([]);
    const rows = inboxRows([folded({ from: "sam", chat: "c1" }, 3), item("message", { from: "sam", chat: "c1" }, 5)], ctx());
    expect(rows.map((r) => r.body)).toEqual(["Sent you a message."]);
  });

  it("folded messages from a blocked member, or for an under 18 who has not chosen them, are not counted", () => {
    const items = [item("message", { from: "sam", chat: "c1" }, 5), folded({ from: "kit", chat: "c1" }, 6)];
    expect(inboxRows(items, ctx({ blocked: new Set(["kit"]) })).map((r) => r.body)).toEqual(["Sent you a message."]);
    expect(inboxRows(items, ctx({ minor: true, prefs: { ...adultPrefs, socialChosen: false } }))).toEqual([]);
  });
});

describe("inbox: the bell and Squad's badge agree on chats", () => {
  const rows = inboxRows([item("message", { from: "sam", chat: "c1" }, 5), item("nudge", { from: "kit" }, 9)], ctx());

  it("a chat row is new only while its chat still has unread messages", () => {
    expect([...newRowIds(rows, NOW - 60 * 60_000, new Set(["c1"]))].length).toBe(2);
    expect([...newRowIds(rows, NOW - 60 * 60_000, new Set())].map((id) => rows.find((r) => r.id === id).title)).toEqual(["Kit nudged you"]);
    expect(inboxHasNew(rows.slice(0, 1), NOW - 60 * 60_000, new Set())).toBe(false);
  });

  it("counts unread chats as Squad's badge does: muted chats and read ones left out", () => {
    const chats = [{ id: "a", unread: 2, muted: false }, { id: "b", unread: 0, muted: false }, { id: "c", unread: 4, muted: true }];
    expect([...unreadChatIds(chats)]).toEqual(["a"]);
    expect(tabBadge(chats)).toBe("2");
  });

  it("when the chats are not known, it is new by time alone", () => {
    expect(newRowIds(rows, NOW - 60 * 60_000, null).size).toBe(2);
    expect(newRowIds(rows, NOW - 60 * 60_000).size).toBe(2);
  });
});

describe("inbox: rows are seen only while the member is looking", () => {
  // Runs the screen's steps in order: each step is what the screen knows at that moment. Returns the saved last look
  // after each step and what the screen showed as new.
  const run = (steps, seenAt = null) => {
    let look = INBOX_LOOK_START;
    let saved = seenAt;
    const out = [];
    for (const s of steps) {
      const next = inboxLookStep(look, { looking: s.looking, ready: s.ready ?? true, rows: s.rows, seenAt: saved });
      look = next.look;
      if (next.mark !== null) saved = next.mark;
      out.push({ saved, dots: look.looking ? [...newRowIds(s.rows, look.before ?? null)].length : null, bell: inboxHasNew(s.rows, saved) });
    }
    return out;
  };
  const at = (minutesAgo) => item("nudge", { from: "sam" }, minutesAgo);
  const old = inboxRows([at(120), at(90)], ctx());
  const three = inboxRows([at(3), at(2), at(1), at(120), at(90)], ctx());

  it("the tester's run: open the inbox, go to Today, background, three arrive, foreground: the bell lights and the rows are new", () => {
    const out = run([
      { looking: true, rows: old }, // opens the inbox
      { looking: false, rows: old }, // back to Today
      { looking: false, rows: old }, // the app goes to the background
      { looking: false, rows: three }, // back to the front: the refetch brings three new rows, the inbox not on screen
      { looking: true, rows: three }, // opens the inbox again
    ], null);
    expect(out[1].saved).toBe(old[0].at);
    expect(out[3]).toEqual({ saved: old[0].at, dots: null, bell: true });
    expect(out[4].dots).toBe(3);
  });

  it("the inbox left mounted under another screen marks nothing when rows arrive", () => {
    const out = run([{ looking: true, rows: old }, { looking: false, rows: old }, { looking: false, rows: three }, { looking: false, rows: three }]);
    expect(out.at(-1).bell).toBe(true);
    expect(out.at(-1).saved).toBe(old[0].at);
  });

  it("rows that arrive while the member is looking show as new, and are seen when they leave", () => {
    const out = run([{ looking: true, rows: old }, { looking: true, rows: three }, { looking: false, rows: three }], old[0].at);
    expect(out[0].dots).toBe(0);
    expect(out[1].dots).toBe(3);
    expect(out[1].saved).toBe(old[0].at);
    expect(out[2]).toMatchObject({ saved: three[0].at, bell: false });
  });

  it("the app going to the background ends the look; coming back starts a new one, measured from then", () => {
    const out = run([{ looking: true, rows: old }, { looking: false, rows: old }, { looking: true, rows: old }, { looking: true, rows: three }]);
    expect(out[1].saved).toBe(old[0].at);
    expect(out[2].dots).toBe(0);
    expect(out[3].dots).toBe(3);
  });

  it("no look starts while the rows or the saved last look are loading, so nothing is marked early", () => {
    expect(inboxLookStep(INBOX_LOOK_START, { looking: true, ready: false, rows: [], seenAt: null })).toEqual({ look: INBOX_LOOK_START, mark: null });
    expect(inboxLookStep(INBOX_LOOK_START, { looking: true, ready: true, rows: old, seenAt: undefined })).toEqual({ look: INBOX_LOOK_START, mark: null });
  });

  it("the mark only moves forward", () => {
    const later = old[0].at + 60_000;
    const out = run([{ looking: true, rows: old }, { looking: false, rows: old }], later);
    expect(out[1].saved).toBe(later);
  });
});

describe("inbox: who it is for", () => {
  it("Squad pushes for an adult with Squad on or an under 18 who chose them; otherwise league results and notes", () => {
    expect(inboxReach({ minor: false, squadOn: true, socialChosen: false })).toBe("social");
    expect(inboxReach({ minor: false, squadOn: null, socialChosen: false })).toBe("social");
    expect(inboxReach({ minor: false, squadOn: false, socialChosen: true })).toBe("quiet");
    expect(inboxReach({ minor: true, squadOn: true, socialChosen: false })).toBe("quiet");
    expect(inboxReach({ minor: true, squadOn: true, socialChosen: true })).toBe("social");
  });
});

describe("inbox: edges", () => {
  it("a row sent exactly at the last look is not new", () => {
    const rows = inboxRows([item("nudge", { from: "sam" }, 5)], ctx());
    expect(newRowIds(rows, rows[0].at).size).toBe(0);
    expect(newRowIds(rows, rows[0].at - 1).size).toBe(1);
  });

  it("an unknown kind never opens a member, a post or a chat, so never someone since blocked", () => {
    for (const url of ["/squad/member/kit", "/squad/post/p1", "/squad/chat/c1"]) {
      expect(inboxLink(item("cheer", { title: "a", body: "b", url }), ctx({ blocked: new Set(["kit"]) }))).toBe("/");
    }
    expect(inboxLink(item("coach", { title: "a", body: "b", url: "/squad" }), ctx())).toBe("/squad");
  });
});

describe("inbox: which Squad section a row opens", () => {
  it("each Squad row names its own section, from the push's own link", () => {
    const section = (kind, payload) => inboxSquadSection(inboxLink(item(kind, payload), ctx()));
    expect(section("league_result", { tier: "Silver", outcome: "promoted", rank: 2 })).toBe("league");
    expect(section("friend_request", { from: "kit" })).toBe("friends");
    expect(section("friend_accepted", { from: "kit" })).toBe("friends");
    expect(section("group_leader", { group: "gone" })).toBe("groups");
    expect(section("nudge", { from: "sam" })).toBe(null);
    expect(section("message", { from: "sam", chat: "c1" })).toBe(null);
  });

  it("plain Squad is the feed; anything else on Squad is the feed; other screens are none", () => {
    expect(inboxSquadSection("/squad")).toBe("feed");
    expect(inboxSquadSection("/squad?segment=groups")).toBe("groups");
    expect(inboxSquadSection("/squad?segment=nonsense")).toBe("feed");
    expect(inboxSquadSection("/")).toBe(null);
    expect(inboxSquadSection("/squad/chats")).toBe(null);
  });
});

describe("inbox: a friend request they answered", () => {
  it("reads as answered once they are friends, and as a request until then", () => {
    expect(inboxWords(item("friend_request", { from: "sam" }), ctx())).toEqual({ title: "Friend request", body: "You’re now friends with Sam." });
    expect(inboxWords(item("friend_request", { from: "kit" }), ctx()).body).toBe("Kit wants to be friends on 4Core.");
    expect(inboxWords(item("friend_request", { from: "zed" }), ctx({ friends: new Set(["zed"]) }))).toEqual({ title: "Friend request", body: "You’re now friends." });
    expect(inboxWords(item("friend_request", { from: "sam" }), ctx({ friends: null })).body).toBe("Sam wants to be friends on 4Core.");
  });
});
