// Follow-ups 16 wiring: the chat row's label, the wider joined-copy check, and a gap that grows with the text.
// The language rules are in core (packages/core/tests/follow-ups-16.test.mjs).
import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sentencesRunTogether } from "./helpers/joined-copy";
import { BODY_MAX_FONT_SCALE, space, textGap } from "../src/ui/tokens";

const SRC = join(import.meta.dir, "../src");
const CORE = join(import.meta.dir, "../../../packages/core/src");
const read = (p: string) => readFileSync(join(SRC, p), "utf8");

describe("a chat row is read as one sentence", () => {
  test("the list's label comes from chatRowLabel in core", () => {
    expect(read("app/squad/chats.tsx")).toContain("accessibilityLabel={chatRowLabel({ title: x.title, preview, unread: x.unread, muted: x.muted })}");
  });
});

describe("the joined-copy check, wider", () => {
  test("nothing in the app or in core runs two sentences together", () => {
    expect(sentencesRunTogether(SRC)).toEqual([]);
    expect(sentencesRunTogether(CORE)).toEqual([]);
  });

  test("it finds template strings, + joins and literal text beside a key, and leaves spaced joins alone", () => {
    const dir = mkdtempSync(join(tmpdir(), "joined-copy-"));
    try {
      mkdirSync(join(dir, "app"));
      // Ends with a full stop.
      const a = 't("screens:settings.nutrition.sessionsYouLogIn4core", { energy: x })';
      // Starts with a word.
      const b = 't("screens:settings.nutrition.halfOfAnExtraSession")';
      const cases: Record<string, string> = {
        "template.ts": "const s = `${" + a + "}${" + b + "}`;\n",
        "template-literal.ts": "const s = `${" + a + "}Then more`;\n",
        "plus.ts": `const s = ${a} + ${b};\n`,
        "plus-literal.ts": `const s = ${a} + "Then more";\n`,
        "jsx-literal.tsx": `const A = () => <Text>{${a}}Then more</Text>;\n`,
        "jsx-before.tsx": `const A = () => <Text>Note.{${b}}</Text>;\n`,
        // Fine: a space between, or nothing that ends a sentence.
        "fine.tsx": "const A = () => <Text>{" + a + "} Then more</Text>;\nconst s = `${" + a + "} ${" + b + "}`;\nconst n = `${name}${count}`;\nconst f = () => { return x; };\n",
      };
      for (const [name, code] of Object.entries(cases)) writeFileSync(join(dir, "app", name), code);
      expect(sentencesRunTogether(dir).map((j) => j.at.replace(/:\d+$/, "")).sort()).toEqual(
        ["app/jsx-before.tsx", "app/jsx-literal.tsx", "app/plus-literal.ts", "app/plus.ts", "app/template-literal.ts", "app/template.ts"],
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("a gap inside a line grows with the text", () => {
  test("the same at the default size, wider as the text grows, and no wider than the text can get", () => {
    expect(textGap(space.sm, 1)).toBe(8);
    expect(textGap(space.sm, 1.35)).toBe(11);
    expect(textGap(space.sm, 2)).toBe(16);
    expect(textGap(space.sm, 3.12)).toBe(space.sm * BODY_MAX_FONT_SCALE);
    expect(textGap(space.sm, 0.82)).toBe(7);
  });

  test("Text grows body text by the same cap, and the fastest split's gap uses it", () => {
    expect(read("ui/Text.tsx")).toContain("(LARGE_VARIANTS.has(variant) ? 1.5 : BODY_MAX_FONT_SCALE)");
    expect(read("app/run/index.tsx")).toContain('style={{ flexDirection: "row", gap: textGap(space.sm, fontScale) }}');
  });
});
