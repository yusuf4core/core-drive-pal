import { describe, expect, it } from "bun:test";
import { DEFAULT_NOTIFICATIONS } from "../src/preferences.ts";
import {
  chooseSwitch, countsTowardsCap, DAILY_PUSH_CAP, decidePush, expoErrorAction, foldMessages, isPushPath, localDate, pushLink, pushMaxAgeHours,
  pushRetryDelaySec, pushSwitch, QUEUE_KINDS, quietUntil, switchOn,
} from "../src/push.ts";
import { pushText } from "../src/push-text.ts";

// 12:00 UTC on a winter day is 12:00 in London.
const NOON = new Date("2027-01-12T12:00:00Z");
const item = (kind, payload = {}, createdAt = NOON.toISOString()) => ({ id: crypto.randomUUID(), userId: "u", kind, payload, createdAt });
const adult = (over = {}) => ({ minor: false, prefs: { ...DEFAULT_NOTIFICATIONS }, timeZone: "Europe/London", sentToday: 0, blocked: new Set(), hasDevice: true, ...over });
const minor = (over = {}) => adult({ minor: true, ...over });

describe("which switch a push needs", () => {
  it("maps every kind the queue holds", () => {
    expect(pushSwitch({ kind: "message" })).toBe("squadMessages");
    expect(pushSwitch({ kind: "comment" })).toBe("likesComments");
    expect(pushSwitch({ kind: "friend_request" })).toBe("friendRequests");
    expect(pushSwitch({ kind: "challenge" })).toBe("challenges");
    expect(pushSwitch({ kind: "league_result" })).toBe("leagueResults");
    expect(pushSwitch({ kind: "offer" })).toBe("newsOffers");
    expect(pushSwitch({ kind: "warning" })).toBeNull();
    for (const kind of QUEUE_KINDS) expect(pushSwitch({ kind })).not.toBeUndefined();
  });
});

describe("deciding at send time", () => {
  it("sends with the switch on, outside quiet hours, under the cap", () => {
    expect(decidePush(item("friend_request", { from: "f" }), adult(), NOON)).toEqual({ action: "send" });
  });

  it("drops when there is no phone to send to", () => {
    expect(decidePush(item("message"), adult({ hasDevice: false }), NOON)).toEqual({ action: "drop", reason: "no-device" });
  });

  it("drops when the member turned that kind off, even if it was queued while on", () => {
    const off = adult({ prefs: { ...DEFAULT_NOTIFICATIONS, squadMessages: false } });
    expect(decidePush(item("message", { from: "f" }), off, NOON)).toEqual({ action: "drop", reason: "switched-off" });
  });

  it("never pushes anything from a blocked member", () => {
    expect(decidePush(item("nudge", { from: "bad" }), adult({ blocked: new Set(["bad"]) }), NOON)).toEqual({ action: "drop", reason: "blocked" });
    expect(decidePush(item("challenge", { type: "one_on_one_invite", from: "bad" }), adult({ blocked: new Set(["bad"]) }), NOON).action).toBe("drop");
  });

  it("holds until quiet hours end", () => {
    const late = new Date("2027-01-12T23:00:00Z");
    expect(decidePush(item("comment", { from: "f" }, late.toISOString()), adult(), late)).toEqual({ action: "hold", until: "2027-01-13T07:00:00.000Z" });
  });

  it("follows the member's own time zone for quiet hours", () => {
    // 23:00 UTC is 10:00 the next morning in Sydney, outside quiet hours.
    const late = new Date("2027-01-12T23:00:00Z");
    expect(decidePush(item("comment", {}, late.toISOString()), adult({ timeZone: "Australia/Sydney" }), late)).toEqual({ action: "send" });
  });

  it("drops what would be stale by the time quiet hours end", () => {
    const late = new Date("2027-01-12T23:00:00Z");
    // A train together invite lasts 2 hours: 8 hours of quiet is too long.
    expect(decidePush(item("nudge", { type: "together_invite", from: "f" }, late.toISOString()), adult(), late)).toEqual({ action: "drop", reason: "stale" });
  });

  it("drops what is already too old", () => {
    const old = new Date(NOON.getTime() - 13 * 3_600_000).toISOString();
    expect(decidePush(item("message", { from: "f" }, old), adult(), NOON)).toEqual({ action: "drop", reason: "stale" });
  });

  it("stops at the daily cap", () => {
    expect(DAILY_PUSH_CAP).toBe(10);
    expect(decidePush(item("comment"), adult({ sentToday: 9 }), NOON)).toEqual({ action: "send" });
    expect(decidePush(item("comment"), adult({ sentToday: 10 }), NOON)).toEqual({ action: "drop", reason: "daily-cap" });
  });

  it("lets a note from the moderators through quiet hours and the cap", () => {
    const late = new Date("2027-01-12T23:00:00Z");
    expect(decidePush(item("warning", {}, late.toISOString()), adult({ sentToday: 50 }), late)).toEqual({ action: "send" });
    expect(countsTowardsCap({ kind: "warning" })).toBe(false);
    expect(countsTowardsCap({ kind: "message" })).toBe(true);
  });
});

describe("under 18s", () => {
  it("gets no social or messaging pushes until they turn one on", () => {
    for (const kind of ["message", "comment", "friend_request", "friend_accepted", "nudge", "challenge", "group_invite"]) {
      expect(decidePush(item(kind, { from: "f" }), minor(), NOON)).toEqual({ action: "drop", reason: "under-18" });
    }
  });

  it("gets the kinds they turned on themselves", () => {
    const chose = minor({ prefs: { ...DEFAULT_NOTIFICATIONS, socialChosen: true, squadMessages: true, likesComments: false } });
    expect(decidePush(item("message", { from: "f" }), chose, NOON)).toEqual({ action: "send" });
    expect(decidePush(item("comment", { from: "f" }), chose, NOON)).toEqual({ action: "drop", reason: "switched-off" });
  });

  it("never gets offers, even with the switch on", () => {
    expect(decidePush(item("offer"), minor({ prefs: { ...DEFAULT_NOTIFICATIONS, newsOffers: true, socialChosen: true } }), NOON)).toEqual({ action: "drop", reason: "under-18" });
    expect(switchOn("newsOffers", { ...DEFAULT_NOTIFICATIONS, newsOffers: true }, true)).toBe(false);
  });

  it("still gets their own league result", () => {
    expect(decidePush(item("league_result", { outcome: "promoted", tier: "Gold" }), minor(), NOON)).toEqual({ action: "send" });
  });

  it("shows social switches off until chosen, and the first choice turns on only that one", () => {
    expect(switchOn("squadMessages", DEFAULT_NOTIFICATIONS, true)).toBe(false);
    expect(switchOn("squadMessages", DEFAULT_NOTIFICATIONS, false)).toBe(true);
    expect(chooseSwitch(DEFAULT_NOTIFICATIONS, "squadMessages", true, true)).toEqual({ socialChosen: true, squadMessages: true, likesComments: false, friendRequests: false, challenges: false });
    expect(chooseSwitch({ ...DEFAULT_NOTIFICATIONS, socialChosen: true }, "likesComments", true, true)).toEqual({ likesComments: true });
    expect(chooseSwitch(DEFAULT_NOTIFICATIONS, "squadMessages", false, false)).toEqual({ squadMessages: false });
    expect(chooseSwitch(DEFAULT_NOTIFICATIONS, "water", false, true)).toEqual({ water: false });
  });
});

describe("quiet hours and days", () => {
  it("knows when quiet hours end, past midnight", () => {
    expect(quietUntil(new Date("2027-01-12T05:30:00Z"), DEFAULT_NOTIFICATIONS, "Europe/London")?.toISOString()).toBe("2027-01-12T07:00:00.000Z");
    expect(quietUntil(NOON, DEFAULT_NOTIFICATIONS, "Europe/London")).toBeNull();
    expect(quietUntil(new Date("2027-01-12T23:00:00Z"), { ...DEFAULT_NOTIFICATIONS, quietHours: false }, "Europe/London")).toBeNull();
  });

  it("uses British summer time", () => {
    // 21:30 UTC in July is 22:30 in London: quiet until 07:00 BST, 06:00 UTC.
    expect(quietUntil(new Date("2027-07-12T21:30:00Z"), DEFAULT_NOTIFICATIONS, "Europe/London")?.toISOString()).toBe("2027-07-13T06:00:00.000Z");
  });

  it("counts the cap by the member's own day, with UK time for an unknown zone", () => {
    expect(localDate(new Date("2027-01-12T23:30:00Z"), "Australia/Sydney")).toBe("2027-01-13");
    expect(localDate(new Date("2027-01-12T23:30:00Z"), "Not/AZone")).toBe("2027-01-12");
  });
});

describe("folding messages", () => {
  it("sends one push for several messages in one chat: the newest", () => {
    const a = { ...item("message", { chat: "c1" }, "2027-01-12T11:00:00Z"), id: "a" };
    const b = { ...item("message", { chat: "c1" }, "2027-01-12T11:05:00Z"), id: "b" };
    const c = { ...item("message", { chat: "c2" }), id: "c" };
    const d = { ...item("comment"), id: "d" };
    const { keep, folded } = foldMessages([a, b, c, d]);
    expect(keep.map((x) => x.id)).toEqual(["b", "c", "d"]);
    expect(folded).toEqual(["a"]);
  });
});

describe("where a tap goes", () => {
  it("opens the right screen for each kind", () => {
    expect(pushLink({ kind: "message", payload: { chat: "c1" } })).toBe("/squad/chat/c1");
    expect(pushLink({ kind: "friend_request", payload: { from: "f" } })).toBe("/squad?segment=friends");
    expect(pushLink({ kind: "friend_accepted", payload: { from: "f" } })).toBe("/squad/member/f");
    expect(pushLink({ kind: "challenge", payload: { type: "one_on_one_invite", one_on_one: "x" } })).toBe("/squad?segment=groups");
    expect(pushLink({ kind: "group_joined", payload: { group: "g" } })).toBe("/squad/group/g");
    expect(pushLink({ kind: "league_result", payload: {} })).toBe("/squad?segment=league");
    expect(pushLink({ kind: "nudge", payload: { type: "together_invite", code: "ABC123", session: "s1" } })).toBe("/together/join?code=ABC123&session=s1");
    expect(pushLink({ kind: "nudge", payload: { type: "together_joined", session: "s1" } })).toBe("/together?session=s1");
  });

  it("every link it makes is one the app will open, and nothing else is", () => {
    const samples = [
      ["message", { chat: "c1" }], ["friend_request", {}], ["friend_accepted", { from: "f" }], ["nudge", {}], ["comment", { post: "p" }],
      ["league_result", {}], ["group_invite", {}], ["group_leader", { group: "g" }], ["challenge", {}], ["warning", {}], ["test", {}],
      ["nudge", { type: "together_invite", code: "ABC123", session: "s" }], ["nudge", { type: "together_joined", session: "s" }],
    ];
    for (const [kind, payload] of samples) expect(isPushPath(pushLink({ kind, payload }))).toBe(true);
    expect(isPushPath("https://example.com")).toBe(false);
    expect(isPushPath("/settings/account")).toBe(false);
    expect(isPushPath("/squad/chat/../../x")).toBe(false);
  });
});

describe("sending and retrying", () => {
  it("backs off and knows which Expo errors mean what", () => {
    expect([1, 2, 3, 4].map(pushRetryDelaySec)).toEqual([30, 120, 480, 1920]);
    expect(expoErrorAction("DeviceNotRegistered")).toBe("remove-device");
    expect(expoErrorAction("MessageRateExceeded")).toBe("retry");
    expect(expoErrorAction("MessageTooBig")).toBe("give-up");
    expect(expoErrorAction("InvalidCredentials")).toBe("give-up");
  });

  it("keeps invites around longer than messages", () => {
    expect(pushMaxAgeHours({ kind: "friend_request", payload: {} })).toBeGreaterThan(pushMaxAgeHours({ kind: "message", payload: {} }));
  });
});

describe("words", () => {
  it("has words for the test push and offers", () => {
    expect(pushText("test", {}, {}, "en-GB").title).toBe("Test push");
    expect(pushText("offer", {}, {}, "en-GB").body).not.toContain("push.");
  });

  it("calls a league drop relegated, as the league job writes demoted", () => {
    expect(pushText("league_result", { outcome: "demoted", tier: "Silver" }, {}, "en-GB").title).toBe("Back to Silver");
  });

  it("never puts what someone wrote into a message push", () => {
    const p = pushText("message", { chat: "c", from: "f", kind: "text", body: "secret words" }, { from: "Sam" }, "en-GB");
    expect(JSON.stringify(p)).not.toContain("secret");
    expect(p.title).toBe("Sam");
  });
});
