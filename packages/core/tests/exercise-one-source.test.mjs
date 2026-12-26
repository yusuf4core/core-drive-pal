// One source for every exercise: the app's sheet, the library index and the public website library read the same
// names, steps, cues, mistakes, muscles, safety notes and headings, the same as today's exercise page, the logger's
// "How to do it" and the library list. Not-for-launch exercises appear in none of them. Under 18s' history has no max
// wording. The public form holds nothing about any member, its words are true for every exercise, and every public
// page's slug is pinned.
import { afterEach, describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { customExerciseFromRow } from "../src/custom-exercises.ts";
import { ALL_EQUIPMENT, allExercises, EQUIPMENT_TYPES, EXERCISES, exerciseById, setCustomExercises } from "../src/exercises.ts";
import { exercisePageFor, historyKind, howTo, liveExerciseMenu, musclesWorked } from "../src/exercise-library.ts";
import {
  EMPTY_SHELF, filterChipSpoken, filterLibrary, filterName, libraryIndex, libraryResultWords, libraryTop, noteRecent, readShelf, RECENT_KEPT, RECENT_LIMIT, searchText, toggleFavourite,
} from "../src/exercise-index.ts";
import { exerciseSeo, hasPublicPage, publicExercise, publicLibrary, SEO_DESCRIPTION_MAX, SEO_TITLE_MAX } from "../src/exercise-public.ts";
import {
  alternativesFor, APPROVED_FIGURES, exerciseHistory, exerciseSheet, figureAssetKey, figureBody, figureEntry, figureFrames, figureSlot, isForLaunch, joinedNames, NOT_FOR_LAUNCH, setLine,
} from "../src/exercise-sheet.ts";
import { EXERCISE_SLUGS, exerciseIdForSlug, exerciseSlug, RETIRED_SLUGS } from "../src/exercise-slugs.ts";
import { languageResources, t } from "../src/i18n.ts";
import { setText, swapAlternatives } from "../src/workout-session.ts";
import { swapChoices } from "../src/swap-choices.ts";

afterEach(() => setCustomExercises([]));

const LAUNCH = EXERCISES.filter((e) => isForLaunch(e.id));
const NOT_LAUNCH_IDS = ["door-frame-row", "table-row", "towel-door-row", "sissy-squat", "curtsy-lunge"];
const set = (weightKg, reps, extra = {}) => ({ weightKg, reps, rpe: 8, done: true, setType: "working", ...extra });
const workout = (exerciseId, sets, date, finishedAt) => ({ id: `${exerciseId}-${date}`, date, week: 1, programmeId: "p", dayId: "d", title: "Day", durationMin: 30, volumeKg: 0, prs: [], exercises: [{ exerciseId, name: exerciseId, isLower: false, sets }], ...(finishedAt ? { finishedAt } : {}) });
const ownRow = { id: "11111111-1111-1111-1111-111111111111", name: "Prowler drive", primary_muscles: ["quads", "glutes"], secondary_muscles: ["calves"], equipment: "machine", kind: "weight_reps" };
const line = (text, spoken) => ({ text, spoken });

describe("launch status", () => {
  it("is not for launch exactly for the five the review list marks", () => {
    expect([...NOT_FOR_LAUNCH].sort()).toEqual([...NOT_LAUNCH_IDS].sort());
    for (const id of NOT_LAUNCH_IDS) expect(exerciseById(id)).toBeDefined();
    expect(LAUNCH.length).toBe(EXERCISES.length - 5);
  });
});

describe("every reader gives the same content for the same exercise", () => {
  const index = new Map(libraryIndex().map((e) => [e.id, e]));
  const pub = new Map(publicLibrary().exercises.map((e) => [e.id, e]));
  const pubIndex = new Map(publicLibrary().index.map((e) => [e.slug, e]));

  it("for every launch exercise: the sheet, the index and the public page", () => {
    for (const ex of LAUNCH) {
      const sheet = exerciseSheet(ex.id);
      const entry = index.get(ex.id);
      expect([ex.id, Boolean(sheet && entry)]).toEqual([ex.id, true]);
      expect(entry.name).toBe(sheet.name);
      if (!hasPublicPage(ex.id)) {
        expect([ex.id, pub.has(ex.id)]).toEqual([ex.id, false]);
        continue;
      }
      const page = pub.get(ex.id);
      const same = (x) => ({ name: x.name, steps: x.steps, cues: x.cues, mistakes: x.mistakes, muscles: x.muscles, safety: x.safety, headings: x.headings, equipment: x.equipment, difficulty: x.difficulty, movement: x.movement, slug: x.slug });
      expect(same(page)).toEqual(same(sheet));
      expect(entry.slug).toBe(sheet.slug);
      expect(entry.primaryRegions).toEqual(sheet.muscles.map.primary.map((m) => m.region));
      expect(entry.secondaryRegions).toEqual(sheet.muscles.map.secondary.map((m) => m.region));
      expect(entry.muscles).toEqual(sheet.muscles.primary);
      expect([entry.equipment, entry.difficulty, entry.movement]).toEqual([sheet.equipment, sheet.difficulty, sheet.movement]);
      const listed = pubIndex.get(sheet.slug);
      expect([listed.name, listed.muscles, listed.primaryRegions]).toEqual([sheet.name, sheet.muscles.primary, entry.primaryRegions]);
    }
  });

  it("matches what today's exercise page, the logger's How to do it and the library list read", () => {
    // library/[id].tsx labels equipment from EQUIPMENT_TYPES, falling back to “Other”: the same rule.
    const pageLabel = (id) => EQUIPMENT_TYPES.find((x) => x.id === id)?.label ?? t("exercises:equipment.other");
    for (const ex of LAUNCH) {
      const sheet = exerciseSheet(ex.id);
      const how = howTo(ex);
      expect(sheet.name).toBe(exerciseById(ex.id).name);
      expect({ primary: sheet.muscles.primary, secondary: sheet.muscles.secondary }).toEqual(musclesWorked(ex));
      expect([sheet.cues, sheet.mistakes, sheet.generalCues, sheet.safety]).toEqual([how.cues, how.mistakes, how.general, how.safety ?? null]);
      expect([ex.id, sheet.equipment.label]).toEqual([ex.id, pageLabel(ex.equipment)]);
      // The logger's "..." menu: How to do it opens this exercise's page, with this safety note.
      const page = exercisePageFor(ex.id, ex.name);
      expect([page.id, page.safety]).toEqual([sheet.id, sheet.safety]);
      expect(liveExerciseMenu(ex.id, ex.name, false)[0]).toMatchObject({ action: "how-to", pageId: sheet.id });
      // LibraryList's row: the primary muscles line.
      expect(index.get(ex.id).muscles.join(", ")).toBe(musclesWorked(ex).primary.join(", "));
    }
    expect(exerciseSheet("wall-ball").equipment).toEqual({ id: "other", label: "Other" });
  });

  it("lists the exercise page's muscle names by default, and keeps the map's region ids and names for the small map", () => {
    const bench = exerciseSheet("bench-press");
    expect([bench.muscles.primary, bench.muscles.secondary]).toEqual([["Chest"], ["Triceps", "Front shoulders"]]);
    expect(bench.muscles.map.primary).toEqual([{ region: "chest", name: "Chest" }]);
    expect(bench.muscles.map.secondary.map((m) => m.region).sort()).toEqual(["front-deltoids", "triceps"]);
    // The page's names are exact where the map's are not: a lateral raise works the side shoulders.
    expect(exerciseSheet("db-lateral-raise")?.muscles.primary ?? exerciseSheet("lateral-raise").muscles.primary).toContain("Side shoulders");
    expect(exerciseSheet("bb-shrug").muscles.map.primary.map((m) => m.region)).toContain("trapezius");
    for (const ex of LAUNCH) expect([ex.id, exerciseSheet(ex.id).muscles.primary.length > 0, exerciseSheet(ex.id).muscles.map.primary.length > 0]).toEqual([ex.id, true, true]);
  });

  it("returns its headings with the content, from the one source: How to do it only with steps, general cues marked", () => {
    const bench = exerciseSheet("bench-press");
    expect(bench.headings).toEqual({ musclesWorked: "Muscles worked", howToDoIt: null, cues: "Cues", generalCuesNote: null, commonMistakes: "Common mistakes", beforeYouStart: null });
    expect(bench.sheetHeadings).toEqual({ yourHistory: "Your history", alternatives: "Alternatives", swap: "Swap exercise" });
    // The Swap label is the logger's.
    expect(bench.sheetHeadings.swap).toBe(t("screens:logger.index.swapExercise"));
    for (const ex of LAUNCH) {
      const s = exerciseSheet(ex.id);
      expect([ex.id, s.headings.howToDoIt]).toEqual([ex.id, s.steps.length ? "How to do it" : null]);
      expect([ex.id, s.headings.generalCuesNote]).toEqual([ex.id, s.generalCues ? "General cues for this kind of movement." : null]);
      expect([ex.id, s.headings.beforeYouStart]).toEqual([ex.id, s.safety ? "Before you start" : null]);
    }
  });

  it("has screen reader labels for the figure, the small map, the star and Swap", () => {
    const bench = exerciseSheet("bench-press");
    expect(bench.spoken).toEqual({
      figurePlaceholder: "No picture yet for Barbell bench press",
      figure: { start: "Barbell bench press, start position", middle: "Barbell bench press, middle position", end: "Barbell bench press, end position" },
      muscleMap: "Muscle map. Main: chest. Also: triceps and front shoulders.",
      favouriteAdd: "Add Barbell bench press to favourites",
      favouriteRemove: "Remove Barbell bench press from favourites",
    });
    expect(bench.alternatives[0].swapSpoken).toBe(`Swap Barbell bench press for ${bench.alternatives[0].name}, ${bench.alternatives[0].equipment.label}`);
    expect(exerciseSheet("hammer-curl").spoken.muscleMap).toBe(`Muscle map. Main: ${joinedNames(exerciseSheet("hammer-curl").muscles.primary).toLowerCase()}.`);
  });

  it("has no numbered steps yet: the cues stand in until steps are written, and a section with nothing has no heading", () => {
    const withSteps = LAUNCH.filter((ex) => exerciseSheet(ex.id).steps.length > 0);
    expect(withSteps.map((e) => e.id)).toEqual([]);
    // A general cue that does not fit is withheld (exercise-fit.ts), so some have none: then there is no heading.
    for (const ex of LAUNCH) {
      const s = exerciseSheet(ex.id);
      expect([ex.id, s.headings.cues !== null]).toEqual([ex.id, s.cues.length > 0]);
      expect([ex.id, s.headings.commonMistakes !== null]).toEqual([ex.id, s.mistakes.length > 0]);
      if (!s.cues.length) expect([ex.id, s.headings.generalCuesNote]).toEqual([ex.id, null]);
    }
  });

  it("an old or merged id opens today's exercise", () => {
    expect(exerciseSheet("cable-lat-pulldown")?.id).toBe("lat-pulldown");
    expect(exerciseSheet("no-such-exercise")).toBeNull();
  });

  it("joins names through the language file", () => {
    expect([joinedNames([]), joinedNames(["a"]), joinedNames(["a", "b"]), joinedNames(["a", "b", "c"]), joinedNames(["a", "b", "c", "d"])]).toEqual(["", "a", "a and b", "a, b and c", "a, b, c and d"]);
  });
});

describe("not-for-launch exercises appear nowhere", () => {
  it("in no sheet, index, public page, alternative or figure", () => {
    const registry = Object.fromEntries(NOT_LAUNCH_IDS.map((id) => [id, { clip: id, positions: ["start", "end"] }]));
    const lib = publicLibrary(registry);
    for (const id of NOT_LAUNCH_IDS) {
      expect(exerciseSheet(id)).toBeNull();
      expect(publicExercise(id, registry)).toBeNull();
      expect(libraryIndex().some((e) => e.id === id)).toBe(false);
      expect(lib.exercises.some((e) => e.id === id)).toBe(false);
      expect(lib.index.some((e) => e.slug === EXERCISE_SLUGS[id])).toBe(false);
      expect(figureSlot(id, { body: "male", scheme: "light", position: "start" }, registry)).toEqual({ kind: "placeholder" });
    }
    const names = new Set(NOT_LAUNCH_IDS.map((id) => exerciseById(id).name));
    for (const ex of LAUNCH) {
      for (const alt of exerciseSheet(ex.id).alternatives) expect([ex.id, NOT_FOR_LAUNCH.has(alt.id)]).toEqual([ex.id, false]);
      for (const alt of publicExercise(ex.id)?.alternatives ?? []) expect([ex.id, names.has(alt.name)]).toEqual([ex.id, false]);
    }
  });
});

describe("no public page for blocks of minutes, sport, classes, benchmarks and the conditioning round", () => {
  const NO_PAGE = [
    "run-minutes", "ride-minutes", "swim-minutes", "walk-minutes", "hike-minutes", "row-minutes", "mobility-flow",
    "sport-boxing", "sport-run", "sport-class", "sport-ride", "sport-walk", "sport-swim", "sport-team", "sport-other",
    "bench-rounds-12", "bench-row-10", "bench-bike-5", "bench-thruster-8", "conditioning-round",
  ];

  it("leaves out exactly these 20, by the rule", () => {
    expect(LAUNCH.filter((e) => !hasPublicPage(e.id)).map((e) => e.id).sort()).toEqual([...NO_PAGE].sort());
    expect(LAUNCH.length - NO_PAGE.length).toBe(190);
  });

  it("gives them no page, no index row and no place in any public alternatives, and keeps them in the app's library", () => {
    const lib = publicLibrary();
    const slugs = new Set(NO_PAGE.map((id) => EXERCISE_SLUGS[id]));
    for (const id of NO_PAGE) {
      expect(publicExercise(id)).toBeNull();
      expect(exerciseSheet(id)?.id).toBe(id);
      expect(libraryIndex().some((e) => e.id === id)).toBe(true);
    }
    expect(lib.index.some((e) => slugs.has(e.slug))).toBe(false);
    for (const page of lib.exercises) for (const alt of page.alternatives) expect([page.id, slugs.has(alt.slug)]).toEqual([page.id, false]);
    expect(lib.exercises.length).toBe(190);
    expect(lib.index.length).toBe(190);
  });
});

describe("alternatives", () => {
  it("come in the order Swap offers them, without not-for-launch ones", () => {
    for (const id of ["bench-press", "inverted-row", "glute-bridge", "back-squat", "push-up"]) {
      const swap = swapChoices(id, ["dumbbell", "bodyweight"], 64).filter((e) => isForLaunch(e.id)).slice(0, 8).map((e) => e.id);
      expect(exerciseSheet(id, { owned: ["dumbbell", "bodyweight"] }).alternatives.map((a) => a.id)).toEqual(swap);
    }
    expect(alternativesFor("bench-press", ["barbell"]).map((a) => a.id)).toEqual(swapChoices("bench-press", ["barbell"]).filter((e) => isForLaunch(e.id)).map((e) => e.id));
  });

  it("for every launch exercise in the app: Swap's own list, in Swap's order, not-for-launch taken out, still full", () => {
    setCustomExercises([customExerciseFromRow({ ...ownRow, name: "Leg press machine", primary_muscles: ["quads"] })]);
    for (const ex of LAUNCH) {
      for (const owned of [ALL_EQUIPMENT, ["dumbbell", "bodyweight"]]) {
        const swap = swapChoices(ex.id, owned, 500).filter((e) => isForLaunch(e.id)).slice(0, 8).map((e) => e.id);
        expect([ex.id, alternativesFor(ex.id, owned).map((a) => a.id)]).toEqual([ex.id, swap]);
      }
    }
    // The member's own exercises stay in the app's alternatives, as in Swap.
    expect(exerciseSheet("leg-press").alternatives.some((a) => a.name === "Leg press machine")).toBe(true);
  });

  // Own exercises on every main muscle and kit, so they score into Swap's list for many pages.
  const manyOwn = () => ["quads", "chest", "lats", "glutes", "hamstrings", "abs", "biceps", "triceps"].flatMap((m, i) =>
    ["machine", "bodyweight", "barbell", "dumbbell", "cable", "band", "kettlebell"].map((equipment, j) =>
      customExerciseFromRow({ id: `00000000-0000-0000-0000-0000000${i}${j}000`, name: `Own ${m} ${equipment}`, primary_muscles: [m], secondary_muscles: [], equipment, kind: "weight_reps" })));

  it("on public pages: never a member's own exercise, even with many loaded in the registry, and the registry untouched", () => {
    const own = manyOwn();
    setCustomExercises(own);
    // Swap itself does offer them, so the filter is what keeps them out.
    expect(LAUNCH.some((ex) => swapAlternatives(ex.id, ALL_EQUIPMENT, 500).some((e) => e.custom))).toBe(true);
    const lib = publicLibrary();
    const ownIds = new Set(own.map((e) => e.id));
    for (const page of lib.exercises) {
      for (const a of page.alternatives) {
        const id = exerciseIdForSlug(a.slug);
        expect([page.id, a.slug, ownIds.has(id), hasPublicPage(id), a.name.startsWith("Own ")]).toEqual([page.id, a.slug, false, true, false]);
      }
    }
    expect(JSON.stringify(lib)).not.toContain("Own ");
    expect(allExercises().filter((e) => e.custom).map((e) => e.id)).toEqual(own.map((e) => e.id));
  });

  it("on public pages: Swap's order with everything but public built-in pages taken out, and as many as at 41c72ab", () => {
    for (const page of publicLibrary().exercises) {
      const swap = swapChoices(page.id, ALL_EQUIPMENT, 500).filter((e) => !e.custom && isForLaunch(e.id) && hasPublicPage(e.id)).slice(0, 8).map((e) => exerciseSlug(e.id));
      expect([page.id, page.alternatives.map((a) => a.slug)]).toEqual([page.id, swap]);
    }
    // How many alternatives each page has: 173 have 8; the rest have every one there is. Unchanged since 41c72ab, except
    // that a strength exercise no longer offers a measured test (wrist curl 5 to 4; cardio pages keep main's list).
    const counts = {};
    for (const page of publicLibrary().exercises) counts[page.alternatives.length] = (counts[page.alternatives.length] ?? 0) + 1;
    expect(counts).toEqual({ 0: 1, 1: 2, 2: 3, 3: 4, 4: 6, 6: 1, 8: 173 });
  });
});

describe("sets: one way to write them, and a spoken form", () => {
  it("reads as the logger's rows, with whole words for a screen reader", () => {
    const ex = (id) => exerciseById(id);
    expect(setLine(set(47.5, 8), ex("bench-press"))).toEqual(line("8 reps · 47.5 kg", "8 reps at 47.5 kilograms"));
    expect(setLine(set(1, 1), ex("bench-press"))).toEqual(line("1 rep · 1 kg", "1 rep at 1 kilogram"));
    expect(setLine(set(10, 5), ex("weighted-pull-up"), "lb")).toEqual(line("5 reps · +22 lb", "5 reps with 22 pounds added"));
    expect(setLine(set(0, 12), ex("push-up"))).toEqual(line("12 reps · bodyweight", "12 reps, body weight"));
    expect(setLine(set(0, 15), ex("band-chest-press"))).toEqual(line("15 reps · band", "15 reps with a band"));
    expect(setLine(set(0, 45), ex("front-plank")).spoken).toBe("45 seconds");
    expect(setLine(set(24, 40), ex("farmers-carry"))).toEqual(line("40 sec · 24 kg", "40 seconds with 24 kilograms"));
    expect(setLine(set(0, 5000), ex("run-distance"))).toEqual(line("5,000 m", "5,000 metres"));
    expect(setLine(set(100, 20), ex("sled-push-distance"))).toEqual(line("20 m · 100 kg", "20 metres with 100 kilograms"));
    expect(setLine(set(0, 1), ex("bike-calories"))).toEqual(line("1 cal", "1 calorie"));
    expect(setLine(set(20, 8), ex("assisted-pullup")).spoken).toBe("8 reps with 20 kilograms of help");
    // Every launch exercise: the text is exactly the logger's, and the spoken form has no symbol in it.
    for (const e of LAUNCH) {
      const l = setLine(set(20, 8), e);
      expect([e.id, l.text]).toEqual([e.id, setText(set(20, 8), e.id, e.name)]);
      expect([e.id, /[·×+]|\bkg\b|\blb\b|\bsec\b/.test(l.spoken)]).toEqual([e.id, false]);
    }
  });
});

describe("history", () => {
  const bench = exerciseById("bench-press");
  const history = [
    workout("bench-press", [set(40, 10, { setType: "warmup" }), set(100, 1), set(80, 5)], "2026-12-01"),
    workout("bench-press", [set(60, 8), set(47.5, 6), set(70, 3, { done: false })], "2026-12-08"),
  ];

  it("gives last session with its date, its sets and the best set, all written as the logger writes a set", () => {
    const h = exerciseHistory(bench, history, 30, "2026-12-26");
    expect(h.heading).toBe("Your history");
    expect(h.lastSession).toEqual({ heading: "Last session, 8 Dec", date: "2026-12-08", sets: [line("8 reps · 60 kg", "8 reps at 60 kilograms"), line("6 reps · 47.5 kg", "6 reps at 47.5 kilograms")] });
    expect(h.best).toEqual({ label: "Best set", set: line("1 rep · 100 kg", "1 rep at 100 kilograms") });
    expect(h.oneRepMax).toEqual({ label: "Estimated one-rep max", kg: 100, explain: "An estimate of the most you could lift once, worked out from your best set." });
    expect([h.sessions, h.empty, h.note]).toEqual([{ count: 2, text: "2 sessions" }, null, null]);
    expect(exerciseHistory(bench, history, 30, "2027-01-03").lastSession.heading).toBe("Last session, 8 Dec 2026");
  });

  it("takes the later of two workouts on one day", () => {
    const day = [workout("bench-press", [set(50, 5)], "2026-12-10", 2000), workout("bench-press", [set(55, 5)], "2026-12-10", 1000)];
    expect(exerciseHistory(bench, day, 30, "2026-12-10").lastSession.sets.map((s) => s.text)).toEqual(["5 reps · 50 kg"]);
  });

  it("under 18, picks the best set only from sets of 3 reps or more, and lists last session's sets as logged", () => {
    const young = exerciseHistory(bench, history, 16, "2026-12-26");
    // The heaviest set of 3 or more reps: 80 kg for 5, not the 100 kg single.
    expect(young.best).toEqual({ label: "Best set", set: line("5 reps · 80 kg", "5 reps at 80 kilograms") });
    expect([young.oneRepMax, young.note]).toEqual([null, null]);
    // Equal weights: the one with more reps.
    const tie = [workout("bench-press", [set(60, 3), set(60, 6), set(60, 4)], "2026-12-01")];
    expect(exerciseHistory(bench, tie, 16, "2026-12-26").best.set.text).toBe("6 reps · 60 kg");
    // Only singles and doubles: no best set line, a plain line why, and the sets still listed.
    const heavy = [workout("bench-press", [set(90, 1), set(85, 2)], "2026-12-20")];
    const h = exerciseHistory(bench, heavy, 15, "2026-12-26");
    expect(h).toEqual({
      heading: "Your history",
      today: null,
      empty: null,
      lastSession: { heading: "Last session, 20 Dec", date: "2026-12-20", sets: [line("1 rep · 90 kg", "1 rep at 90 kilograms"), line("2 reps · 85 kg", "2 reps at 85 kilograms")] },
      best: null,
      note: "Your best set shows here after a set of 3 reps or more.",
      oneRepMax: null,
      sessions: { count: 1, text: "1 session" },
    });
    // Adults are unchanged: their best is exerciseStats' (highest estimated 1RM), a single or double included.
    expect(exerciseHistory(bench, heavy, 30, "2026-12-26").best.set.text).toBe("2 reps · 85 kg");
    expect(exerciseHistory(bench, heavy, 30, "2026-12-26").note).toBeNull();
  });

  it("never gives an under 18 a set of 1 or 2 reps as best, for any loaded lift", () => {
    for (const ex of LAUNCH.filter((e) => historyKind(e) === "lift")) {
      const logs = [workout(ex.id, [set(120, 1), set(110, 2), set(50, 3), set(40, 10)], "2026-12-01"), workout(ex.id, [set(130, 1)], "2026-12-08")];
      const text = exerciseHistory(ex, logs, 16, "2026-12-26").best?.set.text ?? "";
      expect([ex.id, /^[12] reps? /.test(text) || /\b1[123]0 kg/.test(text)]).toEqual([ex.id, false]);
    }
  });

  it("in a workout, shows today's working sets first, and never says Not done yet once one is done", () => {
    const today = [set(40, 8), set(40, 8, { setType: "warmup" }), set(42.5, 6, { done: false })];
    const fresh = exerciseHistory(bench, [], 30, "2026-12-26", "kg", today);
    expect(fresh.today).toEqual({ heading: "Today", sets: [line("8 reps · 40 kg", "8 reps at 40 kilograms")] });
    expect(fresh.empty).toBeNull();
    // With history: today above last session, last session unchanged.
    const withPast = exerciseHistory(bench, history, 30, "2026-12-26", "kg", today);
    expect(withPast.today.sets.map((s) => s.text)).toEqual(["8 reps · 40 kg"]);
    expect(withPast.lastSession).toEqual(exerciseHistory(bench, history, 30, "2026-12-26").lastSession);
    // Nothing done yet today (only a warm-up, or an open set): as before.
    expect(exerciseHistory(bench, [], 30, "2026-12-26", "kg", [set(40, 8, { setType: "warmup" }), set(40, 8, { done: false })]).empty).toBe("Not done yet. Your best set and estimated one-rep max show here once you log it.");
    // Under 18: today's sets show, and still no one-rep max or its line.
    const youth = exerciseHistory(bench, history, 16, "2026-12-26", "kg", today);
    expect(youth.today.sets.length).toBe(1);
    expect(youth.oneRepMax).toBeNull();
    expect(JSON.stringify(youth)).not.toMatch(/one-rep|lift once/i);
  });

  it("explains the estimated one-rep max in one plain line, adults only", () => {
    const adult = exerciseHistory(bench, history, 30, "2026-12-26");
    expect(adult.oneRepMax.explain).toBe("An estimate of the most you could lift once, worked out from your best set.");
    for (const age of [13, 16, 17]) expect(exerciseHistory(bench, history, age, "2026-12-26").oneRepMax).toBeNull();
  });

  it("says what shows once it is logged, while never done", () => {
    expect(exerciseHistory(bench, [], 30, "2026-12-26")).toEqual({ heading: "Your history", today: null, empty: "Not done yet. Your best set and estimated one-rep max show here once you log it.", lastSession: null, best: null, note: null, oneRepMax: null, sessions: { count: 0, text: "0 sessions" } });
  });

  it("has no one-rep max, estimated max or heavy single wording under 18, for any exercise", () => {
    const BANNED = /1\s?RM|one-rep|rep max|heavy single|\bmax(imum|es)?\b/i;
    for (const age of [13, 16, 17, Number.NaN]) {
      for (const ex of LAUNCH) {
        const logs = [workout(ex.id, [set(100, 1), set(80, 5), set(0, 30)], "2026-12-01"), workout(ex.id, [set(60, 8)], "2026-12-08")];
        const singles = [workout(ex.id, [set(100, 1), set(90, 2)], "2026-12-01")];
        for (const h of [exerciseHistory(ex, [], age, "2026-12-26"), exerciseHistory(ex, logs, age, "2026-12-26"), exerciseHistory(ex, singles, age, "2026-12-26")]) {
          expect(h.oneRepMax).toBeNull();
          const words = JSON.stringify(h);
          expect([ex.id, age, words]).not.toEqual([ex.id, age, expect.stringMatching(BANNED)]);
        }
      }
    }
    // Every language file string the history can show an under 18.
    const en = languageResources("en-GB");
    const lib = en.screens.library.id;
    const strings = [lib.bestSet, lib.notDoneYetYourBestSet, lib.sessions, ...JSON.stringify(en.exerciseSheet.history).split('","'), ...JSON.stringify(en.exerciseSheet.set).split('","'), ...JSON.stringify(en.train.exerciseLibrary).split('","')];
    for (const s of strings) expect(s).not.toMatch(BANNED);
  });
});

describe("the public form", () => {
  const MEMBER_FIELDS = new Set(["own", "history", "lastSession", "best", "oneRepMax", "sessions", "favourites", "recent", "custom", "at", "userId", "user_id", "age", "note", "weightKg", "reps", "owned", "spoken", "sheetHeadings"]);
  const keys = (v, out = new Set()) => {
    if (Array.isArray(v)) v.forEach((x) => keys(x, out));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) (out.add(k), keys(x, out));
    return out;
  };

  it("is plain JSON with no member field, and no member's own exercise", () => {
    setCustomExercises([customExerciseFromRow(ownRow)]);
    expect(libraryIndex()[0]).toMatchObject({ own: true, slug: null, name: "Prowler drive" });
    expect(exerciseSheet(libraryIndex()[0].id)).toMatchObject({ own: true, slug: null });
    const own = [...EXERCISES];
    const lib = publicLibrary();
    expect(JSON.parse(JSON.stringify(lib))).toEqual(lib);
    expect([...keys(lib)].filter((k) => MEMBER_FIELDS.has(k))).toEqual([]);
    expect(JSON.stringify(lib)).not.toContain("Prowler");
    expect(lib.exercises.length).toBe(190);
    expect(lib.index.map((e) => e.slug)).toEqual(lib.exercises.map((e) => e.slug));
    // The member's own list is left as it was: still loaded after.
    expect(libraryIndex()[0].name).toBe("Prowler drive");
    expect(EXERCISES).toEqual(own);
    // With no member (the website build) the content is the same. Only the order of alternatives may differ: an own
    // exercise in the registry takes a place in Swap's scoring before the filter drops it.
    setCustomExercises([]);
    const plain = publicLibrary();
    const noAlternatives = (l) => ({ ...l, exercises: l.exercises.map(({ alternatives, ...rest }) => rest) });
    expect(noAlternatives(plain)).toEqual(noAlternatives(lib));
  });

  it("filters list only what is used, with their names", () => {
    const { filters } = publicLibrary();
    expect(filters.equipment.map((e) => e.id)).toEqual(["barbell", "dumbbell", "kettlebell", "machine", "cable", "bodyweight", "band", "other"]);
    expect(filters.difficulty.map((d) => d.label)).toEqual(["Beginner", "Intermediate", "Advanced"]);
    expect(filters.regions.find((r) => r.id === "trapezius")?.label).toBe("Traps");
  });
});

describe("public page titles and descriptions", () => {
  const lib = publicLibrary();
  // Exercises filed under bodyweight that need something more: a bar, dip bars, a bench or box, a rope, a wheel,
  // sliders, an anchor for the feet, a chair, or added weight. Most the data shows (added weight is
  // `weighted-bodyweight`; a bar, a box, a rope, a wheel, a bench, a dip or hanging is in the name). The rest are
  // pinned here because the data cannot say.
  const NEEDS_MORE_BY_NAME = /\b(bar|box|rope|wheel|bench|dip|hanging|pull-up|chin-up)\b/i;
  const NEEDS_MORE_PINNED = ["inverted-row", "back-extension", "chair-split-squat", "sliding-leg-curl", "nordic-negative", "nordic-curl"];
  const needsMore = (e) => e.trackingType === "weighted-bodyweight" || NEEDS_MORE_BY_NAME.test(e.name) || NEEDS_MORE_PINNED.includes(e.id);
  const KIT = { barbell: "with a barbell", dumbbell: "with dumbbells", kettlebell: "with a kettlebell", machine: "on a gym machine", cable: "on a cable machine", bodyweight: "using your own body weight", band: "with a resistance band" };
  const BODY_ONLY =/no equipment|without equipment|body ?weight only|only your body|just your body|nothing but/i;

  it("are as the wording review set them, for a few", () => {
    expect(publicExercise("bench-press").seo).toEqual({
      title: "Barbell bench press: muscles worked and tips | 4Core",
      description: "Works your chest, with help from your triceps and front shoulders. An intermediate exercise with a barbell: cues and common mistakes.",
    });
    expect(publicExercise("run-distance").seo.title).toBe("Run for distance: muscles worked and tips | 4Core");
    expect(publicExercise("weighted-pull-up").seo.description).toContain("using your body weight plus added weight");
    expect(publicExercise("push-up").seo.description).toBe("Works your chest, with help from your triceps, front shoulders and abs. A beginner exercise using your own body weight: cues and common mistakes.");
    // Runs: no equipment phrase.
    expect(publicExercise("run-z2").seo.description).toMatch(/^Works your [^.]+\. A beginner exercise: cues and common mistakes\.$/);
    // `other` (a wall ball, a sled): no kit phrase at all, and no double space.
    expect(publicExercise("wall-ball").seo.description).toMatch(/^Works your [^.]+\. An? \w+ exercise: cues and common mistakes\.$/);
  });

  it("for every public exercise: true about equipment, no name-dependent verb, within length, brand in the title", () => {
    expect(lib.exercises.length).toBe(190);
    const pinnedFound = NEEDS_MORE_PINNED.filter((id) => hasPublicPage(id));
    expect(pinnedFound).toEqual(NEEDS_MORE_PINNED);
    let needing = 0;
    for (const page of lib.exercises) {
      const ex = exerciseById(page.id);
      const { title, description } = page.seo;
      expect(page.seo).toEqual(exerciseSeo(ex, page));
      // Equipment: nothing ever says body weight only; added weight is said; nothing is said for `other`.
      expect([page.id, description]).not.toEqual([page.id, expect.stringMatching(BODY_ONLY)]);
      if (needsMore(ex)) needing++;
      if (ex.equipment !== "bodyweight") expect([page.id, /body weight/.test(description)]).toEqual([page.id, false]);
      if (ex.trackingType === "weighted-bodyweight") expect([page.id, description.includes("added weight")]).toEqual([page.id, true]);
      if (ex.equipment === "other") expect([page.id, /exercise (with|on|using)\b|other equipment|  /.test(description)]).toEqual([page.id, false]);
      // Every exercise: the one kit phrase its own data gives, written out here from the English words, and no
      // other. A wrong phrase on any exercise fails, not only on bodyweight ones.
      const run = ex.equipment === "bodyweight" && (ex.trackingType === "cardio" || ex.trackingType === "intervals");
      const expected = ex.equipment === "other" || run ? null : ex.trackingType === "weighted-bodyweight" ? "using your body weight plus added weight" : KIT[ex.equipment];
      const said = Object.values({ ...KIT, added: "using your body weight plus added weight" }).filter((p) => new RegExp(` exercise ${p}(:|\\.)`).test(description));
      expect([page.id, said]).toEqual([page.id, expected ? [expected] : []]);
      if (!expected) expect([page.id, / exercise(: cues and common mistakes|: cues|: common mistakes)?\.$/.test(description)]).toEqual([page.id, true]);
      // No sentence names the exercise, so none depends on it being singular or plural.
      expect([page.id, description.includes(page.name), description.startsWith("Works your ")]).toEqual([page.id, false, true]);
      expect([page.id, /\b(works|is|has|targets|builds)\b/i.test(description.replace(/^Works your /, ""))]).toEqual([page.id, false]);
      // Length, and the brand.
      expect([page.id, title.length <= SEO_TITLE_MAX, description.length <= SEO_DESCRIPTION_MAX]).toEqual([page.id, true, true]);
      expect([page.id, title.endsWith(" | 4Core"), title.startsWith(page.countedIn ? `${page.name} for ` : page.name)]).toEqual([page.id, true, true]);
      // No promise of steps while none are written.
      if (!page.steps.length) expect([page.id, /how to/i.test(title + description)]).toEqual([page.id, false]);
      for (const s of [title, description]) {
        expect(s).not.toMatch(/—|–|"|'|\b(burn|tone|toning|fat|lose|loss|heal|cure|injur\w*|pain|therap\w*|rehab|medical|doctor|best|guarantee\w*|proven|results|safe\w*)\b/i);
      }
    }
    expect(needing).toBeGreaterThanOrEqual(18);
    const titles = lib.exercises.map((e) => e.seo.title);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("shares a description between pages only where two exercises have the same muscles, level and kit (listed in the PR)", () => {
    const byText = new Map();
    for (const page of lib.exercises) byText.set(page.seo.description, [...(byText.get(page.seo.description) ?? []), page.id]);
    const shared = [...byText.values()].filter((ids) => ids.length > 1);
    expect([shared.length, shared.flat().length]).toEqual([13, 27]);
    for (const ids of shared) {
      const facts = ids.map((id) => { const p = lib.exercises.find((e) => e.id === id); return JSON.stringify([p.muscles.primary, p.difficulty.id]); });
      expect(new Set(facts).size).toBe(1);
    }
  });

  it("shortens by rule: a long title loses its tail, a long description its helping muscles, then its level line", () => {
    const c = (name, primary, secondary, difficulty = "beginner") => ({ name, countedIn: null, muscles: { primary, secondary }, difficulty: { id: difficulty }, cues: ["x"], mistakes: ["y"] });
    const bar = { equipment: "barbell", trackingType: "strength" };
    expect(exerciseSeo(bar, c("A".repeat(40), ["Chest"], [])).title).toBe(`${"A".repeat(40)} | 4Core`);
    const many = ["Front shoulders", "Side shoulders", "Rear shoulders", "Upper back", "Lower back"];
    expect(exerciseSeo(bar, c("Thing", ["Chest"], many)).description).toBe("Works your chest. A beginner exercise with a barbell: cues and common mistakes.");
    expect(exerciseSeo(bar, c("Thing", [...many, ...many, "Chest", "Chest"], [])).description.startsWith("Works your ")).toBe(true);
  });
});

describe("slugs", () => {
  const PINNED = JSON.parse(readFileSync(new URL("./exercise-slugs.pinned.json", import.meta.url), "utf8"));

  it("match the pinned file exactly, both ways: none unpinned, none pinned without an exercise", () => {
    expect(EXERCISE_SLUGS).toEqual(PINNED);
    expect(Object.keys(EXERCISE_SLUGS).sort()).toEqual(Object.keys(PINNED).sort());
    for (const id of Object.keys(PINNED)) expect([id, Boolean(exerciseById(id))]).toEqual([id, true]);
    expect(Object.keys(PINNED).length).toBe(215);
  });

  it("every exercise has one, unique and safe in a web address", () => {
    for (const ex of EXERCISES) expect([ex.id, typeof exerciseSlug(ex.id)]).toEqual([ex.id, "string"]);
    const all = Object.values(EXERCISE_SLUGS);
    expect(new Set(all).size).toBe(all.length);
    for (const s of all) expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(exerciseIdForSlug("barbell-bench-press")).toBe("bench-press");
    expect(exerciseIdForSlug("nothing")).toBeNull();
  });

  it("are as the wording review set them: one spelling a machine, no plan numbers, one rule for distance versions", () => {
    expect([
      "bike-calories", "ski-distance", "ski-erg", "run-thresh", "tempo-run", "rowing-erg", "chest-supported-row",
      "farmers-carry-distance", "lunge-distance", "sled-push-distance", "sled-pull-distance", "run-distance", "row-distance",
    ].map((id) => EXERCISE_SLUGS[id])).toEqual([
      "bike-for-calories", "ski-erg-for-distance", "ski-erg-intervals", "threshold-intervals", "tempo-run", "rowing-machine-intervals", "chest-supported-dumbbell-row",
      "farmers-carry-for-distance", "walking-lunge-for-distance", "weighted-sled-push-for-distance", "weighted-sled-pull-for-distance", "run-for-distance", "row-for-distance",
    ]);
    // Every distance or calories version of an exercise (its id says so) says so in its address, as Run for distance
    // does. Exercises only ever counted in distance (Shuttle run, Sandbag lunge) keep their plain name.
    const versions = EXERCISES.filter((e) => hasPublicPage(e.id) && /-(distance|calories)$/.test(e.id));
    expect(versions.length).toBe(9);
    for (const ex of versions) expect([ex.id, EXERCISE_SLUGS[ex.id].endsWith(ex.id.endsWith("-distance") ? "-for-distance" : "-for-calories")]).toEqual([ex.id, true]);
    for (const s of Object.values(EXERCISE_SLUGS)) expect([s, /\d+-?(km|min|x)\b|-x-/.test(s)]).toEqual([s, false]);
  });

  it("of removed exercises are retired, never given to another exercise", () => {
    const live = new Set(Object.values(EXERCISE_SLUGS));
    for (const [slug, id] of Object.entries(RETIRED_SLUGS)) {
      expect([slug, live.has(slug), id in EXERCISE_SLUGS]).toEqual([slug, false, false]);
      expect(exerciseIdForSlug(slug)).toBeNull();
    }
  });
});

describe("the figure slot", () => {
  const variants = ["male", "female"].flatMap((body) => ["light", "dark"].flatMap((scheme) => ["start", "middle", "end"].map((position) => ({ body, scheme, position }))));

  it("answers the placeholder for every exercise on main", () => {
    expect(APPROVED_FIGURES).toEqual({});
    for (const ex of EXERCISES) for (const v of variants) expect(figureSlot(ex.id, v)).toEqual({ kind: "placeholder" });
    expect(publicLibrary().exercises.every((e) => e.figure === null)).toBe(true);
  });

  it("takes PR #74's figure data as it is, and its asset key names", () => {
    // The shape of FIGURE_DATA in PR #74's exercise-figures-data.ts.
    const data = { "bench-press": { clip: "bench-press", positions: ["start", "end"] }, "db-bicep-curl": { clip: "dumbbell-curl", positions: ["start", "middle", "end"] }, "lone": { clip: "x", positions: ["start"] } };
    expect(figureSlot("bench-press", { body: "female", scheme: "dark", position: "start" }, data)).toEqual({ kind: "figure", clip: "bench-press", position: "start", key: "bench-press-female-start-dark" });
    expect(figureSlot("bench-press", { body: "male", scheme: "light", position: "middle" }, data)).toEqual({ kind: "placeholder" });
    expect(figureFrames("db-bicep-curl", { body: "male", scheme: "light" }, data).map((f) => f.key)).toEqual(["dumbbell-curl-male-start-light", "dumbbell-curl-male-middle-light", "dumbbell-curl-male-end-light"]);
    expect(figureFrames("lone", { body: "male", scheme: "light" }, data)).toEqual([]);
    expect(figureAssetKey("calf-raise", "male", "end", "dark")).toBe("calf-raise-male-end-dark");
    expect(publicExercise("bench-press", data).figure).toEqual({ clip: "bench-press", positions: ["start", "end"] });
  });

  it("never throws for an id that is a property of every object", () => {
    for (const id of ["constructor", "toString", "__proto__", "hasOwnProperty", "valueOf"]) {
      expect(figureSlot(id, { body: "male", scheme: "light", position: "start" })).toEqual({ kind: "placeholder" });
      expect(figureEntry(id, { "bench-press": { clip: "b", positions: ["start", "end"] } })).toBeNull();
    }
  });

  it("follows the muscle map's body: the one picked, else the sex for targets, else the man", () => {
    expect(figureBody("female", "male")).toBe("female");
    expect(figureBody(null, "female")).toBe("female");
    expect(figureBody(undefined, undefined)).toBe("male");
    expect(figureBody("other", "male")).toBe("male");
  });
});

describe("library search and filters", () => {
  const index = libraryIndex();

  it("filters by a map region, main muscle first", () => {
    const chest = filterLibrary(index, { region: "chest" });
    const firstHelper = chest.findIndex((e) => !e.primaryRegions.includes("chest"));
    expect(firstHelper).toBeGreaterThan(0);
    expect(chest.slice(firstHelper).every((e) => !e.primaryRegions.includes("chest") && e.secondaryRegions.includes("chest"))).toBe(true);
    expect(filterLibrary(index, { region: "chest", equipment: "dumbbell", difficulty: "beginner" }).every((e) => e.equipment.id === "dumbbell" && e.difficulty.id === "beginner")).toBe(true);
    expect(filterLibrary(index, { movement: "hinge" }).every((e) => e.movement.id === "hinge")).toBe(true);
  });

  it("ranks names that start with the search first, keeps library order in ties, and ignores accents and apostrophes", () => {
    const row = filterLibrary(index, { query: "row" }).map((e) => e.name);
    expect(row.slice(0, 4).every((n) => searchText(n).startsWith("row"))).toBe(true);
    // “Farmer’s carry” starts with it; “Dumbbell farmer’s carry” has a word that does.
    expect(filterLibrary(index, { query: "farmers" }).map((e) => e.id)).toEqual(["farmers-carry-distance", "farmers-carry"]);
    expect(filterLibrary(index, { query: "Traps" }).some((e) => e.id === "bb-shrug")).toBe(true);
    expect(filterLibrary(index, {}).map((e) => e.id)).toEqual(index.map((e) => e.id));
    expect(filterLibrary(index, { query: "zzzz" })).toEqual([]);
    expect(filterLibrary(index, { query: "BÉNCH" })).toEqual(filterLibrary(index, { query: "bench" }));
  });

  it("treats a hyphen, a space and no space alike", () => {
    const ids = (q) => filterLibrary(index, { query: q }).map((e) => e.id);
    expect(ids("pull up").length).toBeGreaterThan(0);
    expect(ids("pull up")).toEqual(ids("pull-up"));
    expect(ids("pullup")).toEqual(ids("pull-up"));
    expect(ids("PULL-UP")).toEqual(ids("pull-up"));
    expect(ids("t bar")).toEqual(ids("t-bar"));
    expect(ids("tbar")).toContain("t-bar-row");
    expect(ids("chin up")).toContain("chin-up");
  });

  it("lists the member's own exercises first", () => {
    setCustomExercises([customExerciseFromRow(ownRow)]);
    const mine = libraryIndex();
    expect(mine[0].own).toBe(true);
    expect(filterLibrary(mine, { query: "prowler" }).map((e) => e.name)).toEqual(["Prowler drive"]);
    expect(libraryIndex({ own: false }).some((e) => e.own)).toBe(false);
  });

  it("has its words in the one source: filter names, chips, the count and nothing found", () => {
    expect(["muscle", "equipment", "movement", "difficulty"].map(filterName)).toEqual(["Muscle", "Equipment", "Movement", "Difficulty"]);
    expect(filterChipSpoken("equipment", "Barbell", true)).toEqual({ label: "Equipment: Barbell", selected: true });
    expect(filterChipSpoken("equipment", "Barbell", false)).toEqual({ label: "Equipment: Barbell", selected: false });
    expect(libraryResultWords(1)).toEqual({ count: "1 exercise", nothing: null });
    expect(libraryResultWords(0)).toEqual({ count: null, nothing: "Nothing matches. Try another word or filter." });
  });
});

describe("recent and favourites", () => {
  const index = libraryIndex();

  it("keeps more recent than it shows, newest first, once each", () => {
    let shelf = EMPTY_SHELF;
    for (let i = 0; i < 40; i++) shelf = noteRecent(shelf, index[i].id, i);
    shelf = noteRecent(shelf, index[35].id, 99);
    expect(shelf.recent.length).toBe(RECENT_KEPT);
    expect(shelf.recent[0]).toEqual({ id: index[35].id, at: 99 });
    expect(new Set(shelf.recent.map((x) => x.id)).size).toBe(RECENT_KEPT);
    expect(libraryTop(shelf, index).recent.length).toBe(RECENT_LIMIT);
  });

  it("caps recent at eight after favourites, deleted and not-for-launch exercises are taken out", () => {
    let shelf = EMPTY_SHELF;
    const ids = index.slice(0, 12).map((e) => e.id);
    ids.forEach((id, i) => (shelf = noteRecent(shelf, id, 100 + i)));
    shelf = noteRecent(noteRecent(shelf, "table-row", 200), "gone", 201);
    for (const id of ids.slice(-5)) shelf = toggleFavourite(shelf, id, 300);
    const top = libraryTop(shelf, index);
    expect(top.favourites.length).toBe(5);
    expect(top.recent.map((e) => e.id)).toEqual(ids.slice(0, 7).reverse());
    expect(top.headings).toEqual({ favourites: "Favourites", recent: "Recent" });
    // With more behind them, eight still show.
    for (let i = 12; i < 25; i++) shelf = noteRecent(shelf, index[i].id, i);
    expect(libraryTop(shelf, index).recent.length).toBe(RECENT_LIMIT);
  });

  it("stars and unstars, newest star first, and favourites leave recent", () => {
    let shelf = toggleFavourite(EMPTY_SHELF, "bench-press", 1);
    shelf = toggleFavourite(shelf, "back-squat", 2);
    shelf = noteRecent(noteRecent(shelf, "bench-press", 3), "rdl", 4);
    expect(libraryTop(shelf, index)).toMatchObject({ favourites: [{ id: "back-squat" }, { id: "bench-press" }], recent: [{ id: "rdl" }] });
    expect(toggleFavourite(shelf, "back-squat", 5).favourites.map((x) => x.id)).toEqual(["bench-press"]);
  });

  it("keeps the newest of any duplicates, drops unknown and not-for-launch exercises, and reads anything stored", () => {
    expect(readShelf({ recent: [{ id: "rdl", at: 1 }, { id: "rdl", at: 5 }] }).recent).toEqual([{ id: "rdl", at: 5 }]);
    const shelf = readShelf({ recent: [{ id: "table-row", at: 3 }, { id: "gone", at: 2 }, { id: "rdl", at: 1 }, { id: "rdl", at: 0 }, "x", { id: 5 }], favourites: "nope" });
    expect(shelf).toEqual({ v: 1, recent: [{ id: "table-row", at: 3 }, { id: "gone", at: 2 }, { id: "rdl", at: 1 }], favourites: [] });
    expect(libraryTop(shelf, index).recent.map((e) => e.id)).toEqual(["rdl"]);
    expect(readShelf(null)).toEqual(EMPTY_SHELF);
    expect(readShelf("garbage")).toEqual(EMPTY_SHELF);
  });
});
