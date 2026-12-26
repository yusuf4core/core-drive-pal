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
import { filterLibrary, libraryIndex, muscleFilterLabel, searchText } from "../src/exercise-index.ts";
import { publicExercise, publicLibrary } from "../src/exercise-public.ts";
import { exerciseSheet, isForLaunch } from "../src/exercise-sheet.ts";
import { meansSomething, queryForms, SEARCH_WORDS, searchMeaning, withParts, wordForms } from "../src/exercise-search-words.ts";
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

  it("“lower” never points the wrong way: no lowering line where the way back goes up or sideways", () => {
    const PAUSE = "Pause briefly at the squeeze, then lower slowly.";
    const LOWER = "Lower under control for 2 to 3 seconds.";
    for (const id of ["lat-pulldown", "band-pulldown", "straight-arm-pulldown", "machine-row", "cable-seated-row", "band-row", "face-pull", "reverse-pec-deck", "band-pull-apart"]) {
      expect([id, shown(id).includes(PAUSE)]).toEqual([id, false]);
    }
    for (const id of ["cable-chest-fly", "pec-deck-fly", "high-to-low-fly", "cable-tricep-pushdown", "rope-tricep-pushdown", "band-tricep-pushdown"]) {
      expect([id, shown(id).includes(LOWER)]).toEqual([id, false]);
    }
    for (const id of ["db-bicep-curl", "single-arm-db-row", "chin-up", "bb-shrug"]) expect([id, shown(id).includes(PAUSE)]).toEqual([id, true]);
    for (const id of ["db-bench-press", "push-up", "lateral-raise", "db-chest-fly", "low-to-high-fly"]) expect([id, shown(id).includes(LOWER)]).toEqual([id, true]);
    // Every exercise that shows either line has the fact, so the condition is the rule, not a list of exceptions.
    for (const ex of EXERCISES) if (shown(ex.id).some((l) => (l === PAUSE || l === LOWER) && !OWN[ex.id]?.cues)) expect([ex.id, fitFacts(ex).has("lowered")]).toEqual([ex.id, true]);
  });

  it("the reviewer’s small changes: worn weights, supported lifts, swims, sports and classes", () => {
    expect(shown("weighted-push-up").includes(BOUNCE)).toBe(false);
    for (const id of ["wrist-curl", "db-pullover"]) expect([id, shown(id).includes("Using momentum from your lower back.")]).toEqual([id, false]);
    for (const id of ["swim-minutes", "sport-swim", "sport-team", "sport-boxing", "sport-class", "sport-other"]) {
      expect([id, shown(id).filter((l) => ["Starting too fast and fading early.", "Letting posture collapse late in the effort."].includes(l))]).toEqual([id, []]);
    }
    for (const id of ["run-z2", "zone2-bike"]) expect([id, shown(id).includes("Starting too fast and fading early.")]).toEqual([id, true]);
  });

  it("lines that plainly fit are kept: squat lines on the thruster and wall ball, knee lines on the leg press, the back line on cleans", () => {
    for (const id of ["thruster-db"]) for (const l of ["Brace your core and root your whole foot.", "Track knees over toes as you sit down.", "Knees caving inward on the way up."]) expect([id, l, shown(id).includes(l)]).toEqual([id, l, true]);
    expect(shown("wall-ball").includes("Knees caving inward on the way up.")).toBe(true);
    for (const l of ["Track knees over toes as you sit down.", "Knees caving inward on the way up."]) expect([l, shown("leg-press").includes(l)]).toEqual([l, true]);
    expect(shown("leg-press").includes("Letting heels lift off the floor.")).toBe(false);
    for (const id of ["power-clean", "db-snatch"]) {
      expect([id, shown(id).includes("Rounding the lower back under load.")]).toEqual([id, true]);
      expect([id, shown(id).includes("Turning the hinge into a squat.")]).toEqual([id, false]);
    }
  });

  it("the second review’s restores: step-up front foot lines, woodchop breathing lines; the wrist curl loses back and shrug lines", () => {
    for (const l of ["Keep your torso tall and front foot flat.", "Front heel lifting or knee collapsing inward."]) expect([l, shown("step-up").includes(l)]).toEqual([l, true]);
    for (const l of ["Breathe steadily while keeping tension.", "Holding your breath through the set."]) expect([l, shown("cable-woodchop").includes(l)]).toEqual([l, true]);
    for (const l of ["Using momentum from your lower back.", "Shrugging shoulders up toward your ears."]) expect([l, shown("wrist-curl").includes(l)]).toEqual([l, false]);
  });

  it("the arguable one stays withheld, for a coach: lockout on pushdowns", () => {
    for (const id of ["cable-tricep-pushdown", "rope-tricep-pushdown", "band-tricep-pushdown"]) expect([id, shown(id).includes(LOCKOUT)]).toEqual([id, false]);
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

  it("the website promises only what each of the 190 pages shows", () => {
    const pages = publicLibrary().exercises;
    expect(pages.length).toBe(190);
    for (const page of pages) {
      const { title, description } = page.seo;
      const hasCues = page.cues.length > 0;
      const hasMistakes = page.mistakes.length > 0;
      expect([page.id, /\bcues\b/.test(description)]).toEqual([page.id, hasCues]);
      expect([page.id, /common mistakes/.test(description)]).toEqual([page.id, hasMistakes]);
      // A title promises tips only when there are some; a long name drops the tail either way.
      if (/tips/.test(title)) expect([page.id, hasCues || hasMistakes]).toEqual([page.id, true]);
      if (!hasCues && !hasMistakes) expect([page.id, /tips|cues|mistakes/.test(title + description)]).toEqual([page.id, false]);
      expect([page.id, title.length <= 70, description.length <= 155]).toEqual([page.id, true, true]);
    }
    const plain = publicExercise("cable-tricep-pushdown").seo;
    expect(plain.title).toBe("Cable tricep pushdown: muscles worked | 4Core");
    expect(plain.description.endsWith("An intermediate exercise on a cable machine.") || plain.description.endsWith("A beginner exercise on a cable machine.")).toBe(true);
    const cuesOnly = pages.find((p) => p.cues.length && !p.mistakes.length);
    expect(cuesOnly.seo.description.endsWith(": cues.")).toBe(true);
  });

  it("the reviewer’s table is pinned", () => {
    const NAMES = {
      weight: "moves a weight", reps: "done for reps", minutes: "a steady effort for minutes", explosive: "explosive", hold: "a hold",
      chestPress: "a chest press or push-up", chestFly: "a chest fly", lockout: "arms lock out", row: "a row or pull-up", shrug: "a shrug",
      squatOnFeet: "a squat on your feet", standingHinge: "a standing hip hinge", splitStance: "a split stance", inPlace: "steps back to the start",
      slowCore: "a slow, braced core move", onBack: "lying on your back on the floor", carryInHands: "weights carried at your sides",
      walkingCarry: "walking with a weight", hanging: "hanging from a bar", standing: "standing",
      lowered: "a weight lowered against gravity on the way back", supported: "seated, lying or on a pad", wornWeight: "the weight is worn",
      kneeTracking: "knees bend over the feet", fromFloor: "lifted from the floor", sportOrSwim: "a swim, sport or class", needsKit: "needs kit",
      frontFoot: "one foot in front or on a step", bracedTrunk: "a braced trunk", wristsOnly: "only the wrists move",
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

  it("everyday equipment words: home means moves that need nothing; bodyweight means every bodyweight move", () => {
    const bodyweight = index.filter((e) => e.equipment.id === "bodyweight");
    const kitNeeded = new Set(FIT_FACTS.needsKit);
    for (const id of ["weighted-push-up", "chest-dip", "weighted-pull-up", "chin-up", "neutral-pullup", "hanging-knee-raise", "hanging-leg-raise", "toes-to-bar", "ab-wheel-rollout", "box-jump"]) expect([id, kitNeeded.has(id)]).toEqual([id, true]);
    for (const q of ["home", "at home", "no equipment", "no kit", "home workout", "exercises at home"]) {
      const r = found(q);
      for (const e of bodyweight) expect([q, e.id, r.includes(e)]).toEqual([q, e.id, !kitNeeded.has(e.id)]);
      expect([q, r.every((e) => e.equipment.id === "bodyweight")]).toEqual([q, true]);
    }
    for (const q of ["bodyweight", "body weight"]) {
      const r = found(q);
      for (const e of bodyweight) expect([q, r.includes(e)]).toEqual([q, true]);
    }
    for (const q of ["resistance band", "bands", "band"]) {
      const r = found(q);
      for (const e of index.filter((e) => e.equipment.id === "band")) expect([q, r.includes(e)]).toEqual([q, true]);
      expect([q, r[0].equipment.id]).toEqual([q, "band"]);
    }
    const weights = found("weights");
    for (const e of index.filter((e) => ["dumbbell", "barbell", "kettlebell"].includes(e.equipment.id))) expect(weights.includes(e)).toBe(true);
  });

  it("an everyday word matches whole words or the mapped kit, never the inside of another word", () => {
    const index2 = libraryIndex({ own: false });
    const kit = (e) => ["dumbbell", "barbell", "kettlebell"].includes(e.equipment.id) || /\bweight/i.test(e.name);
    for (const q of ["weights", "weight"]) {
      const r = found(q);
      // The everyday meaning (the kit) comes first; “weight” in the Bodyweight names follows it, never before.
      const firstBodyweight = r.findIndex((e) => e.equipment.id === "bodyweight");
      const lastKit = r.map((e) => ["dumbbell", "barbell", "kettlebell"].includes(e.equipment.id)).lastIndexOf(true);
      expect([q, lastKit < firstBodyweight]).toEqual([q, true]);
      expect([q, r.findIndex((e) => e.name === "Bodyweight squat") > lastKit]).toEqual([q, true]);
      expect([q, ["dumbbell", "barbell", "kettlebell"].includes(r[0].equipment.id)]).toEqual([q, true]);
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

  it("compound names in parts: a search may start at any part, never inside one", () => {
    expect(names("lift").slice(0, 5).sort()).toEqual(["Conventional deadlift", "Dumbbell Romanian deadlift", "Romanian deadlift", "Sumo deadlift", "Trap bar deadlift"]);
    expect(found("bell").length).toBe(index.filter((e) => ["barbell", "dumbbell", "kettlebell"].includes(e.equipment.id) || /bell/i.test(e.name)).length);
    for (const n of ["Lat pulldown", "Straight-arm pulldown", "Band lat pulldown", "Cable tricep pushdown", "Rope tricep pushdown", "Band tricep pushdown"]) expect([n, names("down").includes(n)]).toEqual([n, true]);
    expect(names("chop")).toEqual(["Cable woodchop"]);
    expect(names("crusher")).toEqual(["EZ-bar skullcrusher"]);
    expect(names("erg")).toContain("SkiErg intervals");
    expect(names("row")).not.toContain("Medicine ball rotational throw");
    expect(withParts("romanian deadlift")).toBe("romanian dead lift");
  });

  it("against main’s search: every 3 to 6 letter word part finds what it found before, except inside a part", () => {
    // Main's rule, as it was: start of the name, start of a word, anywhere in the name, anywhere in a muscle, kit or movement.
    const sq = (s) => s.replace(/ /g, "");
    const nm = (e) => searchText([e.name, e.countedIn ?? ""].join(" "));
    const fields = (e) => [...e.muscleNames, e.equipment.label, e.equipment.id, e.movement.label, e.movement.id].map(searchText);
    const old = (q) => index.filter((e) => sq(nm(e)).startsWith(sq(q)) || nm(e).split(" ").some((w) => w.startsWith(q)) || sq(nm(e)).includes(sq(q)) || fields(e).some((s) => sq(s).includes(sq(q))));
    // The only losses, each a match inside a part of a word, never at its start.
    const INSIDE = {
      arm: "inside “forearms”", chin: "inside “machine”", eight: "inside “weight” and “bodyweight”", high: "inside “thighs”",
      hold: "inside “threshold”", low: "inside “hollow” and “flow”", rear: "inside “forearms”", row: "inside “throw”", run: "inside “crunch”",
      ten: "inside “extension”",
    };
    const parts = new Set(index.flatMap((e) => withParts(nm(e)).split(" ")).filter((w) => /^[a-z]{3,6}$/.test(w)));
    expect(parts.size).toBeGreaterThan(100);
    const lostWith = new Set();
    for (const f of parts) {
      const now = new Set(found(f).map((e) => e.id));
      for (const e of old(f).filter((e) => !now.has(e.id))) {
        lostWith.add(f);
        // Lost only where every place it appears is inside a part, not at the start of one.
        const texts = [nm(e), ...fields(e)].map(withParts);
        expect([f, e.id, texts.some((t) => ` ${t}`.includes(` ${f}`))]).toEqual([f, e.id, false]);
      }
    }
    expect([...lostWith].sort()).toEqual(Object.keys(INSIDE).sort());
  }, 60000);

  it("UK names", () => {
    for (const q of ["press up", "press-up", "pressup", "press ups", "Press-ups"]) expect([q, names(q)[0]]).toEqual([q, "Push-up"]);
    expect(names("press up")).toContain("Incline push-up");
    expect(names("skipping")[0]).toBe("Skipping rope");
    expect(names("jogging")).toContain("Tempo run (20 min)");
    expect(names("cycling").length).toBeGreaterThan(0);
  });

  it("a word the table knows lists what it means first", () => {
    // “arms”: curls and tricep work before single-arm rows and presses.
    const arms = found("arms");
    const firstNamed = arms.findIndex((e) => /arm/i.test(e.name));
    expect(arms.slice(0, firstNamed).every((e) => e.primaryRegions.some((m) => ["biceps", "triceps"].includes(m)))).toBe(true);
    expect(arms.findIndex((e) => e.name === "Barbell bicep curl")).toBeLessThan(arms.findIndex((e) => e.name === "Single-arm dumbbell row"));
    // “back”: rows and pulldowns before back squat and backpack carry.
    const back = names("back");
    for (const n of ["Lat pulldown", "Barbell row"]) for (const after of ["Back squat", "Loaded backpack carry"]) expect([n, after, back.indexOf(n) < back.indexOf(after)]).toEqual([n, after, true]);
    // “lift”: the deadlift family first, then barbell lifts.
    const lift = found("lift");
    expect(lift.slice(0, 3).every((e) => /deadlift/i.test(e.name))).toBe(true);
    expect(lift.every((e) => /deadlift/i.test(e.name) || e.equipment.id === "barbell")).toBe(true);
    expect(names("lifting")).toEqual(names("lift"));
    expect(names("lifts")).toEqual(names("lift"));
  });

  it("new everyday words: rower, treadmill, warm up, upper, lower and full body", () => {
    for (const q of ["rower", "rowing machine"]) expect([q, names(q).every((n) => /^row/i.test(n)), names(q).length]).toEqual([q, true, 4]);
    expect(found("treadmill").every((e) => /\brun\b/i.test(e.name) || /intervals/i.test(e.name))).toBe(true);
    expect(names("treadmill")).toContain("Zone 2 aerobic run");
    for (const q of ["warm up", "warm-up", "warmup"]) expect([q, found(q).length > 0 && found(q).every((e) => e.movement.id === "mobility")]).toEqual([q, true]);
    const group = (q, groups) => expect([q, found(q).filter((e) => groups.includes(e.muscleGroup)).length]).toEqual([q, index.filter((e) => groups.includes(e.muscleGroup)).length]);
    group("upper body", ["chest", "back", "shoulders", "arms"]);
    group("lower body", ["legs", "glutes"]);
    group("full body", ["full_body"]);
  });

  it("filler words are left out, and an ending is cut only when that gives a known word", () => {
    expect(names("abs workout")).toEqual(names("abs"));
    expect(names("exercises for my legs")).toEqual(names("legs"));
    expect(names("the squat")).toEqual(names("squat"));
    expect(names("burpee for reps")[0]).toBe("Burpee for reps");
    expect(names("boxing")).toEqual(["Boxing class"]);
    expect(queryForms("boxing", SEARCH_WORDS, new Set(["boxing", "box", "class"]))).toEqual(["boxing"]);
    expect(queryForms("running", SEARCH_WORDS, new Set(["run"]))).toEqual(["running", "run"]);
    expect(queryForms("weights", SEARCH_WORDS, new Set())).toEqual(["weights", "weight"]);
  });

  it("exact and prefix matches still come first for words the table does not know", () => {
    expect(names("bench press")).toEqual(["Barbell bench press", "Dumbbell bench press", "Close-grip barbell bench press"]);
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
    expect(meansSomething(searchMeaning("__proto__"))).toBe(false);
    expect(meansSomething(searchMeaning("constructor"))).toBe(false);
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

  it("the table changes nothing for words it does not know", () => {
    for (const q of ["bench press", "pull up", "pullup", "tbar", "farmer’s", "glutes", "quads"]) {
      expect(filterLibrary(index, { query: q }, {}).map((e) => e.id)).toEqual(filterLibrary(index, { query: q }).map((e) => e.id));
    }
  });
});

describe("the muscle filter and the list rows use the same words", () => {
  it("every muscle a row names is named, case and word order aside, by a filter that finds that row", () => {
    const index = libraryIndex({ own: false });
    const regions = publicLibrary().filters.regions;
    for (const e of index) {
      for (const muscle of e.muscles) {
        const words = (s) => s.toLowerCase().replace(/[:,]/g, "").split(" ");
        const ok = regions.some((r) => words(muscle).every((w) => words(r.label).includes(w)) && filterLibrary(index, { region: r.id }).includes(e));
        expect([e.id, muscle, ok]).toEqual([e.id, muscle, true]);
      }
    }
  });

  it("labels are in sentence case: only the first word has a capital", () => {
    expect(muscleFilterLabel("upper-back")).toBe("Upper back and lats");
    expect(muscleFilterLabel("front-deltoids")).toBe("Shoulders: front and side");
    expect(muscleFilterLabel("back-deltoids")).toBe("Shoulders: side and rear");
    expect(muscleFilterLabel("chest")).toBe("Chest");
    expect(muscleFilterLabel("trapezius")).toBe("Traps");
  });
});
