import { describe, expect, test } from "bun:test";
import { openRoutes, homeLinkAction, isLiveScreen, LIVE_SCREENS } from "../src/home-link.ts";

/** The root stack (inside expo-router's own root) with the tabs, and `top` pushed on it when given. */
const rootWith = (top) => ({
  index: 0,
  routes: [{
    name: "__root",
    state: {
      index: top ? 1 : 0,
      routes: [{ name: "(tabs)", state: { index: 1, routes: [{ name: "(today)" }, { name: "(train)" }] } }, ...(top ? [{ name: top }] : [])],
    },
  }],
});

describe("a link to the start while the app is open", () => {
  for (const screen of ["timer/[dayId]", "logger/index", "run/index", "progress/photos/add", "together/indoor"]) {
    test(`leaves ${screen} open and does nothing`, () => {
      expect(homeLinkAction(rootWith(screen), true)).toBe("stay");
    });
  }

  test("an ordinary pushed screen still goes back to Today", () => {
    expect(homeLinkAction(rootWith("workout/[id]"), true)).toBe("home");
    expect(homeLinkAction(rootWith("run/summary"), true)).toBe("home");
  });

  test("with nothing to close, the router switches to Today", () => {
    expect(homeLinkAction(rootWith(null), false)).toBe("router");
  });

  test("with no state to read, it never closes anything", () => {
    expect(homeLinkAction(null, true)).toBe("router");
    expect(homeLinkAction(undefined, true)).toBe("router");
  });

  test("a live screen with something on top of it still holds the link: going home would close it too", () => {
    const s = rootWith("how/[topic]");
    s.routes[0].state.routes.splice(1, 0, { name: "timer/[dayId]" });
    s.routes[0].state.index = 2;
    expect(openRoutes(s)).toContain("timer/[dayId]");
    expect(homeLinkAction(s, true)).toBe("stay");
  });

  test("only the focused path is read: another tab's history is not closed by going home", () => {
    const s = rootWith("workout/[id]");
    s.routes[0].state.routes[0].state.routes[0] = { name: "(today)", state: { index: 0, routes: [{ name: "logger/index" }] } };
    expect(openRoutes(s)).not.toContain("logger/index");
    expect(homeLinkAction(s, true)).toBe("home");
  });

  test("the list holds exactly the five live screens", () => {
    expect([...LIVE_SCREENS].sort()).toEqual(["logger/index", "progress/photos/add", "run/index", "timer/[dayId]", "together/indoor"]);
    expect(isLiveScreen("workout/[id]")).toBe(false);
  });
});
