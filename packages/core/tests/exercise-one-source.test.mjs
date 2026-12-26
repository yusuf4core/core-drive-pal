// One source for every exercise: the app's sheet, the library index and the public website library read the same
// names, steps, cues, mistakes, muscles and safety notes, the same as today's exercise page, the logger's "How to do
// it" and the library list. Not-for-launch exercises appear in none of them. Under 18s' history has no max wording.
// The public form holds nothing about any member, and every public page's slug is pinned.
import { afterEach, describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { customExerciseFromRow } from "../src/custom-exercises.ts";
import { EXERCISES, exerciseById, setCustomExercises } from "../src/exercises.ts";
import { exercisePageFor, historyKind, howTo, liveExerciseMenu, musclesWorked } from "../src/exercise-library.ts";
import { EMPTY_SHELF, filterLibrary, libraryIndex, libraryTop, noteRecent, readShelf, RECENT_LIMIT, searchText, toggleFavourite } from "../src/exercise-index.ts";
import { exerciseSeo, hasPublicPage, publicExercise, publicLibrary } from "../src/exercise-public.ts";
import {
  alternativesFor, APPROVED_FIGURES, exerciseHistory, exerciseSheet, figureAssetKey, figureBody, figureFrames, figureSlot, isForLaunch, NOT_FOR_LAUNCH,
} from "../src/exercise-sheet.ts";
import { EXERCISE_SLUGS, exerciseIdForSlug, exerciseSlug } from "../src/exercise-slugs.ts";
import { languageResources } from "../src/i18n.ts";
import { swapAlternatives } from "../src/workout-session.ts";

afterEach(() => setCustomExercises([]));

const LAUNCH = EXERCISES.filter((e) => isForLaunch(e.id));
const NOT_LAUNCH_IDS = ["door-frame-row", "table-row", "towel-door-row", "sissy-squat", "curtsy-lunge"];
const set = (weightKg, reps, extra = {}) => ({ weightKg, reps, rpe: 8, done: true, setType: "working", ...extra });
const workout = (exerciseId, sets, date, finishedAt) => ({ id: `${exerciseId}-${date}`, date, week: 1, programmeId: "p", dayId: "d", title: "Day", durationMin: 30, volumeKg: 0, prs: [], exercises: [{ exerciseId, name: exerciseId, isLower: false, sets }], ...(finishedAt ? { finishedAt } : {}) });
const ownRow = { id: "11111111-1111-1111-1111-111111111111", name: "Prowler drive", primary_muscles: ["quads", "glutes"], secondary_muscles: ["calves"], equipment: "machine", kind: "weight_reps" };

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
      const same = (x) => ({ name: x.name, steps: x.steps, cues: x.cues, mistakes: x.mistakes, muscles: x.muscles, safety: x.safety, equipment: x.equipment, difficulty: x.difficulty, movement: x.movement, slug: x.slug });
      expect(same(page)).toEqual(same(sheet));
      expect(entry.name).toBe(sheet.name);
      expect(entry.slug).toBe(sheet.slug);
      expect(entry.primaryRegions).toEqual(sheet.muscles.primary.map((m) => m.region));
      expect(entry.secondaryRegions).toEqual(sheet.muscles.secondary.map((m) => m.region));
      expect(entry.muscles).toEqual(sheet.muscles.listed.primary);
      expect([entry.equipment, entry.difficulty, entry.movement]).toEqual([sheet.equipment, sheet.difficulty, sheet.movement]);
      const listed = pubIndex.get(sheet.slug);
      expect([listed.name, listed.muscles, listed.primaryRegions]).toEqual([sheet.name, sheet.muscles.listed.primary, entry.primaryRegions]);
    }
  });

  it("matches what today's exercise page, the logger's How to do it and the library list read", () => {
    for (const ex of LAUNCH) {
      const sheet = exerciseSheet(ex.id);
      // library/[id].tsx: the title, musclesWorked and howTo.
      const how = howTo(ex);
      expect(sheet.name).toBe(exerciseById(ex.id).name);
      expect(sheet.muscles.listed).toEqual(musclesWorked(ex));
      expect([sheet.cues, sheet.mistakes, sheet.generalCues, sheet.safety]).toEqual([how.cues, how.mistakes, how.general, how.safety ?? null]);
      // The logger's "..." menu: How to do it opens this exercise's page, with this safety note.
      const page = exercisePageFor(ex.id, ex.name);
      expect([page.id, page.safety]).toEqual([sheet.id, sheet.safety]);
      expect(liveExerciseMenu(ex.id, ex.name, false)[0]).toMatchObject({ action: "how-to", pageId: sheet.id });
      // LibraryList's row: the primary muscles line.
      expect(index.get(ex.id).muscles.join(", ")).toBe(musclesWorked(ex).primary.join(", "));
    }
  });

  it("muscles carry the Progress map's region ids and names, so the map can highlight and filter by them", () => {
    const bench = exerciseSheet("bench-press");
    expect(bench.muscles.primary).toEqual([{ region: "chest", name: "Chest" }]);
    expect(bench.muscles.secondary.map((m) => m.region).sort()).toEqual(["front-deltoids", "triceps"]);
    expect(exerciseSheet("bb-shrug").muscles.primary.map((m) => m.region)).toContain("trapezius");
    for (const ex of LAUNCH) expect([ex.id, exerciseSheet(ex.id).muscles.primary.length > 0]).toEqual([ex.id, true]);
  });

  it("has no numbered steps yet: the cues are the how-to until steps are written", () => {
    const withSteps = LAUNCH.filter((ex) => exerciseSheet(ex.id).steps.length > 0);
    expect(withSteps.map((e) => e.id)).toEqual([]);
    for (const ex of LAUNCH) expect([ex.id, exerciseSheet(ex.id).cues.length > 0]).toEqual([ex.id, true]);
  });

  it("an old or merged id opens today's exercise", () => {
    expect(exerciseSheet("cable-lat-pulldown")?.id).toBe("lat-pulldown");
    expect(exerciseSheet("no-such-exercise")).toBeNull();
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
      const swap = swapAlternatives(id, ["dumbbell", "bodyweight"], 64).filter((e) => isForLaunch(e.id)).slice(0, 8).map((e) => e.id);
      expect(exerciseSheet(id, { owned: ["dumbbell", "bodyweight"] }).alternatives.map((a) => a.id)).toEqual(swap);
    }
    // In a workout with the same equipment as Swap, the first ones are what Swap shows.
    expect(alternativesFor("bench-press", ["barbell"]).map((a) => a.id)).toEqual(swapAlternatives("bench-press", ["barbell"]).filter((e) => isForLaunch(e.id)).map((e) => e.id));
  });
});

describe("history", () => {
  const bench = exerciseById("bench-press");
  const history = [
    workout("bench-press", [set(40, 10, { setType: "warmup" }), set(100, 1), set(80, 5)], "2026-12-01"),
    workout("bench-press", [set(60, 8), set(62.5, 6), set(70, 3, { done: false })], "2026-12-08"),
  ];

  it("gives last session's sets as the logger writes them, and the best set", () => {
    const h = exerciseHistory(bench, history, 30, "2026-12-26");
    expect(h.lastSession).toEqual({ label: "Last session", date: "2026-12-08", when: "Last done 8 Dec", sets: ["8 reps · 60 kg", "6 reps · 62.5 kg"] });
    expect(h.best).toEqual({ label: "Best set", value: "100 kg × 1" });
    expect(h.oneRepMax).toEqual({ label: "Estimated one-rep max", kg: 100 });
    expect([h.sessions, h.empty]).toEqual([2, null]);
  });

  it("takes the later of two workouts on one day", () => {
    const day = [workout("bench-press", [set(50, 5)], "2026-12-10", 2000), workout("bench-press", [set(55, 5)], "2026-12-10", 1000)];
    expect(exerciseHistory(bench, day, 30, "2026-12-10").lastSession.sets).toEqual(["5 reps · 50 kg"]);
  });

  it("under 18, picks the best set only from sets of 3 reps or more, and lists last session's sets as logged", () => {
    const young = exerciseHistory(bench, history, 16, "2026-12-26");
    // The heaviest set of 3 or more reps: 80 kg × 5, not the 100 kg single.
    expect(young.best).toEqual({ label: "Best set", value: "80 kg × 5" });
    expect(young.oneRepMax).toBeNull();
    // Equal weights: the one with more reps.
    const tie = [workout("bench-press", [set(60, 3), set(60, 6), set(60, 4)], "2026-12-01")];
    expect(exerciseHistory(bench, tie, 16, "2026-12-26").best.value).toBe("60 kg × 6");
    // Only singles and doubles: no best set line, no empty line hinting at a max, and the sets still listed.
    const heavy = [workout("bench-press", [set(90, 1), set(85, 2)], "2026-12-20")];
    const h = exerciseHistory(bench, heavy, 15, "2026-12-26");
    expect(h).toEqual({ empty: null, lastSession: { label: "Last session", date: "2026-12-20", when: "Last done 20 Dec", sets: ["1 rep · 90 kg", "2 reps · 85 kg"] }, best: null, oneRepMax: null, sessions: 1 });
    // Adults are unchanged: their best is exerciseStats' (highest estimated 1RM), a single or double included.
    expect(exerciseHistory(bench, heavy, 30, "2026-12-26").best.value).toBe("85 kg × 2");
    expect(exerciseHistory(bench, history, 30, "2026-12-26").best.value).toBe("100 kg × 1");
  });

  it("never gives an under 18 a set of 1 or 2 reps as best, for any loaded lift", () => {
    for (const ex of LAUNCH.filter((e) => historyKind(e) === "lift")) {
      const logs = [workout(ex.id, [set(120, 1), set(110, 2), set(50, 3), set(40, 10)], "2026-12-01"), workout(ex.id, [set(130, 1)], "2026-12-08")];
      const value = exerciseHistory(ex, logs, 16, "2026-12-26").best?.value ?? "";
      expect([ex.id, / × [12]$/.test(value) || /\b1[123]0 kg/.test(value)]).toEqual([ex.id, false]);
    }
  });

  it("says what shows once it is logged, while never done", () => {
    expect(exerciseHistory(bench, [], 30, "2026-12-26")).toEqual({ empty: "Not done yet. Your best set and estimated one-rep max show here once you log it.", lastSession: null, best: null, oneRepMax: null, sessions: 0 });
  });

  it("has no one-rep max, estimated max or heavy single wording under 18, for any exercise", () => {
    const BANNED = /1\s?RM|one-rep|rep max|heavy single|\bmax(imum|es)?\b/i;
    for (const age of [13, 16, 17, Number.NaN]) {
      for (const ex of LAUNCH) {
        const logs = [workout(ex.id, [set(100, 1), set(80, 5), set(0, 30)], "2026-12-01"), workout(ex.id, [set(60, 8)], "2026-12-08")];
        for (const h of [exerciseHistory(ex, [], age, "2026-12-26"), exerciseHistory(ex, logs, age, "2026-12-26")]) {
          expect(h.oneRepMax).toBeNull();
          const words = JSON.stringify(h);
          expect([ex.id, age, words]).not.toEqual([ex.id, age, expect.stringMatching(BANNED)]);
        }
      }
    }
    // Every language file string the history can show an under 18.
    const en = languageResources("en-GB");
    const lib = en.screens.library.id;
    const strings = [lib.bestSet, lib.notDoneYetYourBestSet, lib.sessions, ...Object.values(en.exerciseSheet.history), ...JSON.stringify(en.train.exerciseLibrary).split('","')];
    for (const s of strings) expect(s).not.toMatch(BANNED);
  });
});

describe("the public form", () => {
  const MEMBER_FIELDS = new Set(["own", "history", "lastSession", "best", "oneRepMax", "sessions", "favourites", "recent", "custom", "at", "userId", "user_id", "age", "note", "weightKg", "reps", "owned"]);
  const keys = (v, out = new Set()) => {
    if (Array.isArray(v)) v.forEach((x) => keys(x, out));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) (out.add(k), keys(x, out));
    return out;
  };

  it("is plain JSON with no member field, and no member's own exercise", () => {
    setCustomExercises([customExerciseFromRow(ownRow)]);
    expect(libraryIndex()[0]).toMatchObject({ own: true, slug: null, name: "Prowler drive" });
    expect(exerciseSheet(libraryIndex()[0].id)).toMatchObject({ own: true, slug: null });
    const lib = publicLibrary();
    expect(JSON.parse(JSON.stringify(lib))).toEqual(lib);
    expect([...keys(lib)].filter((k) => MEMBER_FIELDS.has(k))).toEqual([]);
    expect(JSON.stringify(lib)).not.toContain("Prowler");
    expect(lib.exercises.length).toBe(190);
    expect(lib.index.map((e) => e.slug)).toEqual(lib.exercises.map((e) => e.slug));
    setCustomExercises([]);
    expect(publicLibrary()).toEqual(lib);
  });

  it("filters list only what is used, with their names", () => {
    const { filters } = publicLibrary();
    expect(filters.equipment.map((e) => e.id)).toEqual(["barbell", "dumbbell", "kettlebell", "machine", "cable", "bodyweight", "band", "other"]);
    expect(filters.difficulty.map((d) => d.label)).toEqual(["Beginner", "Intermediate", "Advanced"]);
    expect(filters.regions.find((r) => r.id === "trapezius")?.label).toBe("Traps");
  });

  it("titles and descriptions come from the exercise's own data, in plain words with no claims", () => {
    const lib = publicLibrary();
    expect(publicExercise("bench-press").seo).toEqual({
      title: "Barbell bench press: how to do it and muscles worked",
      description: "Barbell bench press works your chest, with help from your triceps and front shoulders. An intermediate exercise with a barbell: how to do it, cues and common mistakes.",
    });
    expect(publicExercise("run-distance").seo.title).toBe("Run for distance: how to do it and muscles worked");
    const titles = lib.exercises.map((e) => e.seo.title);
    expect(new Set(titles).size).toBe(titles.length);
    for (const e of lib.exercises) {
      expect(e.seo).toEqual(exerciseSeo(e));
      for (const s of [e.seo.title, e.seo.description]) {
        expect(s).not.toMatch(/—|–|"|'|\b(burn|tone|toning|fat|lose|loss|heal|cure|injur\w*|pain|therap\w*|rehab|medical|doctor|best|guarantee\w*|proven|results|safe\w*)\b|4Core/i);
      }
      expect(e.seo.description.length).toBeLessThanOrEqual(220);
    }
  });
});

describe("slugs", () => {
  const PINNED = JSON.parse(readFileSync(new URL("./exercise-slugs.pinned.json", import.meta.url), "utf8"));

  it("never change: every pinned slug is still the same", () => {
    for (const [id, slug] of Object.entries(PINNED)) expect([id, EXERCISE_SLUGS[id]]).toEqual([id, slug]);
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
  });

  it("lists the member's own exercises first", () => {
    setCustomExercises([customExerciseFromRow(ownRow)]);
    const mine = libraryIndex();
    expect(mine[0].own).toBe(true);
    expect(filterLibrary(mine, { query: "prowler" }).map((e) => e.name)).toEqual(["Prowler drive"]);
    expect(libraryIndex({ own: false }).some((e) => e.own)).toBe(false);
  });
});

describe("recent and favourites", () => {
  const index = libraryIndex();

  it("keeps recent newest first, once each, at most eight", () => {
    let shelf = EMPTY_SHELF;
    for (let i = 0; i < 12; i++) shelf = noteRecent(shelf, index[i].id, i);
    shelf = noteRecent(shelf, index[5].id, 99);
    expect(shelf.recent.length).toBe(RECENT_LIMIT);
    expect(shelf.recent[0]).toEqual({ id: index[5].id, at: 99 });
    expect(new Set(shelf.recent.map((x) => x.id)).size).toBe(RECENT_LIMIT);
  });

  it("stars and unstars, newest star first, and favourites leave recent", () => {
    let shelf = toggleFavourite(EMPTY_SHELF, "bench-press", 1);
    shelf = toggleFavourite(shelf, "back-squat", 2);
    shelf = noteRecent(noteRecent(shelf, "bench-press", 3), "rdl", 4);
    expect(libraryTop(shelf, index)).toMatchObject({ favourites: [{ id: "back-squat" }, { id: "bench-press" }], recent: [{ id: "rdl" }] });
    expect(toggleFavourite(shelf, "back-squat", 5).favourites.map((x) => x.id)).toEqual(["bench-press"]);
  });

  it("drops unknown and not-for-launch exercises, and reads anything stored without failing", () => {
    const shelf = readShelf({ recent: [{ id: "table-row", at: 3 }, { id: "gone", at: 2 }, { id: "rdl", at: 1 }, { id: "rdl", at: 0 }, "x", { id: 5 }], favourites: "nope" });
    expect(shelf).toEqual({ v: 1, recent: [{ id: "table-row", at: 3 }, { id: "gone", at: 2 }, { id: "rdl", at: 1 }], favourites: [] });
    expect(libraryTop(shelf, index).recent.map((e) => e.id)).toEqual(["rdl"]);
    expect(readShelf(null)).toEqual(EMPTY_SHELF);
    expect(readShelf("garbage")).toEqual(EMPTY_SHELF);
  });
});
