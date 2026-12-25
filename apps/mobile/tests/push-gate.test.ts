// A second tap while a screen slides in must not push a second screen (Units and formats twice, so Back seemed dead).
// The gate's rules (lib/push-gate.ts), and that Profile's rows all go through it (lib/use-one-push.ts).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { mayPush, pushed, PUSH_GAP_MS, type PushGate } from "../src/lib/push-gate";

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
    expect(hook).toContain("mayPush(gate.current, now, navigation.isFocused())");
    expect(hook).toContain("useRef<PushGate>");
    expect(hook).toContain("router.push(href)");
  });
});
