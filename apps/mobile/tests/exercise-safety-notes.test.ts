// The exercise page shows the safety note that howTo (core) gives it, before the cues, as one spoken stop.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const page = readFileSync(join(import.meta.dir, "..", "src/app/library/[id].tsx"), "utf8");

describe("exercise page safety note", () => {
  test("comes from howTo, and is drawn only when there is one", () => {
    expect(page).toContain("const how = howTo(ex);");
    expect(page).toContain("{how.safety ? (");
    expect(page).toContain("<Text>{how.safety}</Text>");
    // Never read straight off the exercise or the language file.
    expect(page).not.toMatch(/ex\.safety|cues:exercises/);
  });

  test("sits under How to do it, before the cues, and is one stop for VoiceOver", () => {
    const label = page.indexOf('t("screens:library.id.howToDoIt")');
    const note = page.indexOf("{how.safety ? (");
    const cues = page.indexOf("how.cues.map(");
    expect(label).toBeGreaterThan(-1);
    expect(note).toBeGreaterThan(label);
    expect(cues).toBeGreaterThan(note);
    expect(page).toContain('accessible accessibilityLabel={t("screens:library.id.beforeYouStartSpoken", { note: how.safety })}');
    expect(page).toContain('t("screens:library.id.beforeYouStart")');
  });

  test("keeps the general cues line for exercises without cues of their own, after the note", () => {
    const line = '{how.general ? <Text variant="caption" tone="muted">{t("screens:library.id.generalCuesForThisKind")}</Text> : null}';
    expect(page).toContain(line);
    expect(page.indexOf(line)).toBeGreaterThan(page.indexOf("{how.safety ? ("));
    expect(page.indexOf(line)).toBeLessThan(page.indexOf("how.cues.map("));
  });
});
