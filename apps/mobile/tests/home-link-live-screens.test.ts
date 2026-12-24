// A widget tap (or any fourcore:/// link) while the app is open never closes a live screen: a running timer, the
// logger, a GPS session, an indoor session or a photo being added. The member stays where they are and no second
// Today is stacked on top. An ordinary pushed screen still goes back to Today.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LIVE_SCREENS, type NavState } from "@4core/core/home-link";
import { redirectSystemPath } from "../src/app/+native-intent";
import { setRootStateReader } from "../src/lib/home-link";
import { routerCalls, setCanDismiss } from "./setup/native";

const rootWith = (top: string): NavState => ({
  index: 0,
  routes: [{ name: "__root", state: { index: 1, routes: [{ name: "(tabs)", state: { index: 0, routes: [{ name: "(today)" }] } }, { name: top }] } }],
});

const tap = (top: string) => {
  setCanDismiss(true);
  const undo = setRootStateReader(() => rootWith(top));
  try {
    return redirectSystemPath({ path: "fourcore:///", initial: false });
  } finally {
    undo();
  }
};

describe("a widget tap while a live screen is open", () => {
  for (const screen of ["timer/[dayId]", "logger/index", "run/index", "progress/photos/add"]) {
    it(`leaves ${screen} open: nothing closed, no second Today`, () => {
      expect(tap(screen)).toBeNull();
      expect(routerCalls).toEqual([]);
    });
  }

  it("an ordinary pushed screen still goes back to Today", () => {
    expect(tap("workout/[id]")).toBeNull();
    expect(routerCalls).toEqual([{ dismissTo: "/" }]);
  });

  it("with no navigation state to read, it closes nothing and leaves the link to the router", () => {
    setCanDismiss(true);
    expect(redirectSystemPath({ path: "fourcore:///", initial: false })).toBe("fourcore:///");
    expect(routerCalls).toEqual([]);
  });
});

describe("the live screens are the ones that refuse the back swipe", () => {
  const layout = readFileSync(join(import.meta.dir, "../src/app/_layout.tsx"), "utf8");
  const noSwipe = [...layout.matchAll(/<Stack\.Screen name="([^"]+)" options=\{[^\n]*gestureEnabled: false/g)].map((m) => m[1]!);

  it("every root screen with gestureEnabled: false is in LIVE_SCREENS, and the other way round", () => {
    expect(noSwipe.length).toBeGreaterThan(0);
    expect([...noSwipe].sort()).toEqual([...LIVE_SCREENS].sort());
  });

  it("the root layout hands the navigation state to the home link", () => {
    expect(layout).toContain("useEffect(() => setRootStateReader(() => (navRef.isReady() ? (navRef.getRootState() as NavState | undefined) : undefined)), [navRef]);");
  });
});
