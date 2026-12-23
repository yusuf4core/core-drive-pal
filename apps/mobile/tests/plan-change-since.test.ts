// The fewer-days suggestion (bigChange in packages/core/src/adaptive-training.ts) only judges weeks on the plan. The
// app must pass the day the active plan was made as `since`, so a new member is never told they missed weeks they
// never had. Found by a first-time-member test on 23 December 2026, on a branch made before this was in place.
//
// Read from the source with spaces taken out, so a reflow or a rename elsewhere does not matter; what is pinned is
// that every call passes `since`, and that `since` is the active plan’s own creation day.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const source = readFileSync(join(import.meta.dir, "..", "src/data/body.ts"), "utf8");
const squash = (s: string) => s.replace(/\s+/g, "");

/** Every bigChange({ ... }) call in the file, spaces removed, with the body of the function it is in. */
const calls = [...source.matchAll(/bigChange\(\{([^}]*)\}\)/g)].map((m) => {
  const start = source.lastIndexOf("export function", m.index);
  const end = source.indexOf("\nexport ", m.index);
  return { args: squash(m[1]!), fn: squash(source.slice(start, end === -1 ? undefined : end)) };
});

describe("the fewer-days suggestion knows when the plan began", () => {
  test("bigChange is called", () => {
    expect(calls.length).toBeGreaterThan(0);
  });

  test("every call passes the since read in its own function, not another value", () => {
    for (const { args } of calls) {
      const props = args.split(",");
      // `since` as shorthand, or `since: since`. Never `since: null`, a date or another field.
      expect(props.filter((p) => p === "since" || p === "since:since")).toHaveLength(1);
      expect(props.filter((p) => p.startsWith("since:") && p !== "since:since")).toEqual([]);
    }
  });

  test("since is the active plan’s creation day, and nothing else", () => {
    for (const { fn } of calls) {
      const decls = [...fn.matchAll(/(?:const|let|var)since=([^;]+);/g)].map((m) => m[1]!);
      expect(decls).toHaveLength(1);
      const value = decls[0]!;
      // The active plan comes from useActivePlan, and since is its created_at as a local day.
      expect(fn).toMatch(/constplan=useActivePlan\(\);/);
      expect(value).toMatch(/localDateKey\(newDate\(plan\.data\??\.plan\.created_at\)\)/);
      // With no creation date there is no since (no suggestion), never today or another date.
      expect(value).toMatch(/:null$/);
      expect(value).not.toMatch(/profile|today|updated_at|Date\.now|newDate\(\)/);
      // The ternary's test is the same created_at.
      expect(value.startsWith("plan.data?.plan.created_at?")).toBe(true);
    }
  });
});
