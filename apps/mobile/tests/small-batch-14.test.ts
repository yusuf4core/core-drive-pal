import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pageWatch } from "../src/lib/page-scroll";

// Small batch 14: the wiring the core rules cannot see.
const read = (path: string) => readFileSync(join(import.meta.dir, "..", "src", path), "utf8");

const scroll = (y: number, content: number, view: number, insetBottom = 0) =>
  ({ nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 390, height: content }, layoutMeasurement: { width: 390, height: view }, contentInset: { top: 0, left: 0, right: 0, bottom: insetBottom } } }) as never;

describe("1. the page the water entries are on", () => {
  test("a page watch says nothing until the page has said where it is", () => {
    const page = pageWatch();
    expect(page.now()).toEqual({ roomBelow: null, scrolledAt: null });
    page.props.onContentSizeChange(390, 2000);
    page.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 800 } } } as never);
    expect(page.now().roomBelow).toBe(null);
  });

  test("it reads the room below and the time of the last scroll from the scroll view", () => {
    const page = pageWatch();
    const before = performance.now();
    page.props.onScroll(scroll(1100, 2000, 800, 20));
    const now = page.now();
    expect(now.roomBelow).toBe(120);
    expect(now.scrolledAt).toBeGreaterThanOrEqual(before);
    // A content size change alone (a row gone) moves nothing until the page scrolls: the room follows it.
    page.props.onContentSizeChange(390, 1950);
    expect(page.now().roomBelow).toBe(70);
    expect(page.now().scrolledAt).toBe(now.scrolledAt);
  });

  test("Screen hands the watch to its scroll view, and both Fuel screens pass the page with each removal", () => {
    expect(read("ui/Screen.tsx")).toContain("{...scrollWatch}");
    const classic = read("app/(tabs)/fuel/index.tsx");
    expect(classic).toContain("const [page] = useState(pageWatch);");
    expect(classic).toContain("scrollWatch={page.props}");
    const day = read("components/fuel/FuelDayScreen.tsx");
    expect(day).toContain("const [page] = useState(pageWatch);");
    expect(day).toContain("scrollWatch={page.props}");
  });
});

describe("2. a message hidden while a finger is on it", () => {
  const toast = read("ui/Toast.tsx");
  test("hide() lets go of the press hold, so a late release starts no timer", () => {
    expect(toast).toMatch(/const hide = useCallback\(\(\) => \{[^}]*paused\.current = null;\s*setToast\(null\);/);
  });

  test("a message gone by any way (a new screen, a sign-out) lets go of the hold and stops any timer left running", () => {
    expect(toast).toMatch(/const ended = useCallback\(\(\) => \{[\s\S]*?paused\.current = null;\s*if \(timer\.current\) clearTimeout\(timer\.current\);\s*timer\.current = null;\s*const end = ending\.current;/);
    // The route and member clears go through it: they set the message to null, and the gone effect calls ended().
    expect(toast).toMatch(/useEffect\(\(\) => \{\s*if \(!toast\) ended\(\);\s*\}, \[toast, ended\]\);/);
    // A release with nothing held restarts nothing.
    expect(toast).toMatch(/const pressOut = \(\) => \{\s*const left = paused\.current;\s*paused\.current = null;\s*const \{ restartMs \} = toastTimerOnPress\(\{ phase: "out", remainingMs: left, reduceMotion: still \}\);\s*if \(restartMs === null\) return;/);
  });
});

describe("item 5: a plan save for a gone account is quiet", () => {
  const hook = read("lib/use-save-onboarding.ts");

  test("returns before logging or failing, and keeps the answers", () => {
    const quiet = hook.indexOf("if (quietSignOut(error)) return;");
    expect(quiet).toBeGreaterThan(-1);
    expect(quiet).toBeLessThan(hook.indexOf('console.error("Saving the plan failed"'));
    expect(quiet).toBeLessThan(hook.indexOf('setState("failed")'));
    // The answers are only cleared after a save that went through.
    expect(hook).toContain("saveOnboarding(db, answers, { localDay: localDateKey() }).then(() => finish())");
  });

  test("any other failure, offline included, still logs and shows the error screen", () => {
    expect(hook).toContain('console.error("Saving the plan failed", error);\n        setState("failed");');
  });

  test("sign-in is untouched: auth signs a gone account out by the same test", () => {
    expect(read("lib/auth.tsx")).toContain("error.status === 401 || error.status === 403 || /does not exist|not found/i.test(error.message)");
  });
});
