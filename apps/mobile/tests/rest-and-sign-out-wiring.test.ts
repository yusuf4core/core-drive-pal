// The wiring the behaviour tests cannot reach. session-sign-out-steps.ts is tested with recorders (session-sign-out
// test), so the file that hands it the real recorder and surfaces is pinned here; and LiveWorkoutSync's new-rest
// effect, which renders native modules, is pinned by its source. Module stand-ins are refused (setup-guard).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (path: string) => readFileSync(join(import.meta.dir, "../src", path), "utf8");

describe("sign-out hands the steps the real surfaces", () => {
  const src = read("lib/session-sign-out.ts");

  test("each surface is the real function of the same name, nothing wrapped or swapped", () => {
    expect(src).toContain("const surfaces: SessionSurfaces = { hideOutside, showOutside, clearRestAlerts, parkGpsSession, endGpsSession };");
  });

  test("from the modules that own them", () => {
    expect(src).toContain('import { endGpsSession, parkGpsSession } from "./gps-recorder";');
    expect(src).toContain('import { hideOutside, showOutside } from "./outside-app";');
    expect(src).toContain('import { clearRestAlerts } from "./rest-timer";');
  });

  test("sign-out keeps the run, a gone account discards it, sign-in shows again", () => {
    expect(src).toContain("export const leaveSessionsOnSignOut = (): Promise<void> => leaveSessions(surfaces);");
    expect(src).toContain("export const discardSessionsOnSignOut = (): Promise<void> => discardSessions(surfaces);");
    expect(src).toContain("export const showSessionsOnSignIn = (): void => showSessions(surfaces);");
    // Nothing else in the file calls a surface directly.
    expect(src.match(/endGpsSession\(/g)).toBeNull();
    expect(src.match(/parkGpsSession\(/g)).toBeNull();
  });
});

describe("a new or changed rest, outside the app", () => {
  const src = read("components/LiveWorkoutSync.tsx");
  const start = src.indexOf("useEffect(() => {\n    if (endsAt === null) {");
  const end = src.indexOf("}, [endsAt, title]);", start);
  const effect = src.slice(start, end);

  test("the effect is where we expect it", () => {
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
  });

  test("the end-of-rest alert says the next set in main's words, not the bare exercise name", () => {
    expect(effect).toContain("const body = restAlertBody(ex ? { name: ex.name, exerciseId: ex.exerciseId } : null);");
    expect(effect).toContain("void scheduleRestEnd(endsAt, body);");
    // And after Allow, the same words.
    expect(effect).toContain("void scheduleRestEnd(latest.endsAt, body);");
    expect(effect.match(/scheduleRestEnd\(/g)).toHaveLength(2);
  });

  test("the lock screen and notification show the new rest at once (so -15 s and +15 s update there)", () => {
    expect(effect).toContain("if (w) restActivity.show(w);");
    expect(effect.indexOf("restActivity.show(w)")).toBeGreaterThan(effect.indexOf("void scheduleRestEnd(endsAt, body);"));
  });
});
