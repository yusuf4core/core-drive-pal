import { describe, expect, test } from "bun:test";
import { contextLine, REPORT_BODY_MAX, reportBodyError, reportEmail, screenName } from "../src/bug-report.ts";

describe("bug reports", () => {
  test("body limits", () => {
    expect(reportBodyError("  ")).toBe("Add a few words.");
    expect(reportBodyError("The timer stopped")).toBeNull();
    expect(reportBodyError("x".repeat(REPORT_BODY_MAX + 1))).toMatch(/under 4,000/);
  });
  test("screen names", () => {
    expect(screenName("/(tabs)/fuel")).toBe("Fuel");
    expect(screenName("/workout/3f2a9c1e-1111-2222-3333-444455556666")).toBe("Workout");
    expect(screenName("/settings/plan-answers")).toBe("Settings, plan answers");
    expect(screenName("/")).toBe("Today");
  });
  test("context line", () => {
    expect(contextLine({ appVersion: "1.2.0", build: "45", device: "iPhone 16", os: "iOS 26.1", screen: "/(tabs)/fuel" })).toBe("4Core 1.2.0 (45), iPhone 16, iOS 26.1, on Fuel");
    expect(contextLine({ appVersion: null, build: null, device: null, os: null, screen: null })).toBe("");
  });
  test("support email has the context and no email address", () => {
    const e = reportEmail({ id: "r1", kind: "bug", body: "Rest timer froze after the third set\nThen it skipped", memberId: "u1", createdAt: "2026-12-13T10:00:00Z", screenshotUrl: null, appVersion: "1.2.0", build: "45", device: "iPhone 16", os: "iOS 26.1", screen: "/logger" });
    expect(e.subject).toBe("Bug: Rest timer froze after the third set…");
    expect(e.text).toContain("Screen: Logger (/logger)");
    expect(e.text).toContain("Screenshot: none");
    expect(e.text).not.toMatch(/@/);
  });
});

test("what's new: newest first, short lines, no em dashes", async () => {
  const { WHATS_NEW, releaseDate } = await import("../src/whats-new.ts");
  const dates = WHATS_NEW.map((r) => r.date);
  expect([...dates].sort().reverse()).toEqual(dates);
  for (const r of WHATS_NEW) for (const l of r.lines) {
    expect(l.length).toBeLessThanOrEqual(90);
    expect(l).not.toContain("—");
  }
  expect(releaseDate("2026-12-27")).toBe("27 December 2026");
});
