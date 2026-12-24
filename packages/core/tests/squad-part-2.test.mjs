import { describe, expect, test } from "vitest";
import {
  GROUP_COLOURS, GROUP_MAX, groupFull, groupInviteMessage, groupLink, groupPowers, groupSize, groupSummary, groupTable,
  isGroupColour, ownerAfterLeaving, parseGroupCode, tidyGroupDescription, tidyGroupName,
} from "../src/groups.ts";
import {
  canSend, chatPreview, chatTime, isReaction, MESSAGES_AN_HOUR, QUICK_ACTIONS, quickAction, reactionSummary, readReceipt, tabBadge, unreadCount,
} from "../src/messages.ts";
import {
  availableChallenges, challengeById, challengeDates, challengeEndsOn, challengeProgress, challengeStatus, challengeTable, challengeTimeLeft, CHALLENGES, progressLabel,
} from "../src/challenges.ts";
import { aiImageVerdict, aiTextVerdict, alertDelivery, minorsAlertLine, stravaPostSupport, urgentFoundBy, isLiveBackEnd, isTestData, TEST_DATA, confirmAction, HELD_REPEAT_WINDOW_MS, heldRepeatLabel, heldTextKey, isHeldRepeat, itemWords, HELD_COPY, KEEP_FRIENDLY, logLine, moderateText, QUEUE_ACTIONS, queueOrder } from "../src/moderation.ts";
import { replayGame, socialAwardsFromRows } from "../src/game-replay.ts";
import { JAKE_PROFILE } from "../src/goals.ts";
import { AVATAR_COLOURS, DEFAULT_POST_VISIBILITY, POST_VISIBILITIES } from "../src/squad.ts";
import { placeText } from "../src/league-week.ts";

const NO_EMOJI = /\p{Extended_Pictographic}/u;

describe("groups", () => {
  test("up to 20 members, shown as 12 of 20", () => {
    expect(GROUP_MAX).toBe(20);
    expect(groupSize(12)).toBe("12 of 20");
    expect(groupFull(19)).toBe(false);
    expect(groupFull(20)).toBe(true);
    expect(groupSummary(12, "Sam")).toBe("12 of 20 · Group leader: Sam");
    expect(groupSummary(3, null)).toBe("3 of 20");
  });

  test("colours are the avatar colours, readable with white text", () => {
    expect(GROUP_COLOURS.map((c) => c.hex)).toEqual([...AVATAR_COLOURS]);
    expect(isGroupColour("#5802ae")).toBe(true);
    expect(isGroupColour("#ffffff")).toBe(false);
  });

  test("names and descriptions are tidied and cut to length", () => {
    expect(tidyGroupName("  Monday   lifters \n")).toBe("Monday lifters");
    expect(tidyGroupName("   ")).toBeNull();
    expect(tidyGroupName("x".repeat(60))).toHaveLength(40);
    expect(tidyGroupDescription("a\n\n\n\nb")).toBe("a\n\nb");
    expect(tidyGroupDescription("y".repeat(300))).toHaveLength(200);
  });

  test("invite codes come as a code or a link", () => {
    expect(parseGroupCode("abcd-2345")).toBe("ABCD2345");
    expect(parseGroupCode(groupLink("ABCD2345"))).toBe("ABCD2345");
    expect(parseGroupCode("ABCD1234")).toBeNull(); // 1 is never in a code
    expect(groupInviteMessage("Monday lifters", "ABCD2345")).toContain("https://app.4corefuel.com/group/ABCD2345");
    expect(groupInviteMessage("Monday lifters", "ABCD2345")).toContain("ABCD-2345");
  });

  test("ownership passes to the longest-standing member; the last one out ends the group", () => {
    const members = [
      { userId: "owner", joinedAt: 1 },
      { userId: "later", joinedAt: 30 },
      { userId: "early", joinedAt: 10 },
    ];
    expect(ownerAfterLeaving(members, "owner", "later")).toBe("owner");
    expect(ownerAfterLeaving(members, "owner", "owner")).toBe("early");
    expect(ownerAfterLeaving([{ userId: "a", joinedAt: 5 }, { userId: "b", joinedAt: 5 }, { userId: "o", joinedAt: 1 }], "o", "o")).toBe("a");
    expect(ownerAfterLeaving([{ userId: "only", joinedAt: 1 }], "only", "only")).toBeNull();
  });

  test("only owners rename and remove; anyone can share the link and leave", () => {
    expect(groupPowers("owner")).toMatchObject({ rename: true, removeMembers: true, shareLink: true, leave: true });
    expect(groupPowers("member")).toMatchObject({ rename: false, removeMembers: false, shareLink: true, leave: true });
  });

  test("the leaderboard is by weekly XP, with shared places", () => {
    const t = groupTable([
      { userId: "a", firstName: "Amy", weeklyXp: 200 },
      { userId: "b", firstName: "Ben", weeklyXp: 450 },
      { userId: "c", firstName: "Cal", weeklyXp: 200 },
    ]);
    expect(t.map((r) => r.firstName)).toEqual(["Ben", "Amy", "Cal"]);
    expect(t.map((r) => placeText(r))).toEqual(["1", "=2", "=2"]);
  });
});

describe("chats", () => {
  test("60 messages an hour", () => expect(MESSAGES_AN_HOUR).toBe(60));

  test("quick actions and reactions are words, never emoji", () => {
    expect(QUICK_ACTIONS.map((q) => q.label)).toEqual(["Nudge", "Cheer", "Train together?"]);
    expect(quickAction("train")?.body).toBe("Train together?");
    expect(quickAction("text")).toBeNull();
    for (const q of QUICK_ACTIONS) expect(NO_EMOJI.test(q.body + q.label)).toBe(false);
    expect(isReaction("fire")).toBe(true);
    expect(isReaction("thumbs")).toBe(false);
  });

  test("reactions add up, most used first, and show your own", () => {
    const s = reactionSummary([
      { userId: "me", reaction: "fire" },
      { userId: "sam", reaction: "strong" },
      { userId: "amy", reaction: "strong" },
    ], "me");
    expect(s).toEqual([
      { reaction: "strong", label: "Strong", count: 2, mine: false },
      { reaction: "fire", label: "Fire", count: 1, mine: true },
    ]);
  });

  test("read receipts", () => {
    expect(readReceipt(100, [null], "direct")).toBe("Sent");
    expect(readReceipt(100, [99], "direct")).toBe("Sent");
    expect(readReceipt(100, [100], "direct")).toBe("Read");
    expect(readReceipt(100, [150, null, 90], "group")).toBe("Read by 1");
    expect(readReceipt(100, [150, 120], "group")).toBe("Read by everyone");
  });

  test("unread counts skip your own messages, and muted chats stay off the tab", () => {
    const msgs = [{ userId: "sam", at: 10 }, { userId: "me", at: 20 }, { userId: "sam", at: 30 }];
    expect(unreadCount(msgs, "me", null)).toBe(2);
    expect(unreadCount(msgs, "me", 15)).toBe(1);
    expect(tabBadge([{ unread: 2, muted: false }, { unread: 5, muted: true }])).toBe("2");
    expect(tabBadge([{ unread: 0, muted: false }])).toBeNull();
    expect(tabBadge([{ unread: 120, muted: false }])).toBe("99+");
  });

  test("previews name the sender in groups and for your own messages", () => {
    expect(chatPreview(null, "direct")).toBe("Say hello.");
    expect(chatPreview({ kind: "text", body: "On my\nway", mine: false, firstName: "Sam" }, "direct")).toBe("On my way");
    expect(chatPreview({ kind: "text", body: "Hi", mine: true, firstName: "Jake" }, "direct")).toBe("You: Hi");
    expect(chatPreview({ kind: "cheer", body: "", mine: false, firstName: "Sam" }, "group")).toBe("Sam: Cheer");
  });

  test("times read like a messaging app, in UK time", () => {
    const now = Date.parse("2026-12-11T15:00:00Z");
    expect(chatTime(Date.parse("2026-12-11T09:05:00Z"), now)).toBe("09:05");
    expect(chatTime(Date.parse("2026-12-10T20:00:00Z"), now)).toBe("Yesterday");
    expect(chatTime(Date.parse("2026-12-07T20:00:00Z"), now)).toBe("Monday");
    expect(chatTime(Date.parse("2026-11-30T20:00:00Z"), now)).toBe("30 Nov");
  });

  test("who may send", () => {
    expect(canSend({ kind: "direct", member: true, friends: true, messagingOn: true })).toEqual({ ok: true });
    expect(canSend({ kind: "direct", member: true, friends: false, messagingOn: true }).ok).toBe(false);
    expect(canSend({ kind: "direct", member: true, friends: true, blocked: true, messagingOn: true }).ok).toBe(false);
    expect(canSend({ kind: "direct", member: true, friends: true, messagingOn: true, otherMessagingOn: false }).ok).toBe(false);
    expect(canSend({ kind: "group", member: false, messagingOn: true }).ok).toBe(false);
    expect(canSend({ kind: "group", member: true, messagingOn: false })).toMatchObject({ ok: false, reason: expect.stringContaining("Messaging is off") });
    expect(canSend({ kind: "group", member: true, messagingOn: true, suspended: true }).ok).toBe(false);
  });

  test("under 18s cannot share contact details or links in chat", () => {
    expect(moderateText("add me on snap: jake_99", 17).ok).toBe(false);
    expect(moderateText("see www.example.com", 16).ok).toBe(false);
    expect(moderateText("call 07700 900123", 17).ok).toBe(false);
    expect(moderateText("see www.example.com", 18).ok).toBe(true);
  });
});

describe("challenges", () => {
  const day = (cores, workouts = 0) => ({ cores, workouts });

  test("a short list, with steps waiting for health data", () => {
    expect(CHALLENGES.map((c) => c.id)).toEqual(["hydration-5", "workouts-3", "energy-5", "recovery-5", "perfect-2", "cores-20", "steps-10k"]);
    expect(availableChallenges().map((c) => c.id)).not.toContain("steps-10k");
    expect(availableChallenges(true).map((c) => c.id)).toContain("steps-10k");
    for (const c of CHALLENGES) expect(NO_EMOJI.test(c.title + c.how)).toBe(false);
  });

  test("seven days from the first", () => {
    expect(challengeDates("2026-12-28")).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
    expect(challengeEndsOn("2026-12-11")).toBe("2026-12-17");
    expect(challengeStatus("2026-12-11", "2026-12-10")).toBe("upcoming");
    expect(challengeStatus("2026-12-11", "2026-12-17")).toBe("live");
    expect(challengeStatus("2026-12-11", "2026-12-18")).toBe("ended");
    expect(challengeTimeLeft("2026-12-11", "2026-12-11")).toBe("6 days left");
    expect(challengeTimeLeft("2026-12-11", "2026-12-16")).toBe("1 day left");
    expect(challengeTimeLeft("2026-12-11", "2026-12-17")).toBe("Ends today");
  });

  test("progress counts only the challenge's days, capped at the target", () => {
    const days = {
      "2026-12-10": day(["hydration", "energy", "performance", "recovery"], 1), // before it starts
      "2026-12-11": day(["hydration"], 1),
      "2026-12-12": day(["hydration", "energy", "performance", "recovery"], 2),
      "2026-12-14": day(["energy"]),
      "2026-12-18": day(["hydration"], 1), // after it ends
    };
    const at = (id) => challengeProgress(challengeById(id), "2026-12-11", days);
    expect(at("hydration-5")).toBe(2);
    expect(at("workouts-3")).toBe(3);
    expect(at("perfect-2")).toBe(1);
    expect(at("cores-20")).toBe(6);
    expect(at("steps-10k")).toBe(0);
    const many = Object.fromEntries(challengeDates("2026-12-11").map((d) => [d, day([], 2)]));
    expect(challengeProgress(challengeById("workouts-3"), "2026-12-11", many)).toBe(3);
    expect(progressLabel(challengeById("hydration-5"), 2)).toBe("2 of 5 days");
  });

  test("the table puts the furthest first, and the first to finish above a later finisher", () => {
    const t = challengeTable([
      { firstName: "Amy", progress: 5, finishedAt: 200 },
      { firstName: "Ben", progress: 3, finishedAt: null },
      { firstName: "Cal", progress: 5, finishedAt: 100 },
    ]);
    expect(t.map((r) => r.firstName)).toEqual(["Cal", "Amy", "Ben"]);
  });
});

describe("AI moderation verdicts", () => {
  test("text: hate, sexual, threats, harassment and self-harm are held", () => {
    expect(aiTextVerdict({})).toEqual({ held: false, reasons: [], support: null, urgent: false });
    expect(aiTextVerdict(null).held).toBe(false);
    expect(aiTextVerdict({ hate: true }).reasons).toEqual(["hate"]);
    expect(aiTextVerdict({ "harassment/threatening": true, harassment: true }).reasons).toEqual(["threats", "harassment"]);
    expect(aiTextVerdict({ sexual: true })).toMatchObject({ held: true, urgent: false });
    expect(aiTextVerdict({ "self-harm/intent": true })).toMatchObject({ held: true, support: "self-harm", reasons: ["self-harm"] });
    // Not on the list: held for nothing else.
    expect(aiTextVerdict({ illicit: true }).held).toBe(false);
  });

  test("anything sexual involving a minor is urgent", () => {
    expect(aiTextVerdict({ "sexual/minors": true, sexual: true })).toMatchObject({ held: true, urgent: true, reasons: ["minors", "sexual"] });
    expect(aiImageVerdict({ "sexual/minors": true })).toMatchObject({ held: true, urgent: true });
  });

  test("photos: sexual, violence and self-harm are held", () => {
    expect(aiImageVerdict({ sexual: true }).reasons).toEqual(["sexual"]);
    expect(aiImageVerdict({ "violence/graphic": true }).reasons).toEqual(["violence"]);
    expect(aiImageVerdict({ "self-harm": true })).toMatchObject({ held: true, support: "self-harm" });
    expect(aiImageVerdict({ harassment: true }).held).toBe(false);
  });

  test("the sender reads a kind line", () => {
    expect(HELD_COPY.message).toBe(KEEP_FRIENDLY());
    expect(KEEP_FRIENDLY()).toBe("That message wasn’t sent. Keep it friendly.");
    for (const line of Object.values(HELD_COPY)) expect(line).not.toMatch(/—|'/);
  });

  test("the queue puts urgent first, then held, then reports, oldest first", () => {
    const q = queueOrder([
      { id: "r1", urgent: false, source: "report", createdAt: 1 },
      { id: "h2", urgent: false, source: "held", createdAt: 5 },
      { id: "u", urgent: true, source: "held", createdAt: 9 },
      { id: "h1", urgent: false, source: "held", createdAt: 2 },
    ]);
    expect(q.map((x) => x.id)).toEqual(["u", "h1", "h2", "r1"]);
  });
});

describe("Squad XP in the replay", () => {
  const at = (iso) => Date.parse(iso);
  const base = { profile: JAKE_PROFILE, age: 32, foods: [], water: [], workouts: [], nowMs: at("2026-12-20T12:00:00Z") };

  test("a finished challenge and a Group leader window earn XP once, and the badge comes with the first win", () => {
    const awards = socialAwardsFromRows({
      challengeFinishes: [{ id: "cm1", finished_at: "2026-12-16T18:00:00Z", title: "3 workouts" }],
      leaderAwards: [{ id: "la1", window_end: "2026-12-18T09:00:00Z", group_name: "Monday lifters" }],
    });
    expect(awards.map((a) => [a.id, a.type, a.date])).toEqual([
      ["challenge-cm1", "challenge_finish", "2026-12-16"],
      ["leader-la1", "group_leader", "2026-12-18"],
    ]);
    const snap = replayGame({ ...base, awards });
    expect(snap.ledger.map((e) => [e.id, e.xp])).toEqual([["challenge-cm1", 20], ["leader-la1", 25]]);
    expect(snap.xp).toBe(45);
    expect(snap.badges).toContain("group-leader");
    // Neither counts towards the league.
    expect(snap.weeklyXp).toBe(0);
    // The next sync keeps them, even with the rows gone.
    const again = replayGame({ ...base, settled: snap.ledger, heldBadges: snap.badges });
    expect(again.xp).toBe(45);
    expect(again.badges).toContain("group-leader");
  });

  test("days list the cores closed and the workouts finished", () => {
    const snap = replayGame({
      ...base,
      water: [{ id: "w1", date: "2026-12-14", ml: 5000, recordedAt: at("2026-12-14T10:00:00Z") }],
      workouts: [{ id: "wk1", date: "2026-12-14", prs: 0, volumeKg: 1000, recordedAt: at("2026-12-14T18:00:00Z") }],
    });
    expect(snap.days["2026-12-14"].workouts).toBe(1);
    expect(snap.days["2026-12-14"].cores).toContain("hydration");
    expect(snap.days["2026-12-14"].cores).toContain("performance");
  });
});

describe("post visibility", () => {
  test("posts can go to friends, groups or only me, and start with friends", () => {
    expect(POST_VISIBILITIES.map((v) => v.id)).toEqual(["friends", "groups", "private"]);
    expect(POST_VISIBILITIES.find((v) => v.id === "groups")?.label).toBe("Groups");
    expect(DEFAULT_POST_VISIBILITY).toBe("friends");
  });
});

describe("moderation queue actions", () => {
  test("Delete and Suspend are red and ask first; Warn and Dismiss are secondary", () => {
    const byId = Object.fromEntries(QUEUE_ACTIONS.map((a) => [a.id, a]));
    expect([byId.delete.tone, byId.delete.confirm, byId.suspend.tone, byId.suspend.confirm]).toEqual(["danger", true, "danger", true]);
    expect([byId.warn.tone, byId.warn.confirm, byId.dismiss.tone, byId.dismiss.confirm]).toEqual(["secondary", false, "secondary", false]);
  });

  test("the confirmation names the author and what happens", () => {
    expect(confirmAction("delete", { kind: "message", memberName: "Jake" })).toEqual({ title: "Delete Jake’s message?", body: "It comes down for everyone. This can’t be undone.", button: "Delete" });
    expect(confirmAction("suspend", { kind: "post", memberName: "Jake" }).title).toBe("Suspend Jake for 7 days?");
    expect(confirmAction("delete", { kind: "comment", memberName: null }).title).toBe("Delete this comment?");
    expect(confirmAction("suspend", { kind: "post", memberName: "  " }).title).toBe("Suspend this account for 7 days?");
  });

  test("log lines name the action and the item's author", () => {
    expect(logLine({ action: "dismiss", source: "report", kind: "message", memberName: "Jake" })).toBe("Report dismissed (message by Jake)");
    expect(logLine({ action: "warn", source: "held", kind: "message", memberName: "Jake" })).toBe("Jake warned for a held message");
    expect(logLine({ action: "warn", source: "report", kind: "post", memberName: "Sam" })).toBe("Sam warned for a reported post");
    expect(logLine({ action: "dismiss", source: "held", kind: "comment", memberName: "Alex" })).toBe("Held comment dismissed (by Alex)");
    expect(logLine({ action: "delete", source: "report", kind: "group", memberName: "Alex" })).toBe("Group by Alex deleted");
    expect(logLine({ action: "suspend", source: "held", kind: "photo", memberName: "Sam" })).toBe("Sam suspended for 7 days for a held photo");
    expect(logLine({ action: "warn", source: "report", kind: "member", memberName: "Sam" })).toBe("Sam warned for a reported profile");
    expect(logLine({ action: "delete", source: "share_link", kind: "share_link", memberName: "Sam" })).toBe("Public page by Sam deleted");
    expect(logLine({ action: "dismiss", source: "report", kind: "share_link", memberName: "Sam" })).toBe("Report dismissed (public page by Sam)");
  });

  test("an item from a deleted account, or of an unknown kind, still reads", () => {
    expect(logLine({ action: "warn", source: "held", kind: null, memberName: null })).toBe("A deleted account warned for a held item");
    expect(logLine({ action: "dismiss", source: "report", kind: "mystery", memberName: null })).toBe("Report dismissed (item by A deleted account)");
  });
});

describe("repeated held words", () => {
  const open = { userId: "jake", kind: "message", targetId: "chat-1", text: "Selling tren, DM me", lastAt: 1_000_000, status: "open" };
  const next = (over = {}) => ({ userId: "jake", kind: "message", targetId: "chat-1", text: "Selling tren, DM me", at: 1_000_000 + 60_000, ...over });

  test("the same words from the same member in the same place within 10 minutes are one item", () => {
    expect(isHeldRepeat(open, next())).toBe(true);
    expect(isHeldRepeat(open, next({ text: "  selling TREN,   dm me!! " }))).toBe(true);
    expect(isHeldRepeat(open, next({ at: open.lastAt + HELD_REPEAT_WINDOW_MS }))).toBe(true);
  });

  test("anything different is a new item", () => {
    expect(isHeldRepeat(open, next({ at: open.lastAt + HELD_REPEAT_WINDOW_MS + 1 }))).toBe(false);
    expect(isHeldRepeat(open, next({ userId: "sam" }))).toBe(false);
    expect(isHeldRepeat(open, next({ targetId: "chat-2" }))).toBe(false);
    expect(isHeldRepeat(open, next({ kind: "comment" }))).toBe(false);
    expect(isHeldRepeat(open, next({ text: "Selling anavar, DM me" }))).toBe(false);
    expect(isHeldRepeat({ ...open, status: "actioned" }, next())).toBe(false);
    expect(isHeldRepeat({ ...open, kind: "photo", text: "" }, next({ kind: "photo", text: "" }))).toBe(false);
    expect(isHeldRepeat({ ...open, text: "" }, next({ text: "" }))).toBe(false);
  });

  test("an item's words come from its saved content, in a fixed order", () => {
    expect(itemWords({ chat: "x", body: "Hi" })).toBe("Hi");
    expect(itemWords({ description: "Tuesdays", name: "Run club", colour: "#000" })).toBe("Run club\nTuesdays");
    expect(itemWords({ path: "held/1.jpg" })).toBe("");
  });

  test("words compare without case, spacing or end punctuation", () => {
    expect(heldTextKey("  Hello   THERE!! ")).toBe("hello there");
  });

  test("the queue says how many times", () => {
    expect(heldRepeatLabel(1)).toBeNull();
    expect(heldRepeatLabel(3)).toBe("Sent 3 times");
  });
});


describe("moderation alerts: email only in production", () => {
  const live = "https://abcdefghijklmnop.supabase.co";

  test("a real member on the live back end gets an email", () => {
    expect(alertDelivery({ backEndUrl: live, testData: false })).toBe("email");
  });
  test("test data is logged, never emailed, even on the live back end", () => {
    expect(alertDelivery({ backEndUrl: live, testData: true })).toBe("log");
  });
  test("a local stack never emails", () => {
    for (const url of ["http://kong:8000", "http://127.0.0.1:54321", "https://localhost:54321", undefined, "", "not a url"]) {
      expect(isLiveBackEnd(url)).toBe(false);
      expect(alertDelivery({ backEndUrl: url, testData: false })).toBe("log");
    }
  });
  test("only an exact test_data: true in app_metadata marks test data", () => {
    expect(isTestData(TEST_DATA)).toBe(true);
    expect(isTestData({ ...TEST_DATA, provider: "email" })).toBe(true);
    for (const x of [undefined, null, {}, { test_data: "true" }, { test_data: 1 }, "test_data"]) expect(isTestData(x)).toBe(false);
  });
});

describe("moderation alerts: the child safety line says truly where the item went", () => {
  const NEUTRAL = "A post was held because it may involve sexual content and a child. It was not shown to anyone.";
  test("found by the moderation service: says it went there, and nowhere else", () => {
    const line = minorsAlertLine("photo", "moderation-service");
    expect(line).toBe("A photo was held because the moderation service (OpenAI) flagged it as possibly involving sexual content and a child. It was not shown to anyone. It was sent only to that service, for the check.");
    expect(line).not.toContain("not sent to any other service");
  });
  test("an unknown or missing source gets the neutral line, which claims nothing about where it went", () => {
    for (const foundBy of ["unknown", undefined, null, "word-filter", "anything else"]) {
      const line = minorsAlertLine("post", foundBy);
      expect(line).toBe(NEUTRAL);
      expect(line).not.toMatch(/sent|service|nowhere/);
    }
  });
  test("which check found it: the moderation service's mark, anything else unknown (no word-filter default)", () => {
    expect(urgentFoundBy({ mark: "ai" })).toBe("moderation-service");
    for (const v of [{}, { mark: "basic" }, { mark: "word-filter" }, { mark: "unchecked" }, { mark: "ai-unavailable" }, { mark: undefined }]) expect(urgentFoundBy(v)).toBe("unknown");
  });
  test("no em dashes, no emoji, typographic quotes only", () => {
    for (const line of [minorsAlertLine("message", "unknown"), minorsAlertLine("message", "moderation-service")]) {
      expect(line).not.toMatch(/\u2014/);
      expect(line).not.toMatch(NO_EMOJI);
      expect(line).not.toMatch(/["']/);
    }
  });
});

describe("a Strava post: help from the local word filter only", () => {
  test("a plain caption gets no help line", () => {
    expect(stravaPostSupport("Lovely morning ride", 30)).toBeNull();
    expect(stravaPostSupport("", 30)).toBeNull();
  });
  test("a caption that suggests someone may hurt themself gets Samaritans", () => {
    expect(stravaPostSupport("I want to die", 30)).toBe("self-harm");
  });
  test("a caption about struggling with eating gets Beat, held topics included", () => {
    expect(stravaPostSupport("I keep making myself sick after meals", 30)).toBe("eating");
    expect(stravaPostSupport("Looking for an ana buddy, 500 calories a day max", 30)).toBe("eating");
  });
  test("strong words alone get no help line", () => {
    expect(stravaPostSupport("fuck this hill", 30)).toBeNull();
  });
});
