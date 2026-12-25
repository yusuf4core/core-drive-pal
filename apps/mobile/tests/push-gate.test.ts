// A second tap while a screen slides in must not push a second screen (Units and formats twice, so Back seemed dead).
// The gate's rules (lib/push-gate.ts), and that Profile's rows all go through it (lib/use-one-push.ts).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { mayPush, pushed, PUSH_GAP_MS, refocused, type PushGate } from "../src/lib/push-gate";

const read = (p: string) => readFileSync(join(import.meta.dir, "../src", p), "utf8");

describe("push gate", () => {
  test("the first tap on a screen in front pushes", () => {
    expect(mayPush({ lastAt: null }, 1_000, true)).toBe(true);
  });

  test("a second tap during the push is ignored, on the same row or any other", () => {
    const gate: PushGate = { lastAt: null };
    pushed(gate, 1_000);
    for (const after of [0, 16, 120, 350, PUSH_GAP_MS - 1]) expect(mayPush(gate, 1_000 + after, true)).toBe(false);
  });

  test("a tap on a screen that is no longer in front never pushes", () => {
    expect(mayPush({ lastAt: null }, 1_000, false)).toBe(false);
    expect(mayPush({ lastAt: 0 }, 60_000, false)).toBe(false);
  });

  test("back on the screen, the next tap pushes", () => {
    const gate: PushGate = { lastAt: null };
    pushed(gate, 1_000);
    expect(mayPush(gate, 1_000 + PUSH_GAP_MS, true)).toBe(true);
    expect(mayPush(gate, 5_000, true)).toBe(true);
  });

  test("a wrong row, straight back, the right row: it opens, however soon", () => {
    // Tap Appearance at 0 ms, the push renders (Profile leaves the front), Back at 300 ms, tap Units at 600 ms.
    const gate: PushGate = { lastAt: null };
    expect(mayPush(gate, 0, true)).toBe(true);
    pushed(gate, 0);
    expect(mayPush(gate, 100, false)).toBe(false);
    refocused(gate);
    expect(mayPush(gate, 600, true)).toBe(true);
    pushed(gate, 600);
    // And the double tap on that new push is still held.
    expect(mayPush(gate, 700, true)).toBe(false);
  });

  test("a clock set back does not lock the rows", () => {
    expect(mayPush({ lastAt: 10_000 }, 2_000, true)).toBe(true);
  });

  test("the gap is longer than a push and shorter than a deliberate second visit", () => {
    expect(PUSH_GAP_MS).toBeGreaterThanOrEqual(500);
    expect(PUSH_GAP_MS).toBeLessThanOrEqual(1_000);
  });
});

describe("Profile's rows go through the gate", () => {
  const profile = read("app/profile.tsx");

  test("no row pushes on its own", () => {
    expect(profile).not.toContain("router.push(");
    expect(profile).not.toContain("router.navigate(");
    expect(profile).toContain("const go = useOnePush();");
  });

  test("the reported row, every settings row and the progress rows", () => {
    for (const href of ['"/settings/units"', '"/settings/account"', '"/settings/appearance"', '"/settings/language"', '"/settings/training"', '"/settings/nutrition"', '"/settings/notifications"', '"/settings/privacy"', '"/settings/help"', '"/settings/subscription"', '"/settings/about"', '"/settings/profile"', '"/recap"', '"/wrapped"', '"/badges"', '"/body"']) {
      expect(profile).toContain(`go(${href})`);
    }
    expect(profile).toContain('go({ pathname: "/progress", params: { tab: "map" } })');
    expect(profile).toContain('go({ pathname: "/how/[topic]", params: { topic: "leagues" } })');
  });

  test("the Metrics row on Profile too", () => {
    const metrics = read("components/today/MetricsRow.tsx");
    expect(metrics).toContain('onPress={() => go("/metrics")}');
    expect(metrics).not.toContain("router.push(");
  });

  test("the hook holds only the screen it is used on", () => {
    const hook = read("lib/use-one-push.ts");
    expect(hook).toContain("mayPush(gate, now, navigation.isFocused())");
    expect(hook).toContain("router.push(href)");
  });

  test("coming back into front clears the screen's gate, and every row on a screen shares one gate", () => {
    const hook = read("lib/use-one-push.ts");
    expect(hook).toContain('navigation.addListener("focus", () => refocused(gateFor(navigation)))');
    expect(hook).toContain("const gates = new WeakMap<object, PushGate>();");
    expect(hook).toContain("const gate = gateFor(navigation);");
    expect(hook).not.toContain("useRef");
  });
});

// A tap that lands on a tab while another screen slides in over it (aimed at that screen's Back) must open nothing:
// least of all the coach's consent sheet. Every item on the tab headers, and + Log, opens only while its screen is in
// front, once per push.
describe("tab header items and + Log open only while their screen is in front", () => {
  test("the shared hook runs the press only after the focus and gap check", () => {
    const hook = read("lib/use-one-push.ts");
    expect(hook).toContain("export function useOnePress(): (open: () => void) => void {");
    expect(hook).toMatch(/if \(!mayPush\(gate, now, navigation\.isFocused\(\)\)\) return;\s*pushed\(gate, now\);\s*open\(\);/);
    expect(hook).toContain("return useCallback((href: Href) => once(() => router.push(href)), [once]);");
  });

  test("the coach button: never the consent sheet from a stray tap", () => {
    const coach = read("components/CoachButton.tsx");
    expect(coach).toContain("const once = useOnePress();");
    expect(coach).toContain('onPress={() => once(() => open("/coach"))}');
    expect(coach.match(/open\(/g)?.length).toBe(1);
  });

  test("the avatar, the streak and Squad's chats", () => {
    const avatar = read("components/AvatarButton.tsx");
    expect(avatar).toContain("const go = useOnePush();");
    expect(avatar).toContain('onPress={() => go("/profile")}');
    expect(avatar).not.toContain("router.push(");
    const stack = read("components/TabStack.tsx");
    expect(stack).toContain('onPress={() => go("/streak")}');
    expect(stack).not.toContain("router.push(");
    const squad = read("app/(tabs)/squad/index.tsx");
    expect(squad).toContain('<Pressable onPress={() => go("/squad/chats")}');
    expect(squad).not.toContain('router.push("/squad/chats")');
  });

  test("+ Log", () => {
    const tabs = read("app/(tabs)/_layout.tsx");
    expect(tabs).toContain("const once = useOnePress();");
    expect(tabs).toContain("onPress={() => once(onPress)}");
    expect(tabs.match(/onPress=\{onPress\}/g)).toBeNull();
  });
});
