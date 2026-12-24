// Which Squad section shows, for every way into Squad: inbox rows, push taps, plain /squad paths, links, hand picks and
// redraws. With FEATURES.notificationsInbox off it must be main's, every time; with it on, the latest tap, row or push
// wins and an old `segment` on the route never pulls the screen back (squadSectionStep in packages/core).
//
// The router is the set-up's stand-in (tests/setup/native.tsx), which records every call; this file follows it. It keeps the Squad route's parameters the way Expo Router does: a navigate or dismissTo to Squad
// replaces them (plain "/squad" leaves none), and a screen pushed on top leaves them alone. The Squad screen is modelled
// two ways: main's own state (an effect that applies `segment` whenever it changes), and the store in
// lib/squad-section.ts, which the real screen uses only with the flag on.
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { routerCalls, setRouteFollower } from "./setup/native";

type To = string | { pathname: string; params?: Record<string, string> };
const calls = routerCalls;
let route: Record<string, string> = {};
let screen: Screen | null = null;
const onSquad = (to: To) => (typeof to === "string" ? to.split("?")[0] === "/squad" : to.pathname === "/squad");
const paramsOf = (to: To) => (typeof to === "string" ? Object.fromEntries(new URLSearchParams(to.split("?")[1] ?? "")) : { ...(to.params ?? {}) });
function go(to: To) {
  if (!onSquad(to)) return;
  route = paramsOf(to);
  screen?.sees(route["segment"]);
}
function follow(call: "navigate" | "dismissTo" | "push", to: unknown) {
  if (call === "push") return;
  go(to as To);
  // dismissTo can settle on the Squad route that still holds an earlier `segment` (seen on the device).
  if (call === "dismissTo" && onSquad(to as To)) screen?.sees(staleOnDismiss);
}

const { openInboxLink } = await import("../src/lib/inbox-open");
const store = await import("../src/lib/squad-section");
const { router } = await import("expo-router");
const { FEATURES } = await import("../src/lib/features");
let staleOnDismiss: string | undefined;

const src = join(import.meta.dir, "..", "src");
const read = (path: string) => readFileSync(join(src, path), "utf8");

/** The Squad screen: main's state, or the store (flag on). */
type Screen = { sees: (segment: string | undefined) => void; pick: (s: string) => void; shown: () => string };
function mainScreen(): Screen {
  // main: useState("feed"), then useEffect(() => { if (valid) setSegment(opened) }, [opened]), first run on mount.
  let section = "feed";
  let last: string | undefined | null = null;
  const valid = (v: string | undefined): v is string => v === "feed" || v === "league" || v === "friends" || v === "groups";
  const s: Screen = {
    sees: (v) => {
      if (last !== null && v === last) return;
      last = v ?? undefined;
      if (valid(v)) section = v;
    },
    pick: (v) => {
      section = v;
    },
    shown: () => section,
  };
  return s;
}
function storeScreen(): Screen {
  let last: string | undefined | null = null;
  return {
    sees: (v) => {
      if (last !== null && v === last) return;
      last = v ?? undefined;
      store.squadSectionParam(v);
    },
    pick: (v) => store.pickSquadSection(v as never),
    shown: () => store.squadSectionNow(),
  };
}

/** usePush's routing in lib/push.ts, line for line (pinned below), with the flag given. */
function tapPush(path: string, on: boolean) {
  if (store.openSquadPush(path, on)) return;
  const [pathname, query] = path.split("?");
  const params = Object.fromEntries(new URLSearchParams(query ?? ""));
  if (pathname === "/" || pathname === "/squad") {
    router.navigate({ pathname: pathname === "/" ? "/" : "/squad", params } as never);
    return;
  }
  router.navigate("/squad");
  router.push(path as never);
}
/** main's usePush routing, with no flag at all. */
function tapPushMain(path: string) {
  const [pathname, query] = path.split("?");
  const params = Object.fromEntries(new URLSearchParams(query ?? ""));
  if (pathname === "/" || pathname === "/squad") {
    router.navigate({ pathname: pathname === "/" ? "/" : "/squad", params } as never);
    return;
  }
  router.navigate("/squad");
  router.push(path as never);
}
/** A post, group or invite link: `<Redirect href="/squad">`, then the screen on top. */
const postLink = () => router.navigate("/squad");

type Step = ["push", string] | ["pick", string] | ["link"] | ["redraw"];
function replay(steps: Step[], flag: "main" | "off" | "on"): string {
  store.resetSquadSections();
  route = {};
  screen = flag === "on" ? storeScreen() : mainScreen();
  screen.sees(undefined); // Squad's first mount
  for (const step of steps) {
    if (step[0] === "push") flag === "main" ? tapPushMain(step[1]) : tapPush(step[1], flag === "on");
    else if (step[0] === "pick") screen.pick(step[1]);
    else if (step[0] === "link") postLink();
    else {
      // A remount (text size or theme): main starts again from its state; the store keeps its own.
      screen = flag === "on" ? storeScreen() : mainScreen();
      screen.sees(route["segment"]);
    }
  }
  return screen.shown();
}

const friendPush = ["push", "/squad?segment=friends"] as Step;
const leaguePush = ["push", "/squad?segment=league"] as Step;
const messagePush = ["push", "/squad/chat/c1"] as Step;
const SEQUENCES: Record<string, Step[]> = {
  "friend push, Feed by hand, a message push, another friend push": [friendPush, ["pick", "feed"], messagePush, friendPush],
  "league push, Feed by hand, a post link, the next league push": [leaguePush, ["pick", "feed"], ["link"], leaguePush],
  "friend push, Feed by hand, another friend push": [friendPush, ["pick", "feed"], friendPush],
  "league push, Groups by hand, a redraw": [leaguePush, ["pick", "groups"], ["redraw"]],
  "friend push, a message push, a redraw": [friendPush, messagePush, ["redraw"]],
  "a group push, League by hand, a post link, a friend push": [["push", "/squad?segment=groups"], ["pick", "league"], ["link"], friendPush],
  "plain /squad push after a league push": [leaguePush, ["push", "/squad"]],
};

beforeEach(() => {
  calls.length = 0;
  setRouteFollower(follow);
  staleOnDismiss = undefined;
  store.resetSquadSections();
});
afterEach(() => {
  screen = null;
  store.resetSquadSections();
});

describe("with the inbox off, Squad is main's", () => {
  test("the flag is off in what is pushed", () => {
    expect(FEATURES.notificationsInbox).toBe(false);
  });

  test("the screen keeps its own state, and a push tap does nothing extra", () => {
    expect(store.useInboxSquadSection("friends")).toBe(null);
    expect(store.openSquadPush("/squad?segment=league", false)).toBe(false);
    expect(calls).toEqual([]);
    expect(store.squadSectionNow()).toBe("feed");
  });

  for (const [name, steps] of Object.entries(SEQUENCES)) {
    test(`same section as main: ${name}`, () => {
      const main = replay(steps, "main");
      const mainCalls = [...calls];
      calls.length = 0;
      expect(replay(steps, "off")).toBe(main);
      expect(calls).toEqual(mainCalls);
    });
  }

  test("the reviewer's two sequences land where main does: Friends, then League", () => {
    expect(replay(SEQUENCES["friend push, Feed by hand, a message push, another friend push"]!, "off")).toBe("friends");
    expect(replay(SEQUENCES["league push, Feed by hand, a post link, the next league push"]!, "off")).toBe("league");
  });

  test("the Squad screen keeps main's lines, and uses the store only through the flagged hook", () => {
    const squad = read("app/(tabs)/squad/index.tsx");
    expect(squad).toContain('  const [segment, setSegment] = useState<Segment>("feed");');
    expect(squad).toContain('    if (opened === "feed" || opened === "league" || opened === "friends" || opened === "groups") setSegment(opened);\n  }, [opened]);');
    expect(squad).toContain("  const inbox = useInboxSquadSection(opened);\n  const shown = inbox ? inbox.segment : segment;");
    expect(squad).toContain("onChange={inbox ? inbox.pick : setSegment}");
    expect(squad).not.toMatch(/requestSquadSection|pickSquadSection|squadSectionParam|useSquadSection\b/);
    const lib = read("lib/squad-section.ts");
    expect(lib).toContain("= FEATURES.notificationsInbox ? useStoredSection : mainSection;");
    expect(lib).toContain("export function openSquadPush(path: string, on: boolean = FEATURES.notificationsInbox): boolean {\n  if (!on) return false;");
  });

  test("the push routing modelled here is usePush's, line for line", () => {
    const push = read("lib/push.ts");
    expect(push).toContain(
      [
        "    if (openSquadPush(path)) return;",
        '    const [pathname, query] = path.split("?");',
        '    const params = Object.fromEntries(new URLSearchParams(query ?? ""));',
        '    if (pathname === "/" || pathname === "/squad") {',
        '      router.navigate({ pathname: pathname === "/" ? "/" : "/squad", params });',
        "      return;",
        "    }",
        "    // The weekly recap and Wrapped open over the tabs; closing them goes back to where the member was.",
        '    if (pathname === "/recap" || pathname === "/wrapped") {',
        "      router.push(pathname);",
        "      return;",
        "    }",
        "    // Squad beneath it, so closing the screen leaves somewhere to be.",
        '    router.navigate("/squad");',
        "    setTimeout(() => router.push(path as never), 400);",
      ].join("\n"),
    );
  });
});

describe("with the inbox on, the latest tap, row or push wins", () => {
  test("push taps go to plain /squad and ask for their section", () => {
    expect(store.openSquadPush("/squad?segment=league", true)).toBe(true);
    expect(store.openSquadPush("/squad", true)).toBe(true);
    expect(store.openSquadPush("/squad/chat/c1", true)).toBe(false);
    expect(store.openSquadPush("/", true)).toBe(false);
    expect(calls).toEqual([{ navigate: "/squad" }, { navigate: "/squad" }]);
  });

  test("every sequence lands on the last thing asked for", () => {
    const expected: Record<string, string> = {
      "friend push, Feed by hand, a message push, another friend push": "friends",
      "league push, Feed by hand, a post link, the next league push": "league",
      // main shows Feed here (the route keeps `segment=friends`); with the inbox on the tap wins.
      "friend push, Feed by hand, another friend push": "friends",
      "league push, Groups by hand, a redraw": "groups",
      "friend push, a message push, a redraw": "friends",
      "a group push, League by hand, a post link, a friend push": "friends",
      "plain /squad push after a league push": "feed",
    };
    for (const [name, steps] of Object.entries(SEQUENCES)) expect([name, replay(steps, "on")]).toEqual([name, expected[name]!]);
  });

  test("inbox rows go back to plain /squad: friend, league, league, groups, friend with `friends` left on the route", () => {
    screen = storeScreen();
    screen.sees(undefined);
    tapPush("/squad?segment=friends", false); // a push from before, with the inbox's old route parameter
    staleOnDismiss = "friends";
    const seen: string[] = [];
    for (const link of ["/squad?segment=friends", "/squad?segment=league", "/squad?segment=league", "/squad?segment=groups", "/squad?segment=friends"]) {
      openInboxLink(link);
      seen.push(store.squadSectionNow());
    }
    expect(seen).toEqual(["friends", "league", "league", "groups", "friends"]);
    expect(calls.filter((c) => "dismissTo" in (c as object))).toEqual(Array(5).fill({ dismissTo: "/squad" }));
  });

  test("a link with a new `segment` still opens its section, after a hand pick", () => {
    screen = storeScreen();
    screen.sees(undefined);
    screen.pick("feed");
    router.navigate({ pathname: "/squad", params: { segment: "groups" } } as never);
    expect(store.squadSectionNow()).toBe("groups");
  });

  test("Today and other rows are unchanged", () => {
    openInboxLink("/");
    openInboxLink("/squad/chats");
    expect(calls).toEqual([{ dismissTo: { pathname: "/", params: {} } }, { push: "/squad/chats" }]);
  });

  test("sign-out starts the next member on the feed, and the screen hears every change", () => {
    let heard = 0;
    const stop = store.subscribeSquadSection(() => heard++);
    store.requestSquadSection("league");
    store.requestSquadSection("league");
    expect(heard).toBe(1);
    store.resetSquadSections();
    expect(store.squadSectionNow()).toBe("feed");
    stop();
    expect(read("lib/auth.tsx")).toContain('if (event === "SIGNED_OUT") resetSquadSections();');
  });
});
