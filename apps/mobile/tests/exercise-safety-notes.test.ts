// The exercise page and the session preview show the safety note that core gives them (howTo), before the cues or
// targets, as one spoken stop, through the one SafetyNote component.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (path: string) => readFileSync(join(import.meta.dir, "..", "src", path), "utf8");
const page = read("app/library/[id].tsx");
const preview = read("app/session/[dayId].tsx");
const note = read("components/train/SafetyNote.tsx");
const DRAW = "{how.safety ? <SafetyNote note={how.safety} /> : null}";

describe("exercise page safety note", () => {
  test("comes from howTo, and is drawn only when there is one", () => {
    expect(page).toContain("const how = howTo(ex);");
    expect(page).toContain(DRAW);
    // Never read straight off the exercise or the language file.
    expect(page).not.toMatch(/ex\.safety|cues:exercises/);
  });

  test("sits under How to do it, before the cues, and is one stop for VoiceOver", () => {
    const label = page.indexOf('t("screens:library.id.howToDoIt")');
    const at = page.indexOf(DRAW);
    const cues = page.indexOf("how.cues.map(");
    expect(label).toBeGreaterThan(-1);
    expect(at).toBeGreaterThan(label);
    expect(cues).toBeGreaterThan(at);
    expect(note).toContain('<View accessible accessibilityLabel={t("screens:library.id.beforeYouStartSpoken", { note })}');
    expect(note).toContain('t("screens:library.id.beforeYouStart")');
    expect(note).toContain("<Text>{note}</Text>");
  });

  test("keeps the general cues line for exercises without cues of their own, after the note", () => {
    const line = '{how.general ? <Text variant="caption" tone="muted">{t("screens:library.id.generalCuesForThisKind")}</Text> : null}';
    expect(page).toContain(line);
    expect(page.indexOf(line)).toBeGreaterThan(page.indexOf(DRAW));
    expect(page.indexOf(line)).toBeLessThan(page.indexOf("how.cues.map("));
  });
});

describe("session preview", () => {
  test("each exercise's name opens its page, and a move with a note shows it before the targets", () => {
    expect(preview).toContain("const page = exercisePageFor(e.exerciseId, e.name);");
    // With the exercise sheet off, openExercise pushes the page with { id: page.id }, as before (exerciseOpenTarget in core).
    expect(preview).toContain("onPress={() => page && openExercise(page.id, e.name)}");
    expect(preview).toContain('accessibilityHint={page ? tx("screens:session.dayId.opensHowToDoIt") : undefined}');
    const drawn = preview.indexOf("{page?.safety ? <SafetyNote note={page.safety} /> : null}");
    expect(drawn).toBeGreaterThan(preview.indexOf("exerciseTitle(e.exerciseId, e.name, e.reps)"));
    expect(drawn).toBeLessThan(preview.indexOf("e.plannedSets.map("));
    // The (i) for RIR in Advanced mode stays its own button, outside the row that opens the page.
    expect(preview.indexOf('{advanced && e.targetRir !== null ? <TermInfo term="rir" /> : null}')).toBeGreaterThan(preview.indexOf("</Pressable>"));
  });
});
