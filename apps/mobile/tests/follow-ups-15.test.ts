// Follow-ups 15 wiring: sentences that JSX runs together, the Nutrition note, and the run screen's fastest split.
// The language rules are in core (packages/core/tests/follow-ups-15.test.mjs).
import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sentencesRunTogether } from "./helpers/joined-copy";

const SRC = join(import.meta.dir, "../src");
const read = (p: string) => readFileSync(join(SRC, p), "utf8");

describe("no two sentences run together where JSX joins pieces", () => {
  test("nowhere in the app does a piece ending a sentence meet the next with nothing between", () => {
    expect(sentencesRunTogether(SRC)).toEqual([]);
  });

  test("the check finds the join, side by side or on lines of their own, and leaves separate blocks alone", () => {
    const dir = mkdtempSync(join(tmpdir(), "joined-copy-"));
    try {
      mkdirSync(join(dir, "app"));
      const a = 't("screens:settings.nutrition.sessionsYouLogIn4core", { energy: x })';
      const b = 't("screens:settings.nutrition.halfOfAnExtraSession")';
      writeFileSync(join(dir, "app/side.tsx"), `const A = () => <Text>{${a}}{${b}}</Text>;\n`);
      writeFileSync(join(dir, "app/lines.tsx"), `const A = () => (\n  <Text>\n    {${a}}\n    {adult ? ${b} : ""}\n  </Text>\n);\n`);
      // A space between them, or each in its own element: fine.
      writeFileSync(join(dir, "app/fine.tsx"), `const A = () => <View><Text>{${a}} {${b}}</Text>{ok ? <Text>{${b}}</Text> : null}</View>;\n`);
      expect(sentencesRunTogether(dir).map((j) => j.at).sort()).toEqual(["app/lines.tsx:3", "app/side.tsx:1"]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("the Nutrition note is two paragraphs, the second for adults only", () => {
    const src = read("app/settings/nutrition.tsx");
    expect(src).toContain('{t("screens:settings.nutrition.sessionsYouLogIn4core", { energy: fmt.energy(ACTIVITY_DAY_KCAL_CAP) })}\n      </Text>');
    expect(src).toContain('{adult ? (\n        <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>\n          {burnBackLine(healthAppPhone(), ');
    // The second paragraph names only the apps this phone can connect (health-app-names.ts in core).
  });
});

describe("the fastest split", () => {
  test("its gap is the layout's, and it is read as one", () => {
    const src = read("app/run/index.tsx");
    expect(src).toContain('<View accessible accessibilityLabel={tx("screens:run.index.timeFastest", { time: s.time })} style={{ flexDirection: "row", gap: textGap(space.sm, fontScale) }}>');
    expect(src).toContain('{tx("screens:run.index.fastest")}');
  });
});
