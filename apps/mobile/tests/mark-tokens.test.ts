// The contrast test checks token pairs; this checks that the screens use the right token for a fill under white. A
// switch track or a ticked box carries a white thumb or tick, so it is `accentMark` or `accent`, never `accentText`
// (white on dark accentText is 2.56:1).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(import.meta.dir, "../src", path), "utf8");

describe("fills under white use accent or accentMark", () => {
  test("the AI logging confirm checkbox: accent fill, accentMark ring", () => {
    const src = read("app/log/confirm.tsx");
    expect(src).toContain('borderColor: on ? c.accentMark : c.borderStrong, backgroundColor: on ? c.accent : "transparent"');
  });

  test("the ListGroup switch track is accentMark", () => {
    const src = read("ui/ListGroup.tsx");
    expect(src).toMatch(/<Switch[^>]*trackColor=\{\{ true: c\.accentMark \}\}/);
  });

  test("no switch track or background fill in the app is accentText", () => {
    const offenders: string[] = [];
    for (const path of ["app/log/confirm.tsx", "ui/ListGroup.tsx", "components/onboarding/parts.tsx", "ui/Chip.tsx"]) {
      const src = read(path);
      if (/trackColor=\{\{[^}]*c\.accentText/.test(src) || /backgroundColor:[^,}]*c\.accentText/.test(src)) offenders.push(path);
    }
    expect(offenders).toEqual([]);
  });
});
