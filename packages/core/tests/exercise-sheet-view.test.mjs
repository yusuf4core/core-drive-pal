// The app's exercise sheet draws only what core gives it. Where a tap goes (with the sheet off: exactly today's page, as
// main pushes it), which sections show and in what order (never an empty heading), the small map's shades and words,
// the figure (the placeholder until figures are approved, frames once they are), swap or browse, and the under-18 rules.
import { afterEach, describe, expect, it } from "bun:test";
import { customExerciseFromRow } from "../src/custom-exercises.ts";
import { EXERCISES, MERGED_EXERCISE_IDS, setCustomExercises } from "../src/exercises.ts";
import { exercisePageFor, liveExerciseMenu, PAGE_FROM_LOGGER } from "../src/exercise-library.ts";
import { exerciseHistory, exerciseSheet, isForLaunch, NOT_FOR_LAUNCH } from "../src/exercise-sheet.ts";
import {
  exerciseOpenTarget, nameOpensSheet, PAGE_ROUTE, pageOpenTarget, SHEET_FIGURE_FADE_MS, SHEET_FIGURE_HOLD_MS, SHEET_ROUTE, sheetFigure, sheetMeta, sheetMode, sheetMuscles, sheetSections, sheetWords,
  swappedToast, swapNote,
} from "../src/exercise-sheet-view.ts";
import { MUSCLE_SHADES } from "../src/muscle-colours.ts";
import { setText } from "../src/workout-session.ts";

afterEach(() => setCustomExercises([]));

const LAUNCH = EXERCISES.filter((e) => isForLaunch(e.id));
const set = (weightKg, reps, extra = {}) => ({ weightKg, reps, rpe: 8, done: true, setType: "working", ...extra });
const workout = (exerciseId, sets, date) => ({ id: `${exerciseId}-${date}`, date, week: 1, programmeId: "p", dayId: "d", title: "Day", durationMin: 30, volumeKg: 0, prs: [], exercises: [{ exerciseId, name: exerciseId, isLower: false, sets }] });
const ownRow = { id: "11111111-1111-1111-1111-111111111111", name: "Prowler drive", primary_muscles: ["quads", "glutes"], secondary_muscles: ["calves"], equipment: "machine", kind: "weight_reps" };
const allText = (value) => JSON.stringify(value);

describe("where a tap on an exercise goes", () => {
  it("with the sheet off, every exercise goes to today's page exactly as main pushes it, from a workout and from the preview", () => {
    for (const ex of EXERCISES) {
      const page = exercisePageFor(ex.id, ex.name);
      const menu = liveExerciseMenu(ex.id, ex.name, false).find((m) => m.action === "how-to");
      // Main's logger: router.push({ pathname: "/library/[id]", params: { id: pick.pageId, from: PAGE_FROM_LOGGER } }).
      expect(exerciseOpenTarget(ex.id, ex.name, false, { key: "e1" })).toEqual({ pathname: "/library/[id]", params: { id: menu.pageId, from: PAGE_FROM_LOGGER } });
      // Main's session preview: router.push({ pathname: "/library/[id]", params: { id: page.id } }).
      expect(exerciseOpenTarget(ex.id, ex.name, false)).toEqual({ pathname: "/library/[id]", params: { id: page.id } });
      expect(nameOpensSheet(ex.id, ex.name, false)).toBe(false);
    }
    expect(PAGE_ROUTE).toBe("/library/[id]");
  });

  it("with the sheet off, what the screens really pass (the page they found for any id and any name) is pushed as main pushes it", () => {
    // Every id a workout or plan can hold (each exercise, and each merged id), against every name it can carry.
    const ids = [...EXERCISES.map((e) => e.id), ...Object.keys(MERGED_EXERCISE_IDS)];
    const names = [...EXERCISES.map((e) => e.name), "Prowler drive", ""];
    let pairs = 0;
    for (const id of ids) {
      for (const name of names) {
        // The logger's menu: main pushed { id: pick.pageId, from: PAGE_FROM_LOGGER }; the screens now pass that pageId.
        const pick = liveExerciseMenu(id, name, false).find((m) => m.action === "how-to");
        if (pick?.pageId) expect(pageOpenTarget(pick.pageId, false, { key: "e1" })).toEqual({ pathname: "/library/[id]", params: { id: pick.pageId, from: PAGE_FROM_LOGGER } });
        // The session preview and the logger's name: main pushed { id: page.id }.
        const page = exercisePageFor(id, name);
        if (page) expect(pageOpenTarget(page.id, false)).toEqual({ pathname: "/library/[id]", params: { id: page.id } });
        pairs++;
      }
    }
    expect(pairs).toBeGreaterThan(40000);
    // The pair the review found: the page found is opened as it is, never worked out again from the name.
    const found = exercisePageFor("cable-lat-pulldown", "Weighted pull-up");
    expect(pageOpenTarget(found.id, false, { key: "e1" }).params.id).toBe(found.id);
  });

  it("with the sheet on, a launch exercise opens the sheet, with its place in the workout when there is one", () => {
    for (const ex of LAUNCH) {
      expect(exerciseOpenTarget(ex.id, ex.name, true)).toEqual({ pathname: SHEET_ROUTE, params: { id: ex.id } });
      expect(exerciseOpenTarget(ex.id, ex.name, true, { key: "x7" })).toEqual({ pathname: SHEET_ROUTE, params: { id: ex.id, key: "x7" } });
      expect(nameOpensSheet(ex.id, ex.name, true)).toBe(true);
    }
  });

  it("a not-for-launch exercise never opens the sheet: it keeps today's page, and the sheet has nothing for it", () => {
    for (const id of NOT_FOR_LAUNCH) {
      const ex = EXERCISES.find((e) => e.id === id);
      expect(exerciseOpenTarget(id, ex.name, true, { key: "e1" }).pathname).toBe(PAGE_ROUTE);
      expect(nameOpensSheet(id, ex.name, true)).toBe(false);
      expect(exerciseSheet(id)).toBe(null);
    }
  });

  it("nothing opens for an exercise with no page", () => {
    expect(exerciseOpenTarget("made-up-id", "Nothing like this", true)).toBe(null);
    expect(nameOpensSheet("made-up-id", "Nothing like this", true)).toBe(false);
  });

  it("a member's own exercise opens the sheet, and the sheet is a sensible one", () => {
    const own = customExerciseFromRow(ownRow);
    setCustomExercises([own]);
    expect(exerciseOpenTarget(own.id, own.name, true)).toEqual({ pathname: SHEET_ROUTE, params: { id: own.id } });
    const sheet = exerciseSheet(own.id);
    expect(sheet.own).toBe(true);
    expect(sheet.name).toBe("Prowler drive");
    expect(sheetMeta(sheet)[0]).toBe("Your exercise");
    expect(sheetMuscles(sheet, "light").primary.length).toBeGreaterThan(0);
    expect(sheetFigure(sheet, { body: "male", scheme: "light" }, () => true, false).kind).toBe("placeholder");
    for (const s of sheetSections(sheet)) expect(s.heading.length).toBeGreaterThan(0);
  });
});

describe("swap or browse", () => {
  const live = { exercises: [{ key: "e1", exerciseId: "bench-press", name: "Barbell bench press" }] };
  it("swaps only for the exercise still at that place in a workout under way", () => {
    expect(sheetMode("bench-press", "e1", live)).toBe("swap");
    expect(sheetMode("bench-press", undefined, live)).toBe("browse");
    expect(sheetMode("bench-press", "e1", null)).toBe("browse");
    expect(sheetMode("bench-press", "gone", live)).toBe("browse");
    // Swapped since the sheet opened: that place holds another exercise now.
    expect(sheetMode("incline-bb-press", "e1", live)).toBe("browse");
  });
  it("says what Swap does with sets already done, as the logger's Swap says it, and confirms after", () => {
    expect(swapNote("Barbell bench press")).toBe("Instead of Barbell bench press. Done sets stay as they are.");
    expect(swappedToast("Incline barbell press")).toBe("Swapped for Incline barbell press");
  });
});

describe("sections", () => {
  it("come in the sheet's order, only those the exercise has, never an empty heading, and words equal core's for every launch exercise", () => {
    const order = ["steps", "cues", "mistakes", "safety"];
    for (const ex of LAUNCH) {
      const sheet = exerciseSheet(ex.id);
      const sections = sheetSections(sheet);
      const kinds = sections.map((s) => s.kind);
      expect(kinds).toEqual(order.filter((k) => kinds.includes(k)));
      for (const s of sections) {
        expect(s.heading.length).toBeGreaterThan(0);
        if (s.kind !== "safety") expect(s.items.length).toBeGreaterThan(0);
      }
      const of = (k) => sections.find((s) => s.kind === k);
      expect(of("cues")?.items ?? []).toEqual(sheet.cues);
      expect(of("cues")?.heading ?? sheet.headings.cues).toBe(sheet.headings.cues);
      expect(of("cues")?.note ?? null).toBe(sheet.cues.length ? sheet.headings.generalCuesNote : null);
      expect(of("mistakes")?.items ?? []).toEqual(sheet.mistakes);
      expect(of("safety")?.note ?? null).toBe(sheet.safety);
      expect(of("steps")?.items ?? []).toEqual(sheet.steps);
      // No steps exist yet, so no How to do it heading anywhere.
      expect(of("steps")).toBeUndefined();
      expect(sheetMeta(sheet)).toEqual([sheet.countedIn, sheet.equipment.label, sheet.difficulty.label].filter(Boolean));
    }
  });

  it("general cues carry their note under them, never the How to do it heading", () => {
    const general = LAUNCH.map((e) => exerciseSheet(e.id)).find((s) => s.generalCues);
    const own = LAUNCH.map((e) => exerciseSheet(e.id)).find((s) => !s.generalCues && s.cues.length);
    expect(sheetSections(general).find((s) => s.kind === "cues").note).toBe("General cues for this kind of movement.");
    expect(sheetSections(own).find((s) => s.kind === "cues").note).toBe(null);
    expect(allText(sheetSections(general))).not.toContain("How to do it");
  });

  it("the safety note is read as one stop", () => {
    const withSafety = LAUNCH.map((e) => exerciseSheet(e.id)).find((s) => s.safety);
    const safety = sheetSections(withSafety).at(-1);
    expect(safety).toEqual({ kind: "safety", heading: "Before you start", note: withSafety.safety, spoken: `Before you start: ${withSafety.safety}` });
  });
});

describe("the small muscle map", () => {
  it("lights main muscles strong and helpers light in the Progress map's shades, and lists the page's names", () => {
    const sheet = exerciseSheet("bench-press");
    for (const scheme of ["light", "dark"]) {
      const m = sheetMuscles(sheet, scheme);
      expect(m.shades.filter((s) => s.color === MUSCLE_SHADES[scheme].levels[2]).map((s) => s.region)).toEqual(sheet.muscles.map.primary.map((x) => x.region));
      expect(m.shades.filter((s) => s.color === MUSCLE_SHADES[scheme].levels[0]).map((s) => s.region)).toEqual(sheet.muscles.map.secondary.map((x) => x.region));
    }
    const m = sheetMuscles(sheet, "light");
    expect(m.primary).toBe("Chest");
    expect(m.secondary).toBe(`Also: ${sheet.muscles.secondary.join(", ")}`);
    expect(m.spoken).toBe(sheet.spoken.muscleMap);
  });
  it("every launch exercise has names to list and one spoken sentence", () => {
    for (const ex of LAUNCH) {
      const m = sheetMuscles(exerciseSheet(ex.id), "dark");
      expect(m.primary.length).toBeGreaterThan(0);
      expect(m.spoken.startsWith("Muscle map.")).toBe(true);
    }
  });
});

describe("the figure", () => {
  it("is the placeholder for every exercise today, labelled, in both bodies and themes", () => {
    for (const ex of LAUNCH) {
      const sheet = exerciseSheet(ex.id);
      for (const body of ["male", "female"]) for (const scheme of ["light", "dark"]) {
        expect(sheetFigure(sheet, { body, scheme }, () => true, false)).toEqual({ kind: "placeholder", text: "No picture yet", spoken: sheet.spoken.figurePlaceholder });
      }
    }
  });

  const fake = { "bench-press": { clip: "bench-press", positions: ["start", "end"] } };
  it("with an approved figure, draws its stills in order for the member's body and theme", () => {
    const sheet = exerciseSheet("bench-press");
    const figure = sheetFigure(sheet, { body: "female", scheme: "dark" }, () => true, false, fake);
    expect(figure.kind).toBe("frames");
    expect(figure.still).toBe(false);
    expect(figure.frames.map((f) => f.key)).toEqual(["bench-press-female-start-dark", "bench-press-female-end-dark"]);
    expect(figure.frames.map((f) => f.spoken)).toEqual([sheet.spoken.figure.start, sheet.spoken.figure.end]);
    expect(SHEET_FIGURE_HOLD_MS).toBeGreaterThan(SHEET_FIGURE_FADE_MS);
  });
  it("with Reduce Motion, one still and no crossfade", () => {
    const figure = sheetFigure(exerciseSheet("bench-press"), { body: "male", scheme: "light" }, () => true, true, fake);
    expect(figure.still).toBe(true);
    expect(figure.frames.map((f) => f.key)).toEqual(["bench-press-male-start-light"]);
  });
  it("never a broken image: a still the app has no picture for gives the placeholder", () => {
    const figure = sheetFigure(exerciseSheet("bench-press"), { body: "male", scheme: "light" }, (k) => !k.endsWith("end-light"), false, fake);
    expect(figure.kind).toBe("placeholder");
  });
});

describe("under 18s see no one-rep max or heavy-single wording anywhere on the sheet", () => {
  const MAX_WORDS = /\bmax|1 ?rm|one-rep|heavy single|single rep/i;
  const heavy = [workout("bench-press", [set(80, 1), set(70, 2), set(60, 5)], "2026-12-01"), workout("back-squat", [set(100, 1)], "2026-12-02"), workout("conv-deadlift", [set(90, 3), set(100, 2)], "2026-12-03")];
  for (const age of [16, 17]) {
    it(`at ${age}, for every launch exercise`, () => {
      for (const ex of LAUNCH) {
        const sheet = exerciseSheet(ex.id);
        const history = exerciseHistory(EXERCISES.find((e) => e.id === ex.id), heavy, age, "2026-12-26");
        expect(history.oneRepMax).toBe(null);
        const shown = allText({ sections: sheetSections(sheet), meta: sheetMeta(sheet), muscles: sheetMuscles(sheet, "light"), words: sheetWords(), history, figure: sheetFigure(sheet, { body: "male", scheme: "dark" }, () => true, false), alternatives: sheet.alternatives, headings: sheet.sheetHeadings });
        expect(shown).not.toMatch(MAX_WORDS);
      }
    });
  }
  it("an adult still sees the estimated one-rep max, as today's page shows it", () => {
    const bench = EXERCISES.find((e) => e.id === "bench-press");
    expect(exerciseHistory(bench, heavy, 30, "2026-12-26").oneRepMax?.label).toBe("Estimated one-rep max");
  });
});

describe("one way to write a set", () => {
  it("the sheet writes every set as the logger and the past workout do (setText), never “60 kg × 8”", () => {
    for (const ex of LAUNCH) {
      for (const unit of ["kg", "lb"]) {
        const h = exerciseHistory(ex, [workout(ex.id, [set(60, 8), set(62.5, 6)], "2026-12-19")], 30, "2026-12-26", unit);
        const sets = [...(h.lastSession?.sets ?? []), ...(h.best ? [h.best.set] : [])];
        expect(sets.length).toBeGreaterThan(0);
        for (const s of sets) expect(s.text).not.toContain("×");
        expect(h.lastSession.sets.map((s) => s.text)).toEqual([set(60, 8), set(62.5, 6)].map((s) => setText(s, ex.id, ex.name, unit)));
      }
    }
  });
});

describe("words", () => {
  it("every word the sheet adds is in the language file: plain, no em dash, no emoji, typographic apostrophes", () => {
    const words = { ...sheetWords(), toast: swappedToast("Plank") };
    for (const w of Object.values(words)) {
      expect(w.length).toBeGreaterThan(0);
      expect(w).not.toMatch(/[—]|\p{Extended_Pictographic}|'/u);
      expect(w).not.toMatch(/exerciseSheet:|screens:/);
    }
  });
});
