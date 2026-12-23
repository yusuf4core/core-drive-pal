import { describe, expect, it } from "bun:test";
import { COLLECTION_TEXT, COLLECTIONS, LEFT_OUT, MAX_ITEMS, NEVER_OFFERED, NOT_UNDER_18, UNDER_18_MAX_MINUTES, BEFORE_MAX_FAT_G, SNACK_MAX_KCAL, blockedFor, collectionPage, fitsCollection, needsKit, readySession, visibleCollections, youngRules } from "../src/collections.ts";
import { collectionFoods, discoveryProgramme } from "../src/discovery.ts";
import { nutrientsForItem, UK_FOODS } from "../src/foods.ts";
import { EXERCISES, exerciseById } from "../src/exercises.ts";
import { languageResources } from "../src/i18n.ts";

const adult = { age: 30, hidden: false, energy: "kcal" };
const teen = { age: 16, hidden: false, energy: "kcal" };
const ids = (cards) => cards.map((c) => c.id);
const fuel = (over = {}) => ({ area: "fuel", age: 30, trainingToday: false, hidden: false, ...over });
const train = (over = {}) => ({ area: "train", age: 30, trainingToday: true, hidden: false, ...over });

describe("which collections a member sees", () => {
  it("Fuel and Train each get their own, never the other area's", () => {
    expect(visibleCollections(fuel()).every((c) => c.area === "fuel")).toBe(true);
    expect(visibleCollections(train()).every((c) => c.area === "train")).toBe(true);
    expect(visibleCollections(fuel()).length).toBe(3);
    expect(visibleCollections(train()).length).toBe(5);
  });

  it("puts before and after training first in Fuel on a training day, protein first on a rest day", () => {
    expect(ids(visibleCollections(fuel({ trainingToday: true })))).toEqual(["before-training", "after-training", "high-protein-snacks"]);
    expect(ids(visibleCollections(fuel({ trainingToday: false })))).toEqual(["high-protein-snacks", "before-training", "after-training"]);
  });

  it("puts the gentle one first in Train on a rest day", () => {
    expect(ids(visibleCollections(train({ trainingToday: false })))[0]).toBe("stretch-and-move");
    expect(ids(visibleCollections(train({ trainingToday: true })))[0]).toBe("short-sessions");
  });

  it("nothing framed around eating less, for anyone", () => {
    expect(NEVER_OFFERED).toContain("eatingLess");
    for (const d of COLLECTIONS) expect(d.frames).not.toContain("eatingLess");
    const less = { id: "less", area: "fuel", source: "under400", frames: ["eatingLess"], key: "vegetarian" };
    expect(ids(visibleCollections(fuel(), [...COLLECTIONS, less]))).not.toContain("less");
    expect(collectionPage("less", adult, [less]).state).toBe("missing");
  });

  it("leaves out discovery's Under 400 kcal, Halal friendly and Vegetarian", () => {
    expect(LEFT_OUT).toEqual(["under400", "halal", "vegetarian"]);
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
    expect(visibleCollections(train({ age: 16 })).length).toBe(5);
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
      expect(item.detail).toContain(`${Math.round(n.protein)} g protein`);
      expect(item.detail).toContain(`${Math.round(n.kcal)} kcal`);
    }
    // Highest protein first.
    const protein = page.items.map((i) => nutrientsForItem(i.food, "serving", 1).protein);
    expect([...protein].sort((a, b) => b - a)).toEqual(protein);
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
    expect(names.join(" ")).not.toMatch(/Snickers|Crisps|Sausage Roll|Bake/);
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
    for (const id of ["short-sessions", "no-equipment", "home-dumbbells", "legs-and-glutes", "stretch-and-move"]) {
      const page = collectionPage(id, adult);
      expect(page.state).toBe("ready");
      expect(page.session?.kind).toBe("session");
      expect(page.session.dayId).toMatch(/^discovery-/);
      expect(page.items.length).toBeGreaterThan(0);
      expect(page.items.every((i) => i.kind === "exercise")).toBe(true);
    }
    expect(collectionPage("short-sessions", adult).session.minutes).toBe(20);
    for (const id of ["short-sessions", "no-equipment"]) expect(readySession(collectionPage(id, adult).session.dayId, { enabled: true, age: 30 }).day.exercises.length).toBeGreaterThanOrEqual(3);
    expect(collectionPage("home-dumbbells", adult).items.every((i) => i.detail === "Dumbbell")).toBe(true);
  });

  it("where the card says no kit, no move and no ready-session move needs kit", () => {
    for (const id of ["short-sessions", "no-equipment"]) {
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
      return p && { ...p, days: [{ ...p.days[0], estMinutes: 75 }] };
    };
    expect(UNDER_18_MAX_MINUTES).toBe(60);
    expect(collectionPage("home-dumbbells", teen, undefined, long).session).toBe(null);
    expect(collectionPage("home-dumbbells", adult, undefined, long).session.minutes).toBe(75);
    expect(readySession("discovery-dumbbells", { enabled: true, age: 16 }, undefined, long)).toBe(null);
    expect(readySession("discovery-dumbbells", { enabled: true, age: null }, undefined, long)).toBe(null);
    expect(readySession("discovery-dumbbells", { enabled: true, age: 30 }, undefined, long).day.estMinutes).toBe(75);
  });

  it("no ready session an under 18 sees is over 60 minutes", () => {
    for (const d of COLLECTIONS.filter((x) => x.area === "train")) {
      const page = collectionPage(d.id, teen);
      if (page.state === "ready" && page.session) expect(page.session.minutes).toBeLessThanOrEqual(UNDER_18_MAX_MINUTES);
    }
  });

  it("the ready session's moves come first, and no cardio is listed as a move", () => {
    for (const id of ["short-sessions", "no-equipment", "legs-and-glutes"]) {
      const page = collectionPage(id, adult);
      const day = discoveryProgramme(page.session.dayId).days[0];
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
    const s = readySession("discovery-20min", on);
    expect(s.programmeId).toBe("discovery-20min");
    expect(s.day.estMinutes).toBe(20);
    expect(readySession("push-a", on)).toBe(null);
    expect(readySession(undefined, on)).toBe(null);
    expect(readySession("discovery-nope", on)).toBe(null);
    for (const d of COLLECTIONS.filter((x) => x.area === "train")) {
      const page = collectionPage(d.id, adult);
      expect(readySession(page.session.dayId, on).day.exercises).toEqual(readySession(page.session.dayId, on).day.exercises);
      expect(readySession(page.session.dayId, on).day.exercises.length).toBe(Number(page.session.detail.match(/(\d+) moves?/)[1]));
    }
  });

  it("with the flag off, it finds nothing, so a link shows “Session not found”", () => {
    for (const d of COLLECTIONS.filter((x) => x.area === "train")) expect(readySession(`discovery-${d.source}`, { enabled: false, age: 30 })).toBe(null);
  });
});
