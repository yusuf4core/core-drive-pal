import { describe, expect, it } from "bun:test";
import { inboxLink, inboxSquadSection } from "../src/inbox.ts";
import { isSquadSection, SQUAD_SECTION_START, squadSectionStep } from "../src/squad-section.ts";

const run = (events, from = SQUAD_SECTION_START) => events.reduce(squadSectionStep, from);
const param = (value) => ({ kind: "param", value });
const request = (section) => ({ kind: "request", section });
const pick = (section) => ({ kind: "pick", section });

describe("squad section: which wins", () => {
  it("starts on the feed", () => {
    expect(run([]).section).toBe("feed");
    expect(run([param(undefined)]).section).toBe("feed");
  });

  it("a push or link opens its section", () => {
    expect(run([param("league")]).section).toBe("league");
    expect(run([param("nonsense")]).section).toBe("feed");
  });

  it("an inbox row's request is not undone by the stale parameter the route still holds", () => {
    // The device run: a friend request push or row left `segment=friends` on the Squad route. Then the league row:
    // its request lands, then the screen sees the old `segment=friends` again as dismissTo settles on that route.
    const afterFriendRow = run([request("friends"), param("friends")]);
    expect(afterFriendRow.section).toBe("friends");
    expect(run([request("league"), param("friends")], afterFriendRow).section).toBe("league");
    // The route may drop the parameter on the way and show it again: still the league.
    expect(run([request("league"), param(undefined), param("friends")], afterFriendRow).section).toBe("league");
  });

  it("friend row, league row, league again, a group row, back to a friend row", () => {
    let state = run([param("friends")]); // an earlier push left `segment=friends` on the route
    const seen = [];
    for (const section of ["friends", "league", "league", "groups", "friends"]) {
      state = run([request(section), param("friends")], state);
      seen.push(state.section);
    }
    expect(seen).toEqual(["friends", "league", "league", "groups", "friends"]);
  });

  it("a hand-picked section survives a redraw with the old parameter still on the route", () => {
    const opened = run([param("friends")]);
    const picked = squadSectionStep(opened, pick("groups"));
    expect(picked.section).toBe("groups");
    // A text size or theme change draws the screen again, and it sees `segment=friends` again.
    expect(squadSectionStep(picked, param("friends"))).toBe(picked);
    expect(run([param(undefined), param("friends")], picked).section).toBe("groups");
  });

  it("a new link after a hand pick still opens its section", () => {
    const picked = run([param("friends"), pick("feed")]);
    expect(run([param("league")], picked).section).toBe("league");
  });

  it("changes nothing returns the same state", () => {
    const s = run([param("league")]);
    expect(squadSectionStep(s, request("league"))).toBe(s);
    expect(squadSectionStep(s, param("league"))).toBe(s);
  });

  it("knows the four sections", () => {
    expect(["feed", "league", "friends", "groups"].every(isSquadSection)).toBe(true);
    expect(isSquadSection("chats")).toBe(false);
    expect(isSquadSection(undefined)).toBe(false);
  });

  it("every Squad inbox row's link names a section the rule knows", () => {
    for (const link of ["/squad", "/squad?segment=league", "/squad?segment=friends", "/squad?segment=groups"]) {
      expect(isSquadSection(inboxSquadSection(link))).toBe(true);
    }
    const item = { id: "1", kind: "group_invite", type: "group_invite", payload: { group: "g9" }, created_at: "2026-12-01T10:00:00Z" };
    expect(typeof inboxLink(item, {})).toBe("string");
  });
});
