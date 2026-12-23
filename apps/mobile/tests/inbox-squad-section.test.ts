// An inbox row on Squad lands on its own section every time, and an old `segment` on the Squad route never pulls the
// screen back (lib/squad-section.ts, the rule is squadSectionStep in packages/core/src/squad-section.ts).
//
// This walks the real openInboxLink and the real section store, with the router faked: each dismissTo is followed by
// what the device showed, the Squad screen seeing the route's old `segment=friends` again.
import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const calls: unknown[] = [];
let staleSegment: string | undefined;
mock.module("expo-router", () => ({
  router: {
    dismissTo: (to: unknown) => {
      calls.push(to);
      // dismissTo settles on the Squad route that still holds an earlier row's `segment`.
      if (to === "/squad" || (typeof to === "object" && to !== null && (to as { pathname?: string }).pathname === "/squad")) {
        const passed = typeof to === "object" ? (to as { params?: { segment?: string } }).params?.segment : undefined;
        if (passed) squadSectionParam(passed);
        squadSectionParam(staleSegment);
      }
    },
    push: (to: unknown) => calls.push({ push: to }),
  },
}));
mock.module("../src/lib/push", () => ({ openTogether: async () => undefined }));

const { openInboxLink } = await import("../src/lib/inbox-open");
const { pickSquadSection, resetSquadSections, squadSectionNow, squadSectionParam, subscribeSquadSection } = await import("../src/lib/squad-section");

const src = join(import.meta.dir, "..", "src");
const read = (path: string) => readFileSync(join(src, path), "utf8");

beforeEach(() => {
  calls.length = 0;
  resetSquadSections();
  // The first row of the launch opened Squad on Friends through its `segment`, as a push tap does.
  staleSegment = "friends";
  squadSectionParam("friends");
});
afterEach(resetSquadSections);

describe("Squad sections from the inbox", () => {
  test("Squad rows go back to plain /squad, with no `segment`", () => {
    openInboxLink("/squad?segment=league");
    openInboxLink("/squad?segment=groups");
    openInboxLink("/squad");
    expect(calls).toEqual(["/squad", "/squad", "/squad"]);
  });

  test("friend row, league row, league again, a group row, back to a friend row", () => {
    const seen: string[] = [];
    for (const link of ["/squad?segment=friends", "/squad?segment=league", "/squad?segment=league", "/squad?segment=groups", "/squad?segment=friends"]) {
      openInboxLink(link);
      seen.push(squadSectionNow());
    }
    expect(seen).toEqual(["friends", "league", "league", "groups", "friends"]);
  });

  test("a section picked by hand survives a redraw with the old `segment` still on the route", () => {
    pickSquadSection("league");
    // A text size or theme change: the screen draws again and sees the route's parameter again.
    squadSectionParam("friends");
    squadSectionParam(undefined);
    squadSectionParam("friends");
    expect(squadSectionNow()).toBe("league");
  });

  test("a push or link with a new `segment` still opens its section", () => {
    pickSquadSection("feed");
    squadSectionParam("groups");
    expect(squadSectionNow()).toBe("groups");
  });

  test("the screen hears every change, and sign-out starts the next member on the feed", () => {
    let heard = 0;
    const stop = subscribeSquadSection(() => heard++);
    openInboxLink("/squad?segment=league");
    openInboxLink("/squad?segment=league");
    expect(heard).toBe(1);
    resetSquadSections();
    expect(squadSectionNow()).toBe("feed");
    stop();
    // Every sign-out clears it.
    expect(read("lib/auth.tsx")).toContain('if (event === "SIGNED_OUT") resetSquadSections();');
  });

  test("Today and other rows are unchanged", () => {
    openInboxLink("/");
    openInboxLink("/squad/chats");
    expect(calls).toEqual([{ pathname: "/", params: {} }, { push: "/squad/chats" }]);
    expect(squadSectionNow()).toBe("friends");
  });

  test("the Squad screen reads the store and feeds it the parameter and the member's taps", () => {
    const screen = read("app/(tabs)/squad/index.tsx");
    expect(screen).toContain("const segment = useSquadSection();");
    expect(screen).toContain("useEffect(() => squadSectionParam(opened), [opened]);");
    expect(screen).toContain("onChange={pickSquadSection}");
    expect(screen).not.toContain("setSegment");
  });
});
