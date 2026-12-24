import { describe, expect, it } from "bun:test";
import { COLLECTION_TEXT, COLLECTIONS, LEFT_OUT, MAX_ITEMS, NEVER_OFFERED, NOT_UNDER_18, UNDER_18_MAX_MINUTES, BEFORE_MAX_FAT_G, SNACK_MAX_KCAL, blockedFor, collectionPage, fitsCollection, fitsKit, isSupplement, kitFor, needsKit, sameMoveKey, wholeFigures, pickSessionMoves, sessionMovesOrNone, MAX_PER_PATTERN, MIN_SESSION_MOVES, SESSION_MOVES, BEFORE_MAX_FIBRE_G, AFTER_MIN_CARBS_G, AFTER_MIN_PROTEIN_G, STRETCH_REST_SEC, readySession, visibleCollections, youngRules } from "../src/collections.ts";
import { collectionFoods, discoveryProgramme } from "../src/discovery.ts";
import { nutrientsForItem, UK_FOODS } from "../src/foods.ts";
import { EXERCISES, exerciseById } from "../src/exercises.ts";
import { estimateSessionMinutes } from "../src/training-plan.ts";
import { languageResources } from "../src/i18n.ts";

const adult = { age: 30, hidden: false, energy: "kcal" };
const teen = { age: 16, hidden: false, energy: "kcal" };
const ids = (cards) => cards.map((c) => c.id);
const fuel = (over = {}) => ({ area: "fuel", age: 30, trainingToday: false, hidden: false, ...over });
const train = (over = {}) => ({ area: "train", age: 30, trainingToday: true, hidden: false, ...over });

/** A row's detail with its no-break spaces read as plain spaces. */
const plain = (text) => text.replace(/\u00a0/g, " ");

describe("which collections a member sees", () => {
  it("Fuel and Train each get their own, never the other area's", () => {
    expect(visibleCollections(fuel()).every((c) => c.area === "fuel")).toBe(true);
    expect(visibleCollections(train()).every((c) => c.area === "train")).toBe(true);
    expect(visibleCollections(fuel()).length).toBe(3);
    expect(visibleCollections(train()).length).toBe(4);
  });

  it("puts before and after training first in Fuel on a training day, protein first on a rest day", () => {
    expect(ids(visibleCollections(fuel({ trainingToday: true })))).toEqual(["before-training", "after-training", "high-protein-snacks"]);
    expect(ids(visibleCollections(fuel({ trainingToday: false })))).toEqual(["high-protein-snacks", "before-training", "after-training"]);
  });

  it("puts the gentle one first in Train on a rest day", () => {
    expect(ids(visibleCollections(train({ trainingToday: false })))[0]).toBe("stretch-and-move");
    expect(ids(visibleCollections(train({ trainingToday: true })))[0]).toBe("no-equipment");
  });

  it("nothing framed around eating less, for anyone", () => {
    expect(NEVER_OFFERED).toContain("eatingLess");
    for (const d of COLLECTIONS) expect(d.frames).not.toContain("eatingLess");
    const less = { id: "less", area: "fuel", source: "under400", frames: ["eatingLess"], key: "vegetarian" };
    expect(ids(visibleCollections(fuel(), [...COLLECTIONS, less]))).not.toContain("less");
    expect(collectionPage("less", adult, [less]).state).toBe("missing");
  });

  it("leaves out discovery's Under 400 kcal, Halal friendly, Vegetarian and 20-minute sessions", () => {
    expect(LEFT_OUT).toEqual(["under400", "halal", "vegetarian", "20min"]);
    expect(collectionPage("short-sessions", adult).state).toBe("missing");
    expect(readySession("discovery-20min", { enabled: true, age: 30 })).toBe(null);
    expect(ids(visibleCollections(fuel()))).not.toContain("vegetarian");
    expect(collectionPage("vegetarian", adult).state).toBe("missing");
    for (const d of COLLECTIONS) expect(LEFT_OUT).not.toContain(d.source);
  });

  it("under 18s see nothing framed around cutting, weight loss, max lifts or long sessions", () => {
    for (const frame of ["cutting", "weightLoss", "maxLifts", "longSessions"]) {
      expect(NOT_UNDER_18).toContain(frame);
      const def = { id: "x", area: "train", source: "no-equipment", frames: [frame], key: "noEquipment" };
      expect(blockedFor(def, 17)).toBe(true);
      expect(blockedFor(def, 18)).toBe(false);
      expect(ids(visibleCollections(train({ age: 16 }), [...COLLECTIONS, def]))).not.toContain("x");
      expect(ids(visibleCollections(train({ age: 30 }), [...COLLECTIONS, def]))).toContain("x");
      expect(collectionPage("x", teen, [def]).state).toBe("missing");
    }
  });

  it("an age not known yet gets the under-18 rules", () => {
    expect(youngRules(null)).toBe(true);
    expect(youngRules(undefined)).toBe(true);
    expect(youngRules(0)).toBe(true);
    expect(youngRules(17)).toBe(true);
    expect(youngRules(18)).toBe(false);
  });

  it("every collection is offered to under 18s as it stands", () => {
    expect(visibleCollections(fuel({ age: 16 })).length).toBe(3);
    expect(visibleCollections(train({ age: 16 })).length).toBe(4);
  });
});

describe("the names", () => {
  it("every collection has a title and a detail in the language file", () => {
    for (const d of COLLECTIONS) {
      const card = visibleCollections({ area: d.area, age: 30, trainingToday: true, hidden: false }).find((c) => c.id === d.id);
      expect(card.title.length).toBeGreaterThan(2);
      expect(card.title).not.toContain("collections:");
      expect(card.detail).not.toContain("collections:");
    }
  });

  it("Hide numbers takes the figures out of every name and detail", () => {
    for (const area of ["fuel", "train"]) {
      for (const c of visibleCollections({ area, age: 30, trainingToday: true, hidden: true })) {
        if (area === "fuel") expect(`${c.title} ${c.detail}`).not.toMatch(/\d/);
      }
    }
    expect(visibleCollections(fuel()).find((c) => c.id === "high-protein-snacks").detail).toContain("15 g");
  });

  it("plain words: no jargon, no health claims, no eating less, no em dashes, typographic quotes", () => {
    const text = JSON.stringify(languageResources("en-GB").collections);
    expect(text).not.toMatch(/—/);
    expect(text).not.toMatch(/macro|RPE|superset|deload|hypertroph|cut\b|cutting|lose weight|weight loss|burn|detox|boost|immun|healthy|forever|1RM|max\b/i);
    expect(text).not.toMatch(/[A-Za-z]'[a-z]/);
    expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it("the words around the items come from the language file", () => {
    expect(COLLECTION_TEXT.strip()).toBe("Ideas from your coach");
    expect(COLLECTION_TEXT.hint().length).toBeLessThan(90);
    expect(COLLECTION_TEXT.empty("fuel").action).toBe("Search foods");
    expect(COLLECTION_TEXT.empty("train").action).toBe("Open the exercise library");
  });
});

describe("the items", () => {
  it("a food collection lists foods from the food list, with that list's own figures", () => {
    const page = collectionPage("high-protein-snacks", adult);
    expect(page.state).toBe("ready");
    expect(page.session).toBe(null);
    expect(page.items.length).toBeGreaterThan(2);
    expect(page.items.length).toBeLessThanOrEqual(MAX_ITEMS);
    for (const item of page.items) {
      expect(item.kind).toBe("food");
      const n = nutrientsForItem(item.food, "serving", 1);
      expect(n.protein).toBeGreaterThanOrEqual(15);
      expect(plain(item.detail)).toContain(`${Math.round(n.protein)} g protein`);
      expect(plain(item.detail)).toContain(`${Math.round(n.kcal)} kcal`);
    }
    // Most protein for the energy first.
    const density = page.items.map((i) => {
      const n = nutrientsForItem(i.food, "serving", 1);
      return n.protein / n.kcal;
    });
    expect([...density].sort((a, b) => b - a)).toEqual(density);
  });

  it("energy follows the member's unit", () => {
    const page = collectionPage("after-training", { ...adult, energy: "kj" });
    expect(page.items[0].detail).toContain("kJ");
  });

  it("Hide numbers shows the serving only, on screen and to VoiceOver", () => {
    const page = collectionPage("after-training", { ...adult, hidden: true });
    for (const item of page.items) {
      expect(item.detail).toBe(item.food.servingLabel);
      expect(item.spoken).not.toMatch(/kcal|kJ|protein|grams/);
    }
  });

  it("before training never offers a chocolate bar, crisps or a pastry", () => {
    const names = collectionPage("before-training", adult).items.map((i) => i.title);
    expect(names.length).toBeGreaterThan(2);
    expect(names.join(" ")).not.toMatch(/Snickers|Crisps|Sausage Roll|\bBake\b/);
  });

  it("discovery's vegetarian filter (not offered here) now catches steak and duck", () => {
    const names = collectionFoods("vegetarian").map((f) => f.name).join(" ");
    expect(names).not.toMatch(/Steak|Duck|Chicken|Salmon|Tuna|Beef|Bacon|Sausage/);
  });

  it("high-protein snacks are snacks: 250 kcal or less, and never a meal", () => {
    expect(SNACK_MAX_KCAL).toBe(250);
    const page = collectionPage("high-protein-snacks", adult);
    expect(page.items.length).toBeGreaterThan(4);
    for (const item of page.items) expect(nutrientsForItem(item.food, "serving", 1).kcal).toBeLessThanOrEqual(SNACK_MAX_KCAL);
    const names = page.items.map((i) => i.title).join(" ");
    expect(names).not.toMatch(/Roll|Sandwich|Huel|Tofu|Wrap|Bowl|Liquid/);
    const food = (id) => UK_FOODS.find((f) => f.id === id);
    expect(fitsCollection("protein", food("uk-greggs-bacon"))).toBe(false);
    expect(fitsCollection("protein", food("uk-huel-rtd"))).toBe(false);
    expect(fitsCollection("protein", food("uk-tesco-egg-cress"))).toBe(false);
    expect(fitsCollection("protein", food("uk-greek-yogurt"))).toBe(true);
  });

  it("before training: under 10 g of fat a serving", () => {
    expect(BEFORE_MAX_FAT_G).toBe(10);
    const food = (id) => UK_FOODS.find((f) => f.id === id);
    // Both pass discovery's own filter (carbs 20 g or more, fat under 15 g): only this rule keeps them out.
    expect(collectionFoods("before").map((f) => f.id)).toEqual(expect.arrayContaining(["uk-snickers", "uk-walkers"]));
    expect(fitsCollection("before", food("uk-snickers"))).toBe(false);
    expect(fitsCollection("before", food("uk-walkers"))).toBe(false);
    expect(fitsCollection("before", food("uk-sourdough"))).toBe(true);
  });

  it("a Train collection has a ready session first, then its moves", () => {
    for (const id of ["no-equipment", "home-dumbbells", "legs-and-glutes", "stretch-and-move"]) {
      const page = collectionPage(id, adult);
      expect(page.state).toBe("ready");
      expect(page.session?.kind).toBe("session");
      expect(page.session.dayId).toMatch(/^discovery-/);
      expect(page.items.length).toBeGreaterThan(0);
      expect(page.items.every((i) => i.kind === "exercise")).toBe(true);
    }
    expect(readySession(collectionPage("no-equipment", adult).session.dayId, { enabled: true, age: 30 }).day.exercises.length).toBeGreaterThanOrEqual(3);
    // The second line says what a move works, not the kit the card already says.
    const details = collectionPage("no-equipment", adult).items.map((i) => i.detail);
    expect(details).not.toContain("Bodyweight");
    expect(details).toEqual(expect.arrayContaining(["Legs", "Core"]));
  });

  it("where the card says no kit, no move and no ready-session move needs kit", () => {
    for (const id of ["no-equipment", "stretch-and-move"]) {
      const page = collectionPage(id, adult);
      for (const item of page.items) expect(`${item.title} ${needsKit(exerciseById(item.exerciseId))}`).toBe(`${item.title} false`);
      for (const e of readySession(page.session.dayId, { enabled: true, age: 30 }).day.exercises) expect(`${e.name} ${needsKit(exerciseById(e.id))}`).toBe(`${e.name} false`);
      expect(page.items.map((i) => i.exerciseId)).not.toContain("back-extension");
    }
  });

  it("the kit rule reads names, so a move tagged bodyweight that needs kit is caught", () => {
    expect(exerciseById("back-extension").equipment).toBe("bodyweight");
    expect(needsKit(exerciseById("back-extension"))).toBe(true);
    expect(needsKit(exerciseById("bench-dip"))).toBe(true);
    expect(needsKit({ name: "Box jump", equipment: "bodyweight" })).toBe(true);
    expect(needsKit({ name: "Pull-up", equipment: "bodyweight" })).toBe(true);
    expect(needsKit({ name: "Goblet squat", equipment: "dumbbell" })).toBe(true);
    expect(needsKit(exerciseById("push-up") ?? { name: "Push-up", equipment: "bodyweight" })).toBe(false);
    expect(needsKit({ name: "Bodyweight squat", equipment: "bodyweight" })).toBe(false);
    expect(EXERCISES.filter((e) => e.equipment === "bodyweight" && needsKit(e)).length).toBeGreaterThan(1);
  });

  it("under 18s get no ready session over 60 minutes; adults may", () => {
    const long = (id) => {
      const p = discoveryProgramme(id);
      // A made-up long template: 10 sets with 5 minutes' rest.
      return p && { ...p, days: [{ ...p.days[0], exercises: p.days[0].exercises.map((e) => ({ ...e, sets: 10, restSec: 300 })) }] };
    };
    expect(UNDER_18_MAX_MINUTES).toBe(60);
    expect(collectionPage("home-dumbbells", teen, undefined, long).session).toBe(null);
    expect(collectionPage("home-dumbbells", adult, undefined, long).session.minutes).toBeGreaterThan(60);
    expect(readySession("discovery-dumbbells", { enabled: true, age: 16 }, undefined, long)).toBe(null);
    expect(readySession("discovery-dumbbells", { enabled: true, age: null }, undefined, long)).toBe(null);
    const adultLong = readySession("discovery-dumbbells", { enabled: true, age: 30 }, undefined, long).day;
    expect(adultLong.estMinutes).toBe(estimateSessionMinutes(adultLong.exercises));
    expect(adultLong.estMinutes).toBeGreaterThan(60);
  });

  it("no ready session an under 18 sees is over 60 minutes", () => {
    for (const d of COLLECTIONS.filter((x) => x.area === "train")) {
      const page = collectionPage(d.id, teen);
      if (page.state === "ready" && page.session) expect(page.session.minutes).toBeLessThanOrEqual(UNDER_18_MAX_MINUTES);
    }
  });

  it("the ready session's moves come first, and no cardio is listed as a move", () => {
    for (const id of ["no-equipment", "home-dumbbells", "legs-and-glutes"]) {
      const page = collectionPage(id, adult);
      const day = readySession(page.session.dayId, { enabled: true, age: 30 }).day;
      const listed = page.items.map((i) => i.exerciseId);
      const inBoth = day.exercises.map((e) => e.id).filter((x) => listed.includes(x));
      expect(listed.slice(0, inBoth.length)).toEqual(inBoth);
      expect(page.items.every((i) => i.detail.length > 0)).toBe(true);
    }
  });

  it("an unknown collection is missing, not an error", () => {
    expect(collectionPage("nope", adult).state).toBe("missing");
    expect(collectionPage(undefined, adult).state).toBe("missing");
  });
});

describe("the ready session on the session screen", () => {
  it("finds a collection's session, and never a plan day", () => {
    const on = { enabled: true, age: 30 };
    const s = readySession("discovery-no-equipment", on);
    expect(s.programmeId).toBe("discovery-no-equipment");
    expect(s.day.estMinutes).toBe(estimateSessionMinutes(s.day.exercises));
    expect(readySession("push-a", on)).toBe(null);
    expect(readySession(undefined, on)).toBe(null);
    expect(readySession("discovery-nope", on)).toBe(null);
    for (const d of COLLECTIONS.filter((x) => x.area === "train")) {
      const page = collectionPage(d.id, adult);
      // The row lists exactly the moves the session screen starts, in order.
      const names = readySession(page.session.dayId, on).day.exercises.map((e) => e.name);
      expect(page.session.detail).toBe(`About ${page.session.minutes} min · ${names.join(", ")}`);
    }
  });

  it("with the flag off, it finds nothing, so a link shows “Session not found”", () => {
    for (const d of COLLECTIONS.filter((x) => x.area === "train")) expect(readySession(`discovery-${d.source}`, { enabled: false, age: 30 })).toBe(null);
  });
});

describe("fix round 2: the lists keep the card's promise", () => {
  const on = { enabled: true, age: 30 };
  const train = COLLECTIONS.filter((d) => d.area === "train");

  it("one kit rule: every Train collection's moves and ready session need only the kit its card promises", () => {
    for (const d of train) {
      expect(Array.isArray(d.kit)).toBe(true);
      const page = collectionPage(d.id, adult);
      for (const item of page.items) expect(`${item.title}: ${kitFor(exerciseById(item.exerciseId)).filter((k) => !d.kit.includes(k))}`).toBe(`${item.title}: `);
      for (const e of readySession(page.session.dayId, on).day.exercises) expect(`${e.name}: ${fitsKit(exerciseById(e.id), d.kit)}`).toBe(`${e.name}: true`);
    }
  });

  it("Home dumbbells: no bench, box or step, only a pair of dumbbells and floor space", () => {
    const page = collectionPage("home-dumbbells", adult);
    const listed = page.items.map((i) => i.exerciseId);
    for (const id of ["incline-db", "db-bench-press", "db-chest-fly", "chest-supported-row", "db-pullover", "seated-db-press", "incline-db-curl", "concentration-curl", "split-squat", "step-up"]) {
      expect(kitFor(exerciseById(id))).toContain("bench");
      expect(listed).not.toContain(id);
    }
    expect(listed).toContain("floor-press-db");
    expect(fitsKit(exerciseById("goblet-squat"), ["dumbbell"])).toBe(true);
    // A move added later is caught by its name, whatever its tag.
    expect(fitsKit({ name: "Decline dumbbell fly", equipment: "dumbbell" }, ["dumbbell"])).toBe(false);
    expect(fitsKit({ name: "Dumbbell box step-over", equipment: "dumbbell" }, ["dumbbell"])).toBe(false);
  });

  it("the ready session is spread across the body, never four of one kind", () => {
    for (const d of train.filter((x) => (x.moves ?? "strength") === "strength")) {
      const day = readySession(`discovery-${d.source}`, on).day;
      const patterns = day.exercises.map((e) => exerciseById(e.id).movementPattern);
      const most = Math.max(...patterns.map((p) => patterns.filter((q) => q === p).length));
      expect(`${d.id} ${most <= 2}`).toBe(`${d.id} true`);
      expect(new Set(patterns).size).toBeGreaterThanOrEqual(3);
    }
    const groups = readySession("discovery-dumbbells", on).day.exercises.map((e) => exerciseById(e.id).muscleGroup);
    expect(groups.filter((g) => g === "chest").length).toBeLessThanOrEqual(1);
    expect(groups).toEqual(expect.arrayContaining(["legs", "chest", "back"]));
  });

  it("the no-kit rule catches moves tagged bodyweight that need kit (hanging, a wheel, sliders, a weight)", () => {
    for (const id of ["hanging-knee-raise", "hanging-leg-raise", "ab-wheel-rollout", "sliding-leg-curl", "weighted-push-up", "table-row", "towel-door-row", "incline-push-up", "inverted-row"]) {
      expect(exerciseById(id).equipment).toBe("bodyweight");
      expect(`${id} ${needsKit(exerciseById(id))}`).toBe(`${id} true`);
    }
    for (const id of ["push-up", "bodyweight-squat", "glute-bridge", "dead-bug", "front-plank", "bw-reverse-lunge", "hamstring-walkout", "worlds-greatest-stretch"]) {
      expect(`${id} ${needsKit(exerciseById(id))}`).toBe(`${id} false`);
    }
  });

  it("Legs and glutes says it is for home with dumbbells, and holds to it: no barbell, machine, cable or band", () => {
    const def = COLLECTIONS.find((d) => d.id === "legs-and-glutes");
    expect(def.kit).toEqual(["dumbbell"]);
    expect(visibleCollections({ area: "train", age: 30, trainingToday: true, hidden: false }).find((c) => c.id === "legs-and-glutes").detail).toBe("Hips and legs, at home with dumbbells");
    const page = collectionPage("legs-and-glutes", adult);
    const all = [...page.items.map((i) => i.exerciseId), ...readySession(page.session.dayId, on).day.exercises.map((e) => e.id)];
    for (const id of ["hip-thrust", "rdl", "leg-press", "banded-lateral-walk", "cable-pull-through", "hip-abduction", "back-extension"]) expect(all).not.toContain(id);
    for (const id of all) expect(["bodyweight", "dumbbell"]).toContain(exerciseById(id).equipment);
  });

  it("under 18s get no supplements or protein bars in any Fuel collection, and still a useful list", () => {
    const food = (id) => UK_FOODS.find((f) => f.id === id);
    for (const id of ["uk-whey-isolate", "uk-grenade-bar", "uk-barebells", "uk-fulfil", "uk-huel-rtd"]) expect(`${id} ${isSupplement(food(id))}`).toBe(`${id} true`);
    for (const id of ["uk-tuna", "uk-greek-yogurt", "uk-eggs", "uk-cottage-cheese", "uk-snickers", "uk-banana"]) expect(`${id} ${isSupplement(food(id))}`).toBe(`${id} false`);
    for (const d of COLLECTIONS.filter((x) => x.area === "fuel")) {
      for (const age of [16, 17, null]) {
        const page = collectionPage(d.id, { ...teen, age });
        expect(page.items.filter((i) => isSupplement(i.food)).map((i) => i.title)).toEqual([]);
      }
    }
    const snacks = collectionPage("high-protein-snacks", teen).items.map((i) => i.food.id);
    expect(snacks).toEqual(expect.arrayContaining(["uk-tuna", "uk-greek-yogurt", "uk-eggs"]));
    // Adults still see them: the rule is for under 18s.
    expect(collectionPage("high-protein-snacks", adult).items.map((i) => i.food.id)).toContain("uk-whey-isolate");
  });

  it("food lists do not lead with a big meal: snack-sized before training, and After training never leads with its biggest", () => {
    const before = collectionPage("before-training", adult).items;
    for (const i of before) expect(nutrientsForItem(i.food, "serving", 1).kcal).toBeLessThanOrEqual(SNACK_MAX_KCAL);
    expect(before.map((i) => i.food.id)).not.toContain("uk-chicken-rice-bowl");
    const after = collectionPage("after-training", adult).items;
    const kcal = after.map((i) => nutrientsForItem(i.food, "serving", 1).kcal);
    expect(kcal[0]).toBeLessThan(Math.max(...kcal));
    expect(after.map((i) => i.food.id)).not.toContain("uk-nandos-half");
  });

  it("under 18s: a collection whose frame is blocked has no ready session on the session screen", () => {
    const maxLifts = { id: "x", area: "train", source: "dumbbells", frames: ["maxLifts"], key: "homeDumbbells", kit: ["dumbbell"] };
    expect(readySession("discovery-dumbbells", { enabled: true, age: 16 }, [maxLifts])).toBe(null);
    expect(readySession("discovery-dumbbells", { enabled: true, age: null }, [maxLifts])).toBe(null);
    expect(readySession("discovery-dumbbells", { enabled: true, age: 30 }, [maxLifts])).not.toBe(null);
  });

  it("a ready session is named after its collection", () => {
    for (const d of train) {
      const page = collectionPage(d.id, adult);
      expect(readySession(page.session.dayId, on).day.title).toBe(page.title);
    }
    expect(readySession("discovery-no-equipment", on).day.title).toBe("No equipment");
  });

  it("the session row says what is in it, and In progress while it is the live workout", () => {
    const idle = collectionPage("home-dumbbells", adult).session;
    expect(idle.live).toBe(false);
    expect(idle.detail).toContain("Goblet squat");
    expect(idle.detail.startsWith(`About ${idle.minutes} min · `)).toBe(true);
    const live = collectionPage("home-dumbbells", { ...adult, liveDayId: idle.dayId }).session;
    expect(live.live).toBe(true);
    expect(live.detail.startsWith("In progress · ")).toBe(true);
    expect(live.spoken).toContain("in progress");
    expect(collectionPage("home-dumbbells", { ...adult, liveDayId: "push-a" }).session.live).toBe(false);
  });

  it("High-protein snacks opens a food in Snacks; the others keep the time of day", () => {
    expect(collectionPage("high-protein-snacks", adult).meal).toBe("snacks");
    expect(collectionPage("before-training", adult).meal).toBe(null);
    expect(collectionPage("after-training", adult).meal).toBe(null);
  });

  it("Hide numbers hides the line about the figures too", () => {
    expect(collectionPage("after-training", adult).foot).toBe("Figures are per serving, from our food list.");
    expect(collectionPage("after-training", { ...adult, hidden: true }).foot).toBe(null);
    expect(collectionPage("no-equipment", adult).foot).toBe(null);
  });
});

describe("fix round 3: what a first-time member found", () => {
  const on = { enabled: true, age: 30 };
  const figures = (i) => nutrientsForItem(i.food, "serving", 1);

  it("Before training shows carbs, not protein, and Hide numbers still hides them", () => {
    const page = collectionPage("before-training", adult);
    for (const i of page.items) {
      expect(plain(i.detail)).toContain(`${Math.round(figures(i).carbs)} g carbs`);
      expect(i.detail).not.toContain("protein");
      expect(i.spoken).toContain("grams of carbs");
    }
    for (const i of collectionPage("before-training", { ...adult, hidden: true }).items) {
      expect(i.detail).toBe(i.food.servingLabel);
      expect(i.spoken).not.toMatch(/carbs|kcal/);
    }
    // The others still show protein.
    expect(plain(collectionPage("high-protein-snacks", adult).items[0].detail)).toContain("g protein");
  });

  it("Before training keeps to lighter carbs by the food's own fibre figure, and the words say nothing about timing", () => {
    expect(BEFORE_MAX_FIBRE_G).toBe(4);
    const ids = collectionPage("before-training", adult).items.map((i) => i.food.id);
    for (const id of ["uk-white-potato", "uk-quinoa", "uk-lentils", "uk-heinz-beans", "uk-sweet-potato"]) expect(ids).not.toContain(id);
    for (const i of collectionPage("before-training", adult).items) expect(figures(i).fibre).toBeLessThanOrEqual(BEFORE_MAX_FIBRE_G);
    expect(ids).toEqual(expect.arrayContaining(["uk-banana", "uk-sourdough"]));
    expect(JSON.stringify(languageResources("en-GB").collections)).not.toMatch(/hour|digest|slow|fast-acting|energy boost/i);
  });

  it("Before training's order is most carbs for the energy first", () => {
    const items = collectionPage("before-training", adult).items;
    const density = items.map((i) => figures(i).carbs / figures(i).kcal);
    expect([...density].sort((a, b) => b - a)).toEqual(density);
    expect(items[0].food.id).toBe("uk-banana");
  });

  it("After training is meals with protein and carbs, so it never repeats High-protein snacks", () => {
    const after = collectionPage("after-training", adult).items;
    expect(after.length).toBeGreaterThan(3);
    for (const i of after) {
      const n = figures(i);
      expect(n.kcal).toBeGreaterThan(SNACK_MAX_KCAL);
      expect(n.carbs).toBeGreaterThanOrEqual(AFTER_MIN_CARBS_G);
      expect(n.protein).toBeGreaterThanOrEqual(AFTER_MIN_PROTEIN_G);
      expect(isSupplement(i.food)).toBe(false);
    }
    const snacks = new Set(collectionPage("high-protein-snacks", adult).items.map((i) => i.food.id));
    expect(after.filter((i) => snacks.has(i.food.id)).map((i) => i.title)).toEqual([]);
    expect(visibleCollections(fuel()).find((c) => c.id === "after-training").detail).toBe("Meals with protein and carbs");
  });

  it("a list never shows two moves a beginner reads as one, and keeps the one with the card's kit", () => {
    expect(sameMoveKey("Reverse lunge")).toBe(sameMoveKey("Bodyweight reverse lunge"));
    expect(sameMoveKey("Single-leg dumbbell RDL")).toBe(sameMoveKey("Bodyweight single-leg RDL"));
    expect(sameMoveKey("Goblet squat")).not.toBe(sameMoveKey("Bodyweight squat"));
    for (const d of COLLECTIONS.filter((x) => x.area === "train")) {
      const page = collectionPage(d.id, adult);
      const keys = page.items.map((i) => sameMoveKey(i.title));
      expect(`${d.id} ${keys.length === new Set(keys).size}`).toBe(`${d.id} true`);
      const session = readySession(page.session.dayId, on).day.exercises.map((e) => sameMoveKey(e.name));
      expect(session.length).toBe(new Set(session).size);
    }
    const legs = collectionPage("legs-and-glutes", adult).items.map((i) => i.exerciseId);
    expect(legs).toContain("reverse-lunge");
    expect(legs).not.toContain("bw-reverse-lunge");
  });

  it("Legs and glutes: the ready session has no two squats while another pattern is there", () => {
    const day = readySession("discovery-glutes", on).day;
    const patterns = day.exercises.map((e) => exerciseById(e.id).movementPattern);
    expect(patterns.filter((p) => p === "squat").length).toBeLessThanOrEqual(1);
    expect(new Set(patterns).size).toBeGreaterThanOrEqual(3);
  });

  it("Stretch and move needs nothing but floor space: no sofa or wall", () => {
    expect(kitFor(exerciseById("couch-stretch"))).toContain("household");
    expect(kitFor(exerciseById("ankle-knee-to-wall"))).toContain("household");
    const page = collectionPage("stretch-and-move", adult);
    const all = [...page.items.map((i) => i.exerciseId), ...readySession(page.session.dayId, on).day.exercises.map((e) => e.id)];
    expect(all).not.toContain("couch-stretch");
    expect(all).not.toContain("ankle-knee-to-wall");
    expect(page.items.length).toBeGreaterThanOrEqual(4);
  });

  it("a ready session's time is the plan's own estimate, so four stretches are shorter than a workout", () => {
    for (const d of COLLECTIONS.filter((x) => x.area === "train")) {
      const day = readySession(`discovery-${d.source}`, on).day;
      expect(day.estMinutes).toBe(estimateSessionMinutes(day.exercises));
      expect(collectionPage(d.id, adult).session.minutes).toBe(day.estMinutes);
    }
    const stretch = readySession("discovery-recovery", on).day;
    for (const e of stretch.exercises) expect(e.restSec).toBe(STRETCH_REST_SEC);
    expect(stretch.estMinutes).toBeLessThan(readySession("discovery-dumbbells", on).day.estMinutes);
  });
});

describe("fix round 3: the stretch session", () => {
  it("only Stretch and move's ready session is marked as stretches (its button says Start session)", () => {
    const on = { enabled: true, age: 30 };
    expect(readySession("discovery-recovery", on).stretch).toBe(true);
    for (const id of ["discovery-no-equipment", "discovery-dumbbells", "discovery-glutes"]) expect(readySession(id, on).stretch).toBe(false);
  });
});

describe("fix round 4: what the UX re-stamp found", () => {
  const on = { enabled: true, age: 30 };
  const figures = (i) => nutrientsForItem(i.food, "serving", 1);

  it("After training shows protein and carbs, from the food list, and Hide numbers hides both", () => {
    const after = collectionPage("after-training", adult).items;
    expect(after.length).toBeGreaterThan(0);
    for (const i of after) {
      expect(plain(i.detail)).toContain(`${Math.round(figures(i).protein)} g protein · ${Math.round(figures(i).carbs)} g carbs`);
      expect(i.spoken).toContain(`${Math.round(figures(i).protein)} grams of protein, ${Math.round(figures(i).carbs)} grams of carbs`);
    }
    for (const i of collectionPage("after-training", { ...adult, hidden: true }).items) {
      expect(i.detail).toBe(i.food.servingLabel);
      expect(i.spoken).not.toMatch(/protein|carbs|kcal/);
    }
    // Snacks still show protein only.
    expect(plain(collectionPage("high-protein-snacks", adult).items[0].detail)).not.toContain("carbs");
  });

  it("a row's figures wrap as whole pieces: no line can start with the separator", () => {
    expect(wholeFigures("1 medium (120g) · 107 kcal · 27 g carbs")).toBe("1 medium (120g)\u00a0· 107\u00a0kcal\u00a0· 27\u00a0g\u00a0carbs");
    for (const id of ["before-training", "after-training", "high-protein-snacks"]) {
      for (const i of collectionPage(id, adult).items) {
        // Every separator is held to the piece before it, and every break left is a plain space after one.
        expect(i.detail).not.toMatch(/ ·/);
        expect(i.detail).toMatch(/\u00a0· /);
        const [, ...figuresOnly] = i.detail.split("\u00a0· ");
        for (const piece of figuresOnly) expect(piece).not.toContain(" ");
      }
    }
  });

  it("a ready session never has more than two moves of one pattern", () => {
    expect(MAX_PER_PATTERN).toBe(2);
    // Made-up candidates: five squats and a hinge.
    const squat = (n) => ({ ...exerciseById("goblet-squat"), id: `made-up-squat-${n}`, movementPattern: "squat" });
    const hinge = { ...exerciseById("goblet-squat"), id: "made-up-hinge", movementPattern: "hinge" };
    const picked = pickSessionMoves([squat(1), squat(2), squat(3), squat(4), squat(5), hinge], {});
    expect(picked.filter((ex) => ex.movementPattern === "squat").length).toBe(2);
    expect(picked.map((ex) => ex.id)).toContain("made-up-hinge");
    for (const d of COLLECTIONS.filter((x) => x.area === "train" && x.moves !== "mobility")) {
      const patterns = readySession(`discovery-${d.source}`, on).day.exercises.map((e) => exerciseById(e.id).movementPattern);
      for (const p of new Set(patterns)) expect(patterns.filter((x) => x === p).length).toBeLessThanOrEqual(MAX_PER_PATTERN);
    }
  });

  it("a ready session needs at least three moves, or none is offered", () => {
    expect(MIN_SESSION_MOVES).toBe(3);
    const squat = (n) => ({ ...exerciseById("goblet-squat"), id: `made-up-squat-${n}`, movementPattern: "squat" });
    // Only squats: the cap leaves two, under the least, so a collection like this offers no session.
    expect(pickSessionMoves([squat(1), squat(2), squat(3)], {}).length).toBeLessThan(MIN_SESSION_MOVES);
    // A made-up collection with too few moves: mobility moves from the dumbbell list.
    const thin = { id: "made-up-thin", area: "train", source: "dumbbells", frames: [], key: "homeDumbbells", kit: ["dumbbell"], moves: "mobility" };
    expect(readySession("discovery-dumbbells", on, [thin])).toBe(null);
    expect(collectionPage("made-up-thin", adult, [thin]).session).toBe(null);
    // Exactly at the limit: two moves is no session, three is one (strength and stretches alike).
    const stretch = (n) => ({ ...exerciseById("goblet-squat"), id: `made-up-stretch-${n}`, type: "mobility" });
    expect(sessionMovesOrNone([stretch(1), stretch(2)], { moves: "mobility" })).toBe(null);
    expect(sessionMovesOrNone([stretch(1)], { moves: "mobility" })).toBe(null);
    expect(sessionMovesOrNone([stretch(1), stretch(2), stretch(3)], { moves: "mobility" })?.length).toBe(3);
    expect(sessionMovesOrNone([squat(1), squat(2), squat(3)], {})).toBe(null);
    const hinge = { ...exerciseById("goblet-squat"), id: "made-up-hinge", movementPattern: "hinge" };
    expect(sessionMovesOrNone([squat(1), squat(2), squat(3), hinge], {})?.length).toBe(3);
    // Through the real path: a made-up stretch collection on the glute list has exactly three moves, so it is offered.
    const three = { id: "made-up-three", area: "train", source: "glutes", frames: [], key: "legsAndGlutes", kit: [], moves: "mobility" };
    expect(collectionPage("made-up-three", adult, [three]).items.length).toBe(3);
    expect(readySession("discovery-glutes", on, [three]).day.exercises.length).toBe(3);
    // Every real one has between three and four.
    for (const d of COLLECTIONS.filter((x) => x.area === "train")) {
      const n = readySession(`discovery-${d.source}`, on).day.exercises.length;
      expect(n).toBeGreaterThanOrEqual(MIN_SESSION_MOVES);
      expect(n).toBeLessThanOrEqual(SESSION_MOVES);
    }
  });
});

describe("fix round 5", () => {
  it("Collections has its own Start session, in the same words as Train together's", () => {
    const en = languageResources("en-GB");
    expect(en.collections.item.startSession).toBe("Start session");
    expect(en.collections.item.startSession).toBe(en.screens.together.index.startSession);
    expect(en.collections.item.resumeSession).toBe("Resume session");
  });
});
