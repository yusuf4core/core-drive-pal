// Words that fit. A general cue or mistake is withheld from an exercise it cannot apply to (exercise-fit.ts), with no
// words changed; the library's search understands everyday words (exercise-search-words.ts); and the muscle filter
// names each muscle in the list rows' own words. The full table of general lines, shown or withheld and why, is pinned
// in exercise-general-lines.md for the wording reviewer: after a deliberate change, run with UPDATE_FIT_TABLE=1.
import { afterEach, describe, expect, it } from "bun:test";
import { readFileSync, writeFileSync } from "node:fs";
import { cuesFor, customExerciseFromRow } from "../src/custom-exercises.ts";
import { DEFAULT_CUES, DEFAULT_MISTAKES, EXERCISES, exerciseById, hasOwnCues, setCustomExercises } from "../src/exercises.ts";
import { howTo } from "../src/exercise-library.ts";
import { FIT_FACTS, fitFacts, fitLines, GENERAL_LINE_NEEDS } from "../src/exercise-fit.ts";
import { filterLibrary, libraryIndex, muscleFilterLabel } from "../src/exercise-index.ts";
import { publicExercise, publicLibrary } from "../src/exercise-public.ts";
import { exerciseSheet, isForLaunch } from "../src/exercise-sheet.ts";
import { queryForms, SEARCH_WORDS, searchMeaning, wordForms } from "../src/exercise-search-words.ts";
import { languageResources } from "../src/i18n.ts";

afterEach(() => setCustomExercises([]));

const LAUNCH = EXERCISES.filter((e) => isForLaunch(e.id));
const DEFAULTS = languageResources("en-GB").cues.defaults;
const OWN = languageResources("en-GB").cues.exercises;
const ARCH = "Arching the lower back off the floor.";
const BOUNCE = "Bouncing the weight at the bottom.";
const LOCKOUT = "Drive smoothly to lockout without shrugging.";
const shown = (id) => {
  const how = cuesFor(exerciseById(id));
  return [...how.cues, ...how.mistakes];
};

describe("general cues and mistakes that do not fit are withheld", () => {
  it("no floor line on a standing or hanging core move, and it stays on one done lying on your back", () => {
    for (const id of ["pallof-press", "band-pallof-press", "cable-woodchop", "hanging-knee-raise", "hanging-leg-raise", "toes-to-bar", "med-ball-slam", "med-ball-rotation", "cable-crunch", "ab-wheel-rollout", "front-plank", "side-plank", "russian-twist"]) {
      expect([id, shown(id).includes(ARCH)]).toEqual([id, false]);
    }
    for (const id of ["dead-bug", "hollow-body-hold", "bicycle-crunch"]) expect([id, shown(id).includes(ARCH)]).toEqual([id, true]);
  });

  it("no weight or lockout line on push-ups, holds and raises, and both stay on a loaded press", () => {
    for (const id of ["push-up", "incline-push-up", "decline-push-up", "diamond-push-up", "plyo-push-up", "pike-push-up", "handstand-hold", "wall-walk", "band-lateral-raise", "lateral-raise", "cable-lateral-raise", "front-raise-db", "chest-dip", "bench-dip"]) {
      expect([id, shown(id).includes(BOUNCE), shown(id).includes(LOCKOUT)]).toEqual([id, false, false]);
    }
    for (const id of ["db-bench-press", "incline-bb-press", "machine-chest-press"]) expect([id, shown(id).includes(BOUNCE), shown(id).includes(LOCKOUT)]).toEqual([id, true, true]);
  });

  it("a Nordic hamstring curl gets no standing hip-hinge lines; a Romanian deadlift keeps them", () => {
    const hinge = [...DEFAULTS.hinge.cues, ...DEFAULTS.hinge.mistakes];
    expect(shown("nordic-curl").filter((l) => hinge.includes(l))).toEqual([]);
    expect(shown("db-rdl")).toEqual(hinge);
  });

  it("a sled push gets no carry lines; a farmer’s carry keeps them", () => {
    const carry = [...DEFAULTS.carry.cues, ...DEFAULTS.carry.mistakes];
    expect(shown("sled-push").filter((l) => carry.includes(l))).toEqual([]);
    expect(shown("farmers-carry")).toEqual(carry);
  });

  it("stretches keep their own lines: none of them borrows a general one, so nothing there is withheld", () => {
    for (const ex of LAUNCH.filter((e) => e.movementPattern === "mobility")) {
      expect([ex.id, OWN[ex.id]?.cues?.length > 0, OWN[ex.id]?.mistakes?.length > 0]).toEqual([ex.id, true, true]);
      expect([ex.id, cuesFor(ex).cues]).toEqual([ex.id, OWN[ex.id].cues]);
    }
  });

  it("an exercise’s own lines are never withheld: all 59 with their own cues keep every own cue and mistake", () => {
    const own = LAUNCH.filter((e) => hasOwnCues(e.id));
    expect(own.length).toBe(59);
    for (const ex of own) {
      const how = cuesFor(ex);
      expect([ex.id, how.cues]).toEqual([ex.id, OWN[ex.id].cues]);
      if (OWN[ex.id].mistakes) expect([ex.id, how.mistakes]).toEqual([ex.id, OWN[ex.id].mistakes]);
      expect(how.general).toBe(false);
    }
  });

  it("a member’s own exercise keeps its own cues", () => {
    const ex = customExerciseFromRow({ id: "c1", name: "My plank", primary_muscles: ["abs"], secondary_muscles: [], equipment: "bodyweight", kind: "strength", cues: ["Squeeze everything."] });
    expect(cuesFor(ex)).toEqual({ cues: ["Squeeze everything."], mistakes: [], general: false, own: true });
  });

  describe("sweeps over every exercise", () => {
    const all = EXERCISES.map((ex) => ({ ex, facts: fitFacts(ex), lines: shown(ex.id), own: OWN[ex.id] ?? {} }));
    const generalShown = ({ lines, own, ex }) => lines.filter((l) => {
      const generals = [...(own.cues ? [] : DEFAULT_CUES[ex.movementPattern]), ...(own.mistakes ? [] : DEFAULT_MISTAKES[ex.movementPattern])];
      return generals.includes(l);
    });

    it("no general line about a weight or load shows on an exercise with no weight", () => {
      for (const x of all) {
        if (x.facts.has("weight")) continue;
        expect([x.ex.id, generalShown(x).filter((l) => /\b(weight|load)\b/i.test(l))]).toEqual([x.ex.id, []]);
      }
    });

    it("no general line about lying on the floor shows on a standing or hanging exercise", () => {
      for (const x of all) {
        if (!x.facts.has("standing") && !x.facts.has("hanging")) continue;
        expect([x.ex.id, generalShown(x).filter((l) => /back off the floor/i.test(l))]).toEqual([x.ex.id, []]);
      }
    });

    it("no general line about lockout, lowering or bouncing shows on a hold", () => {
      for (const x of all) {
        if (!x.facts.has("hold") && x.ex.trackingType !== "time") continue;
        expect([x.ex.id, generalShown(x).filter((l) => /lockout|lower under|lower slowly|bouncing the weight/i.test(l))]).toEqual([x.ex.id, []]);
      }
    });

    it("the general cues note shows only when general cues do", () => {
      for (const ex of LAUNCH) {
        const how = howTo(ex);
        if (how.general) expect(how.cues.length).toBeGreaterThan(0);
        expect(exerciseSheet(ex.id).headings.generalCuesNote !== null).toBe(how.general);
      }
    });
  });

  it("every general line has a written condition, and every condition is for a real line", () => {
    const keys = Object.entries(DEFAULTS).flatMap(([p, d]) => [...d.cues.map((_, i) => `${p}.cues.${i}`), ...d.mistakes.map((_, i) => `${p}.mistakes.${i}`)]);
    expect(Object.keys(GENERAL_LINE_NEEDS).sort()).toEqual(keys.sort());
  });

  it("every exercise named in the fact lists exists", () => {
    for (const [fact, ids] of Object.entries(FIT_FACTS)) for (const id of ids) expect([fact, id, Boolean(exerciseById(id))]).toEqual([fact, id, true]);
  });

  it("the app’s old page, the sheet and the website give the same lines", () => {
    for (const ex of LAUNCH) {
      const how = howTo(ex);
      const sheet = exerciseSheet(ex.id);
      expect([ex.id, sheet.cues, sheet.mistakes]).toEqual([ex.id, how.cues, how.mistakes]);
      const page = publicExercise(ex.id);
      if (page) expect([ex.id, page.cues, page.mistakes]).toEqual([ex.id, how.cues, how.mistakes]);
    }
  });

  it("the reviewer’s table is pinned", () => {
    const NAMES = {
      weight: "moves a weight", reps: "done for reps", minutes: "a steady effort for minutes", explosive: "explosive", hold: "a hold",
      chestPress: "a chest press or push-up", chestFly: "a chest fly", lockout: "arms lock out", row: "a row or pull-up", shrug: "a shrug",
      squatOnFeet: "a squat on your feet", standingHinge: "a standing hip hinge", splitStance: "a split stance", inPlace: "steps back to the start",
      slowCore: "a slow, braced core move", onBack: "lying on your back on the floor", carryInHands: "weights carried at your sides",
      walkingCarry: "walking with a weight", hanging: "hanging from a bar", standing: "standing", noLowering: "no lowering phase", supported: "supported on a pad",
    };
    const why = (needs, facts, ok) => {
      if (!needs) return "no condition written";
      if (ok) return [...(needs.all ?? []), ...(needs.any ?? []).filter((f) => facts.has(f))].map((f) => NAMES[f]).join(", ") || "fits any";
      const reasons = (needs.all ?? []).filter((f) => !facts.has(f)).map((f) => `not ${NAMES[f]}`);
      if (needs.any && !needs.any.some((f) => facts.has(f))) reasons.push(`not ${needs.any.map((f) => NAMES[f]).join(" or ")}`);
      return [...reasons, ...(needs.not ?? []).filter((f) => facts.has(f)).map((f) => NAMES[f])].join("; ");
    };
    const rows = [];
    let on = 0, off = 0;
    const none = [];
    for (const ex of LAUNCH) {
      const facts = fitFacts(ex);
      for (const field of ["cues", "mistakes"]) {
        const lines = field === "cues" ? ex.cues : ex.mistakes;
        for (const l of fitLines(ex, field, lines.length ? lines : field === "cues" ? DEFAULT_CUES[ex.movementPattern] : DEFAULT_MISTAKES[ex.movementPattern])) {
          if (!l.general) continue;
          l.shown ? on++ : off++;
          rows.push(`| ${ex.name} | ${ex.movementPattern} | ${field === "cues" ? "cue" : "mistake"} | ${l.text} | ${l.shown ? "shown" : "withheld"} | ${why(l.needs, facts, l.shown)} |`);
        }
      }
      const how = cuesFor(ex);
      if (!how.cues.length) none.push(`- ${ex.name} (${how.mistakes.length ? "keeps its mistakes" : "and no mistakes"})`);
    }
    const md = [
      "# General cues and mistakes: shown or withheld",
      "",
      "Made by `tests/exercise-words-fit.test.mjs` from `src/exercise-fit.ts`. One row per launch exercise and general line it",
      "would borrow. “Why” names the facts the line needs (shown) or the ones it lacks (withheld). To correct a row, change",
      "`GENERAL_LINE_NEEDS` or `FIT_FACTS`, then run the test with `UPDATE_FIT_TABLE=1`.",
      "",
      `Shown: ${on}. Withheld: ${off}. Exercises left with no cues: ${none.length}.`,
      "",
      "## Exercises left with no cues",
      "",
      ...none,
      "",
      "## Every general line",
      "",
      "| Exercise | Movement | Kind | Line | Shown | Why |",
      "|---|---|---|---|---|---|",
      ...rows,
      "",
    ].join("\n");
    const file = new URL("./exercise-general-lines.md", import.meta.url);
    if (process.env.UPDATE_FIT_TABLE === "1") writeFileSync(file, md);
    expect(md).toBe(readFileSync(file, "utf8"));
  });
});

describe("search understands everyday words", () => {
  const index = libraryIndex({ own: false });
  const names = (q) => filterLibrary(index, { query: q }).map((e) => e.name);
  const found = (q) => filterLibrary(index, { query: q });
  const works = (e, regions) => [...e.primaryRegions, ...e.secondaryRegions].some((r) => regions.includes(r));

  it("plurals and simple endings", () => {
    expect(names("squats")).toEqual(names("squat"));
    expect(names("lunges")).toEqual(names("lunge"));
    expect(names("curls")).toEqual(names("curl"));
    expect(names("running").length).toBeGreaterThan(0);
    expect(names("running")).toContain("Tempo run (20 min)");
    expect(names("running")).not.toContain("Kneeling cable crunch");
    expect(wordForms("running")).toContain("run");
    expect(wordForms("presses")).toContain("press");
    expect(wordForms("press")).toEqual(["press"]);
  });

  it("everyday body words find the library’s muscles", () => {
    const cases = {
      legs: ["quadriceps", "hamstring", "gluteal", "calves"], stomach: ["abs", "obliques"], abs: ["abs", "obliques"], tummy: ["abs", "obliques"],
      bum: ["gluteal"], bottom: ["gluteal"], arms: ["biceps", "triceps"], back: ["upper-back", "lower-back"],
    };
    for (const [word, regions] of Object.entries(cases)) {
      const r = found(word);
      expect([word, r.length > 0]).toEqual([word, true]);
      // Every exercise that works one of them as its main muscle is found.
      for (const e of index.filter((e) => e.primaryRegions.some((m) => regions.includes(m)))) expect([word, r.includes(e)]).toEqual([word, true]);
    }
    expect(names("legs")).toContain("Bodyweight squat");
    expect(names("bum")).toContain("Barbell hip thrust");
    expect(names("back")).toContain("Lat pulldown");
    expect(names("shoulders").length).toBeGreaterThan(0);
    expect(names("chest").length).toBeGreaterThan(0);
  });

  it("everyday equipment words", () => {
    const bodyweight = index.filter((e) => e.equipment.id === "bodyweight");
    for (const q of ["home", "at home", "no equipment", "no kit", "bodyweight", "body weight"]) {
      const r = found(q);
      for (const e of bodyweight) expect([q, r.includes(e)]).toEqual([q, true]);
    }
    const weights = found("weights");
    for (const e of index.filter((e) => ["dumbbell", "barbell", "kettlebell"].includes(e.equipment.id))) expect(weights.includes(e)).toBe(true);
  });

  it("an everyday word matches whole words or the mapped kit, never the inside of another word", () => {
    const index2 = libraryIndex({ own: false });
    const kit = (e) => ["dumbbell", "barbell", "kettlebell"].includes(e.equipment.id) || /\bweight/i.test(e.name);
    for (const q of ["weights", "weight"]) {
      const r = found(q);
      expect([q, r.some((e) => e.name === "Bodyweight squat")]).toEqual([q, false]);
      expect([q, r.every(kit)]).toEqual([q, true]);
      expect(names(q)[0]).toBe("Weighted push-up");
    }
    // “body” is the start of a word, so it still finds Bodyweight exercises first.
    expect(names("body")[0]).toBe("Bodyweight squat");
    expect(found("body").length).toBeGreaterThan(0);
    // “row” finds rows and rowing, and nothing with “row” inside a word.
    const rows = found("row");
    expect(rows.length).toBeGreaterThan(0);
    for (const e of rows) expect([e.name, /(^|[^a-z])row/i.test(e.name.replace(/-/g, " ")) || e.muscleNames.some((m) => /(^|\s)row/i.test(m)) || /^row/i.test(e.movement.label)]).toEqual([e.name, true]);
    for (const e of index2.filter((e) => /[a-z]row/i.test(e.name))) expect([e.name, rows.includes(e) && !/(^|\s)row/i.test(e.name)]).toEqual([e.name, false]);
    // “press” finds presses by name first, and press-ups only through their own name.
    expect(names("press").slice(0, 3)).toEqual(["Barbell bench press", "Incline dumbbell press", "Dumbbell bench press"]);
    expect(found("press").every((e) => /\bpress/i.test(e.name))).toBe(true);
    // Every exact and prefix search that worked before still does.
    for (const [q, first] of [["pushup", "Push-up"], ["pull up", "Weighted pull-up"], ["tbar", "T-bar row"], ["farmer’s", "Farmer’s carry"], ["bench", "Bench tricep dip"], ["bench press", "Barbell bench press"]]) expect([q, names(q)[0]]).toEqual([q, first]);
  });

  it("UK names", () => {
    for (const q of ["press up", "press-up", "pressup", "press ups", "Press-ups"]) expect([q, names(q)[0]]).toEqual([q, "Push-up"]);
    expect(names("press up")).toContain("Incline push-up");
    expect(names("skipping")[0]).toBe("Skipping rope");
    expect(names("jogging")).toContain("Tempo run (20 min)");
    expect(names("cycling").length).toBeGreaterThan(0);
  });

  it("exact and prefix matches still come first", () => {
    expect(names("bench press")).toEqual(["Barbell bench press", "Dumbbell bench press", "Close-grip barbell bench press"]);
    expect(names("back")[0]).toBe("Back squat");
    expect(names("leg")[0].toLowerCase()).toContain("leg");
    expect(names("legs").slice(0, 3).every((n) => / leg/i.test(` ${n.replace(/-/g, " ")}`))).toBe(true);
    expect(names("squats")[0]).toBe("Back squat");
  });

  it("an exercise never appears twice", () => {
    for (const q of [...Object.keys(SEARCH_WORDS), "legs", "squats", "running", "press ups", "back", "arms"]) {
      const ids = found(q).map((e) => e.id);
      expect([q, new Set(ids).size]).toEqual([q, ids.length]);
    }
  });

  it("hostile input stays safe", () => {
    for (const q of ["(.*)+[", "\\", "$^|?*+()[]{}", "<script>alert(1)</script>", "<b>legs</b>", "a".repeat(10000), "legs ".repeat(2000), "\u0000", "🙂"]) {
      expect(() => found(q)).not.toThrow();
    }
    expect(queryForms("legs ".repeat(2000).trim())).toEqual(["legs ".repeat(2000).trim()]);
    expect(found("<script>")).toEqual([]);
    expect(searchMeaning("__proto__")).toEqual({ regions: [], equipment: [], names: [] });
    expect(searchMeaning("constructor")).toEqual({ regions: [], equipment: [], names: [] });
  });

  it("adding a word to the table never takes away a result that matched before", () => {
    const queries = ["legs", "squats", "bum", "press up", "running", "home", "weights", "back", "arms", "zzz"];
    const keys = Object.keys(SEARCH_WORDS);
    const lost = [];
    // Grow the table one word at a time, in two orders, from nothing.
    for (const order of [keys, [...keys].reverse()]) {
      let table = {};
      let before = Object.fromEntries(queries.map((q) => [q, new Set(filterLibrary(index, { query: q }, table).map((e) => e.id))]));
      for (const k of order) {
        table = { ...table, [k]: SEARCH_WORDS[k] };
        for (const q of queries) {
          const after = new Set(filterLibrary(index, { query: q }, table).map((e) => e.id));
          for (const id of before[q]) if (!after.has(id)) lost.push([k, q, id]);
          before[q] = after;
        }
      }
    }
    expect(lost).toEqual([]);
  }, 60000);

  it("the table changes nothing for words the library already knows", () => {
    for (const q of ["bench press", "pull up", "pullup", "tbar", "farmer’s", "glutes", "quads"]) {
      expect(filterLibrary(index, { query: q }, {}).map((e) => e.id)).toEqual(filterLibrary(index, { query: q }).map((e) => e.id));
    }
  });
});

describe("the muscle filter and the list rows use the same words", () => {
  it("every muscle a row names is named, case aside, by a filter that finds that row", () => {
    const index = libraryIndex({ own: false });
    const regions = publicLibrary().filters.regions;
    for (const e of index) {
      for (const muscle of e.muscles) {
        const ok = regions.some((r) => r.label.toLowerCase().split(/, | and /).includes(muscle.toLowerCase()) && filterLibrary(index, { region: r.id }).includes(e));
        expect([e.id, muscle, ok]).toEqual([e.id, muscle, true]);
      }
    }
  });

  it("labels are in sentence case: only the first word has a capital", () => {
    expect(muscleFilterLabel("upper-back")).toBe("Upper back and lats");
    expect(muscleFilterLabel("front-deltoids")).toBe("Front shoulders and side shoulders");
    expect(muscleFilterLabel("back-deltoids")).toBe("Side shoulders and rear shoulders");
    expect(muscleFilterLabel("chest")).toBe("Chest");
    expect(muscleFilterLabel("trapezius")).toBe("Traps");
  });
});
