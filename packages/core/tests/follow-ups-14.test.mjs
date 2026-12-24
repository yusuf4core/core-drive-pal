// Follow-ups 14: a number kept with its unit in the live heading, no two spaces in a row in member copy, History's set
// numbers without warm-ups, the progress role only with a figure, and the take-back of a run of failed writes on a row.
import { describe, expect, it } from "bun:test";
import { RESOURCES } from "../src/language-files.ts";
import { t } from "../src/i18n.ts";
import { alreadyTakenBack, putRow, rowAfterFailure, takeBack } from "../src/optimistic.ts";
import { keepNumberWithUnit, liveExerciseTitle, addSet, startWorkout } from "../src/workout-session.ts";
import { loggedSetLabel, pastSetLabels } from "../src/cardio-entry.ts";
import { saysHowFar } from "../src/progress-role.ts";

const NBSP = " ";
const leaves = (node, path = []) =>
  typeof node === "string" ? [[path.join("."), node]] : Array.isArray(node) ? [] : Object.entries(node).flatMap(([k, v]) => leaves(v, [...path, k]));

describe("the live heading keeps a number with its unit", () => {
  const T = Date.parse("2026-12-24T18:00:00Z");
  const defaults = { restCompoundSec: 150, restIsolationSec: 75, warmupSets: false, autoStartRest: true };
  const ctx = { history: [], feedback: [], age: 30, equipment: ["bodyweight"], week: 1, deloadEvery: 4, defaults };
  const walk = (sets) => ({ id: "walk-minutes", name: "Brisk walk", sets, reps: "20", targetRpe: 6, restSec: 0, isLower: true, alternatives: [] });
  const start = (exercises) => startWorkout({ id: "w", programme: { id: "p", deloadEvery: 4 }, day: { id: "d1", title: "Session", exercises }, date: "2026-12-24", week: 1, now: T, ctx });

  it("“20 min” and “2 rounds” never break, so “min” is never alone on a line", () => {
    const one = start([walk(1)]);
    expect(liveExerciseTitle(one.exercises[0])).toBe(`Brisk walk · 20${NBSP}min`);
    const two = addSet(one, one.exercises[0].key);
    const title = liveExerciseTitle(two.exercises[0]);
    expect(title).toBe(`Brisk walk · 2${NBSP}rounds of 20${NBSP}min`);
    // Read the same: a no-break space is still a space to a screen reader and to a search.
    expect(title.replace(/ /g, " ")).toBe("Brisk walk · 2 rounds of 20 min");
  });

  it("the language file keys keep the count with “round” or “rounds”", () => {
    const train = RESOURCES["en-GB"].train.workoutSession;
    expect(train.roundsOf_one).toContain(`{{count}}${NBSP}round of`);
    expect(train.roundsOf_other).toContain(`{{count}}${NBSP}rounds of`);
  });

  it("only the space between a digit and a word changes", () => {
    expect(keepNumberWithUnit("Run · 800 m")).toBe(`Run · 800${NBSP}m`);
    expect(keepNumberWithUnit("Barbell back squat")).toBe("Barbell back squat");
    expect(keepNumberWithUnit("21s · 8-12 reps")).toBe(`21s · 8-12${NBSP}reps`);
    expect(keepNumberWithUnit("1,000 m")).toBe(`1,000${NBSP}m`);
  });
});

describe("no two spaces in a row in member copy", () => {
  // The split time on the run screen pads “Fastest” with two spaces on purpose; nothing else may.
  const ALLOWED = new Set(["en-GB/screens/run.index.timeFastest"]);

  it("no language file string holds two spaces in a row", () => {
    const found = [];
    for (const [lang, files] of Object.entries(RESOURCES)) {
      for (const [ns, tree] of Object.entries(files)) {
        for (const [key, text] of leaves(tree)) if (/ {2}/.test(text) && !ALLOWED.has(`${lang}/${ns}/${key}`)) found.push(`${lang}/${ns}/${key}`);
      }
    }
    expect(found).toEqual([]);
  });

  it("the three lines once joined from pieces read as one sentence, singular and plural", () => {
    const built = [
      t("screens:logger.index.warmUpsNotCounted", { count: 1 }),
      t("screens:logger.index.warmUpsNotCounted", { count: 3 }),
      t("screens:settings.subscription.billedThroughAppStore"),
      t("screens:settings.subscription.billedThroughGooglePlay"),
      t("screens:progress.muscleRegion.setsAWeek", { count: 1 }),
      t("screens:progress.muscleRegion.setsAWeek", { count: 12 }),
      t("screens:progress.muscleRegion.aboutSetsAWeek", { count: 1 }),
      t("screens:progress.muscleRegion.aboutSetsAWeek", { count: 7 }),
    ];
    expect(built).toEqual([
      "1 warm-up set not counted.",
      "3 warm-up sets not counted.",
      "Subscriptions are billed and cancelled through your App Store account.",
      "Subscriptions are billed and cancelled through your Google Play account.",
      "1 set a week on average over the last 4 weeks.",
      "12 sets a week on average over the last 4 weeks.",
      "About 1 set a week on average over the last 4 weeks.",
      "About 7 sets a week on average over the last 4 weeks.",
    ]);
    for (const line of built) expect(line).not.toMatch(/\s{2}/);
  });
});

describe("a past workout numbers its sets as the logger does", () => {
  it("one warm-up and one working set: “Warm-up”, “Set 1”, as the logger said", () => {
    expect(pastSetLabels("bench-press", ["warmup", "working"])).toEqual(["Warm-up", "Set 1"]);
  });

  it("warm-ups anywhere are not counted; with none, it is as before", () => {
    expect(pastSetLabels("bench-press", ["warmup", "warmup", "working", "working", "working"])).toEqual(["Warm-up", "Warm-up", "Set 1", "Set 2", "Set 3"]);
    expect(pastSetLabels("bench-press", ["working", "working"])).toEqual(["Set 1", "Set 2"]);
    expect(pastSetLabels("bench-press", [undefined, undefined])).toEqual(["Set 1", "Set 2"]);
  });

  it("a block of minutes counts its working rounds only: one after a warm-up is “Time”", () => {
    expect(pastSetLabels("walk-minutes", ["warmup", "working"])).toEqual(["Warm-up", "Time"]);
    expect(pastSetLabels("walk-minutes", ["working", "working"])).toEqual(["Round 1", "Round 2"]);
  });

  it("with no warm-ups, the same as each row's own label", () => {
    const types = ["working", "working", "working"];
    expect(pastSetLabels("run-distance", types)).toEqual(types.map((s, i) => loggedSetLabel("run-distance", s, i + 1, types.length)));
  });
});

describe("a ring or macro bar is progress only when its label says how far", () => {
  it("needs a figure", () => {
    expect(saysHowFar("1,200 kcal left of 2,000")).toBe(true);
    expect(saysHowFar("Today’s fuel, 0% of your target")).toBe(true);
    expect(saysHowFar("Calories")).toBe(false);
    expect(saysHowFar("")).toBe(false);
    expect(saysHowFar(undefined)).toBe(false);
  });

  it("every label the calorie ring and the macro bars give says how far, in every mode", () => {
    const labels = [
      t("screens:fuel.visuals.todaySFuelOfYour", { value: 0 }),
      t("screens:fuel.visuals.leftOf", { shown: "2,000", energyUnit: "kcal", energyValue: "2,000" }),
      t("screens:fuel.visuals.eatenOf", { shown: "2,100", energyUnit: "kJ", energyValue: "2,000" }),
      t("screens:fuel.visuals.ofYourTarget", { label: "Protein", value: 0 }),
      t("screens:fuel.visuals.ofGrams", { label: "Protein", value: 0, target: 160 }),
    ];
    for (const l of labels) expect(saysHowFar(l)).toBe(true);
  });
});

describe("a run of writes on one row, every save failing", () => {
  const e = (kcal) => ({ id: "f", kcal });
  const step = (at, before, after, overlap = [], status = "error") => ({ at, status, before, after, overlap });

  it("edit then remove, both failing, in either order: the entry as the server has it", () => {
    const edit = step(1, e(300), e(450));
    const remove = step(2, e(450), null, [1]);
    // The remove fails last.
    expect(rowAfterFailure([edit, remove], 2)).toEqual(e(300));
    // The edit fails while the remove still saves: the remove's change stays on show.
    expect(rowAfterFailure([edit, { ...remove, status: "pending" }], 1)).toBeNull();
    // Then the remove fails.
    expect(rowAfterFailure([edit, remove], 2)).toEqual(e(300));
  });

  it("remove, Undo, edit, all failing, in any order: the entry as the server has it, unedited", () => {
    const remove = step(1, e(300), null);
    const undo = step(2, null, e(300), [1]);
    const edit = step(3, e(300), e(450), [1, 2]);
    for (const last of [1, 2, 3]) expect(rowAfterFailure([remove, undo, edit], last)).toEqual(e(300));
    // The edit fails first while the others save: the Undo's entry shows.
    const pending = (s) => ({ ...s, status: "pending" });
    expect(rowAfterFailure([pending(remove), pending(undo), edit], 3)).toEqual(e(300));
    // The Undo fails first while the edit saves: the edit shows.
    expect(rowAfterFailure([pending(remove), undo, pending(edit)], 2)).toEqual(e(450));
  });

  it("a write that saved stands: the row shows it, as the server has it", () => {
    expect(rowAfterFailure([step(1, e(300), e(450), [], "success"), step(2, e(450), null, [1])], 2)).toEqual(e(450));
  });

  it("a write that failed before this one started is not in its run", () => {
    // Removed and failed (taken back), then removed again: the second failing puts back what it found.
    expect(rowAfterFailure([step(1, e(300), null), step(2, e(300), null)], 2)).toEqual(e(300));
  });

  it("a row sets the list: out, replaced where it is, or added at the end", () => {
    const list = [{ id: "a", v: 1 }, { id: "b", v: 1 }];
    expect(putRow(list, "a", null)).toEqual([{ id: "b", v: 1 }]);
    expect(putRow(list, "a", { id: "a", v: 2 })).toEqual([{ id: "a", v: 2 }, { id: "b", v: 1 }]);
    expect(putRow(list, "c", { id: "c", v: 1 })).toEqual([...list, { id: "c", v: 1 }]);
    expect(putRow(undefined, "c", null)).toEqual([]);
  });
});

describe("a ring's figure in any script", () => {
  // formatNumber writes figures in the language's own digits, so a label in Arabic or Hindi digits still says how far.
  it("counts digits of every script as a figure, not only 0 to 9", () => {
    const arabic = (1200).toLocaleString("ar-EG");
    const devanagari = (40).toLocaleString("hi-IN-u-nu-deva");
    expect(/[0-9]/.test(arabic)).toBe(false);
    expect(/[0-9]/.test(devanagari)).toBe(false);
    expect(saysHowFar(`${arabic} kcal`)).toBe(true);
    expect(saysHowFar(`${devanagari}%`)).toBe(true);
    // Words in those scripts are not figures.
    expect(saysHowFar("السعرات")).toBe(false);
    expect(saysHowFar("कैलोरी")).toBe(false);
  });
});

// Writes queued by the previous build (#168) carry `overlap` and no rows. Replayed on this build, they keep its rule.
describe("the previous build's rule, for the writes it queued", () => {
  const add = (at, status = "pending") => ({ at, rowIds: ["g"], status });
  const row = (id) => ({ id });

  it("write fails first, then its Undo: the Undo leaves the row alone", () => {
    expect([...alreadyTakenBack([add(1, "error"), add(2)], [1], ["g"])]).toEqual(["g"]);
  });

  it("an earlier write still saving, one that failed before this one started, or another row's: nothing left alone", () => {
    expect(alreadyTakenBack([add(1), add(2)], [1], ["g"]).size).toBe(0);
    expect(alreadyTakenBack([add(1, "error"), add(2)], [], ["g"]).size).toBe(0);
    expect([...alreadyTakenBack([{ at: 1, rowIds: ["g", "h"], status: "error" }], [1], ["g", "k"])]).toEqual(["g"]);
  });

  it("rows to leave alone are left as they are, the others taken back", () => {
    const leave = new Set(["b"]);
    expect(takeBack([row("a"), row("b"), row("c")], { added: [row("b"), row("c")] }, leave)).toEqual([row("a"), row("b")]);
    expect(takeBack([row("a")], { removed: [row("b"), row("c")] }, leave)).toEqual([row("a"), row("c")]);
  });
});
