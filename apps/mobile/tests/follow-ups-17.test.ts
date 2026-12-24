// Follow-ups 17 wiring: spoken labels through spoken-text in core, one body text cap, the joined-copy check through
// variables, join("") and concat, and no hand-typed waiting dots. The rules are in packages/core/tests/follow-ups-17.test.mjs.
import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { sentencesRunTogether } from "./helpers/joined-copy";
import { BODY_MAX_FONT_SCALE, space, textGap } from "../src/ui/tokens";

const SRC = join(import.meta.dir, "../src");
const read = (p: string) => readFileSync(join(SRC, p), "utf8");
const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? sources(p) : /\.tsx?$/.test(f) ? [p] : [];
  });

describe("spoken labels end each sentence once", () => {
  test("Connected apps stacks a description and its status with a pause between", () => {
    const src = read("app/settings/connected.tsx");
    expect(src).toContain("detail={stackLines([a.what, line])}");
    expect(src).not.toContain("${a.what}\\n${line}");
  });

  test("the help lines after a worrying post pause between body and numbers", () => {
    expect(read("components/squad/support.ts")).toContain("stackLines([note.body, stackLines(note.lines.map((l) => `${l.name}: ${l.how}`))], true)");
  });

  test("labels built as “title. detail” go through spokenLine", () => {
    for (const f of ["app/streak.tsx", "app/music/apps.tsx", "app/body/target.tsx", "app/coach/index.tsx", "app/log/index.tsx", "components/HowSheetView.tsx"]) {
      expect(read(f)).toContain("accessibilityLabel={spokenLine(");
    }
    // None left that add a full stop after a piece by hand (onboarding is the owner’s).
    const left = sources(SRC)
      .filter((f) => !relative(SRC, f).startsWith("app/(auth)") && !relative(SRC, f).startsWith("components/onboarding"))
      .filter((f) => /accessibilityLabel=\{`\$\{[\w.[\]]+\}\. \$\{/.test(readFileSync(f, "utf8")));
    expect(left.map((f) => relative(SRC, f))).toEqual([]);
  });
});

describe("one cap for body text", () => {
  test("textGap stops growing where body text does", () => {
    expect(textGap(space.sm, 10)).toBe(space.sm * BODY_MAX_FONT_SCALE);
    expect(textGap(space.sm, BODY_MAX_FONT_SCALE)).toBe(space.sm * BODY_MAX_FONT_SCALE);
  });

  test("Text, fields and counters cap body text with BODY_MAX_FONT_SCALE, never a number of their own", () => {
    expect(read("ui/Text.tsx")).toContain("(LARGE_VARIANTS.has(variant) ? 1.5 : BODY_MAX_FONT_SCALE)");
    expect(read("ui/TextField.tsx")).toContain("maxFontSizeMultiplier={BODY_MAX_FONT_SCALE}");
    expect(read("ui/CountUp.tsx")).toContain("maxFontSizeMultiplier = BODY_MAX_FONT_SCALE,");
    const typed = sources(SRC).filter((f) => new RegExp(`maxFontSizeMultiplier(=\\{| = )${BODY_MAX_FONT_SCALE}\\b(?!\\.)`).test(readFileSync(f, "utf8")));
    expect(typed.map((f) => relative(SRC, f))).toEqual([]);
  });
});

describe("waiting words", () => {
  test("no hand-typed dots: a busy row shows the language file’s single ellipsis", () => {
    expect(sources(SRC).filter((f) => /["'`]\.\.\.["'`]/.test(readFileSync(f, "utf8"))).map((f) => relative(SRC, f))).toEqual([]);
    expect(read("app/settings/connected.tsx").match(/t\("screens:settings\.connected\.busy"\)/g)).toHaveLength(1); // the app rows; the Spotify row went with #115
  });
});

describe("the joined-copy check through variables, join and concat", () => {
  test("it finds each shape, and leaves spaced joins alone", () => {
    const dir = mkdtempSync(join(tmpdir(), "joined-copy-"));
    try {
      mkdirSync(join(dir, "app"));
      // Ends with a full stop.
      const a = 't("screens:settings.nutrition.sessionsYouLogIn4core", { energy: x })';
      // Starts with a word.
      const b = 't("screens:settings.nutrition.halfOfAnExtraSession")';
      const cases: Record<string, string> = {
        "variable-template.ts": `const intro = ${a};\nconst s = \`\${intro}\${${b}}\`;\n`,
        "variable-plus.ts": `const intro = ${a};\nconst s = intro + ${b};\n`,
        "join.ts": `const s = [${a}, ${b}].join("");\n`,
        "join-variable.ts": `const intro = ${a};\nconst outro = ${b};\nconst s = [intro, outro].join("");\n`,
        "concat.ts": `const s = ${a}.concat(${b});\n`,
        "concat-literal.ts": `const s = "Note.".concat(${b});\n`,
        // Fine: joined with a space, or pieces that do not end a sentence.
        "fine.ts": `const intro = ${a};\nconst s = [intro, ${b}].join(" ");\nconst u = \`\${intro} \${${b}}\`;\nconst v = [${b}, ${b}].join("");\nconst w = ${b}.concat(" ", ${a});\n`,
      };
      for (const [name, code] of Object.entries(cases)) writeFileSync(join(dir, "app", name), code);
      expect([...new Set(sentencesRunTogether(dir).map((j) => j.at.replace(/:\d+$/, "")))].sort()).toEqual(
        ["app/concat-literal.ts", "app/concat.ts", "app/join-variable.ts", "app/join.ts", "app/variable-plus.ts", "app/variable-template.ts"],
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
