// An inbox row on Squad lands on its own section every time. dismissTo leaves an already-open Squad screen with its old
// `segment` parameter, so the inbox asks the Squad screen for the section directly (lib/squad-section.ts).
import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { inboxSquadSection } from "@4core/core/inbox";
import { requestSquadSection, resetSquadSections, takeSquadSections } from "../src/lib/squad-section";

const src = join(import.meta.dir, "..", "src");
const read = (path: string) => readFileSync(join(src, path), "utf8");

afterEach(resetSquadSections);

describe("Squad sections asked for by the inbox", () => {
  test("an open Squad screen gets every request: friends, then the league, then the league again", () => {
    const shown: string[] = [];
    const stop = takeSquadSections((s) => shown.push(s));
    requestSquadSection("friends");
    requestSquadSection("league");
    requestSquadSection("league");
    requestSquadSection("groups");
    expect(shown).toEqual(["friends", "league", "league", "groups"]);
    stop();
  });

  test("a Squad screen that opens later takes the request once, and no stale one after", () => {
    requestSquadSection("league");
    const first: string[] = [];
    takeSquadSections((s) => first.push(s))();
    expect(first).toEqual(["league"]);
    const second: string[] = [];
    takeSquadSections((s) => second.push(s))();
    expect(second).toEqual([]);
  });

  test("a closed Squad screen hears nothing", () => {
    const shown: string[] = [];
    takeSquadSections((s) => shown.push(s))();
    requestSquadSection("friends");
    expect(shown).toEqual([]);
  });

  test("the inbox asks for the row's section before going back to the tabs, and Squad listens", () => {
    const open = read("lib/inbox-open.ts");
    expect(open).toContain("const section = inboxSquadSection(path);");
    expect(open).toContain("if (section) requestSquadSection(section);");
    expect(open.indexOf("requestSquadSection(section)")).toBeLessThan(open.indexOf("router.dismissTo"));
    expect(read("app/(tabs)/squad/index.tsx")).toContain("useEffect(() => takeSquadSections(setSegment), []);");
    // Only the inbox asks, so with the inbox off Squad behaves as before.
    expect(inboxSquadSection("/squad?segment=league")).toBe("league");
  });
});
