// The diet setting (X10 stage 1): the five choices, “Not set”, the picker's save rules, and what each reader of the
// diet does with every value.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  DIET_IDS, dietChoices, dietFooter, dietIdeasHint, dietIdeasLink, dietNotListedLine, dietNotSaved, dietRowValue, dietSaveStart, dietSaveStep,
  effectiveDiet, mealIdeasShown, savedDiet,
} from "../src/diet.ts";
import { computeTargets, DIETS, JAKE_PROFILE } from "../src/goals.ts";
import { DIET_TAKES, IDEAS, mealIdeas } from "../src/meal-ideas.ts";
import { replayGame, replayInputFromRows, userProfileFromRow } from "../src/game-replay.ts";
import { coachContext } from "../src/coach-prompt.ts";
import { nutrientsForItem, ukFoodById } from "../src/foods.ts";
import { t } from "../src/i18n.ts";

const RESPONSES = ["hard-gain", "easy-gain", "between", "not-sure", null, undefined];
const MEAT = /chicken|beef|sirloin|steak|bacon|ham\b|pork|lamb|mince|turkey|sausage|duck|chorizo|pepperoni|salami|gelatine|venison/i;
const FISH = /salmon|tuna|cod|fish|prawn|shrimp|crab|mackerel|sardine|haddock|anchov|white ?bait/i;
const ANIMAL = /egg|yog|cheese|cheddar|halloumi|paneer|mozzarella|feta|skyr|kefir|quark|milk|porridge|whey|butter|honey|cream|flat white|latte|quorn/i;
const words = JSON.parse(readFileSync(new URL("../languages/en-GB/diet.json", import.meta.url), "utf8"));
const allWords = JSON.stringify(words);

/**
 * What every idea has in it, checked by hand against the food's name and brand. The test owns this table: a new idea
 * fails until someone adds its line here, and a changed tag fails until this agrees.
 */
const EXPECTED_TAGS = {
  "uk-chicken-rice-bowl": "meat", "uk-beef-mince": "meat", "uk-sirloin": "meat", "uk-tesco-chick-bacon": "meat", "uk-pret-baguette": "meat",
  "uk-salmon": "fish", "uk-tuna": "fish", "uk-pret-salmon-bowl": "fish",
  "uk-eggs": "egg-or-dairy", "uk-greek-yogurt": "egg-or-dairy", "uk-cottage-cheese": "egg-or-dairy", "uk-pret-egg-pot": "egg-or-dairy", "uk-pret-porridge": "egg-or-dairy",
  "uk-white-potato": "plants", "uk-sweet-potato": "plants", "uk-pasta": "plants", "uk-sourdough": "plants", "uk-almonds": "plants", "uk-quinoa": "plants",
  "uk-lentils": "plants", "uk-tofu": "plants", "uk-heinz-beans": "plants", "uk-huel-rtd": "plants",
};
const TAGS = ["meat", "fish", "egg-or-dairy", "plants"];

/** Main's meal ideas before this change (8b20263), kept here to prove the five diets see exactly what they saw. */
function mainMealIdeas(response, diet, count = 6) {
  const ALL = ["omnivore", "pescatarian", "vegetarian", "vegan", "halal"];
  const NOT_VEGAN = ALL.filter((d) => d !== "vegan");
  const FISHY = ["omnivore", "pescatarian", "halal"];
  const MEATY = ["omnivore"];
  const ideas = [
    ["uk-chicken-rice-bowl", MEATY], ["uk-beef-mince", MEATY], ["uk-sirloin", MEATY], ["uk-tesco-chick-bacon", MEATY], ["uk-pret-baguette", MEATY],
    ["uk-salmon", FISHY], ["uk-tuna", FISHY], ["uk-pret-salmon-bowl", FISHY],
    ["uk-eggs", NOT_VEGAN], ["uk-greek-yogurt", NOT_VEGAN], ["uk-cottage-cheese", NOT_VEGAN], ["uk-pret-egg-pot", NOT_VEGAN], ["uk-pret-porridge", NOT_VEGAN],
    ["uk-white-potato", ALL], ["uk-sweet-potato", ALL], ["uk-pasta", ALL], ["uk-sourdough", ALL], ["uk-almonds", ALL], ["uk-quinoa", ALL],
    ["uk-lentils", ALL], ["uk-tofu", ALL], ["uk-heinz-beans", ALL], ["uk-huel-rtd", ALL],
  ];
  const per = (f) => nutrientsForItem(f, "serving", 1);
  const filling = (f) => { const n = per(f); return (n.protein + n.fibre * 2) / Math.max(50, n.kcal); };
  const foods = ideas.flatMap(([id, diets]) => { const f = diets.includes(diet) ? ukFoodById(id) : undefined; return f ? [f] : []; });
  if (response === "hard-gain") return { title: t("fuel:mealIdeas.ideasHigherInCalories"), foods: foods.sort((a, b) => per(b).kcal - per(a).kcal).slice(0, count) };
  if (response === "easy-gain") return { title: t("fuel:mealIdeas.ideasHighInProteinAnd"), foods: foods.sort((a, b) => filling(b) - filling(a)).slice(0, count) };
  return { title: t("fuel:mealIdeas.ideas"), foods: foods.slice(0, count) };
}

describe("the choices", () => {
  test("are the five diets the database takes, in the same order as DIETS", () => {
    expect(DIET_IDS).toEqual(["omnivore", "pescatarian", "vegetarian", "vegan", "halal"]);
    expect(dietChoices().map((d) => d.id)).toEqual(DIETS.map((d) => d.id));
  });

  test("each has the plan's name and one plain line", () => {
    for (const d of dietChoices()) {
      expect(d.label).toBe(DIETS.find((x) => x.id === d.id).label);
      expect(d.detail.length).toBeGreaterThan(5);
      expect(d.detail.length).toBeLessThanOrEqual(64);
      expect(d.detail).not.toMatch(/omnivor|pescatar|plant-based/i);
    }
    expect(dietChoices().find((d) => d.id === "vegetarian").detail).toBe("No meat or fish");
    expect(dietChoices().find((d) => d.id === "halal").detail).toBe("Ideas leave out meat, as we can’t check it’s halal");
  });

  test("take no age: under 18s get the same five, word for word", () => {
    // dietChoices has no parameters at all, so nothing can make it differ by age.
    expect(dietChoices.length).toBe(0);
    expect(dietChoices()).toEqual(dietChoices());
  });

  test("words never claim food is safe or suitable, never praise a diet, and say nothing about weight", () => {
    expect(allWords).not.toMatch(/\bsafe|suitable|free from|allergen-free|healthy|healthier|ideal|best|better|clean eating/i);
    expect(allWords).not.toMatch(/weight|\blose\b|\bloss\b|\bcut|cutting|restrict|deficit|calorie|slim|\blean/i);
    expect(allWords).not.toMatch(/—|!/);
    expect(allWords).not.toMatch(/[A-Za-z]'[A-Za-z]/);
  });

  test("the line under the list sends diets not listed to the closest, and allergies to the label", () => {
    expect(dietNotListedLine()).toBe("Not listed? Pick the closest. This doesn’t cover allergies, so always check the label.");
  });
});

describe("Not set", () => {
  test("a member who never chose sees Not set, not the default's name", () => {
    for (const raw of [null, undefined, "", "keto"]) {
      expect(savedDiet(raw)).toBeNull();
      expect(dietRowValue(raw)).toBe("Not set");
      expect(effectiveDiet(raw)).toBe("omnivore");
      expect(dietFooter(raw)).toMatch(/meat and fish/);
    }
  });

  test("once chosen, the row shows the choice and the footer goes", () => {
    for (const id of DIET_IDS) {
      expect(dietRowValue(id)).toBe(DIETS.find((d) => d.id === id).label);
      expect(effectiveDiet(id)).toBe(id);
      expect(dietFooter(id)).toBeNull();
    }
  });

  test("“Not set” behaves as omnivore everywhere the diet is read, so the default is honest", () => {
    expect(userProfileFromRow({ diet: null }).diet).toBe(effectiveDiet(null));
    expect(mealIdeas(null, effectiveDiet(null), 99).foods).toEqual(mealIdeas(null, "omnivore", 99).foods);
  });
});

describe("the reason, and members who see no ideas yet", () => {
  test("ideas show only once How your body responds is answered, and not with Not sure", () => {
    for (const r of ["hard-gain", "easy-gain", "between"]) {
      expect(mealIdeasShown(r)).toBe(true);
      expect(dietIdeasHint(r)).toBeNull();
    }
    for (const r of ["not-sure", null, undefined, ""]) {
      expect(mealIdeasShown(r)).toBe(false);
      expect(dietIdeasHint(r)).toBe("Ideas show in Log food once you answer How your body responds.");
    }
    expect(words.reason).toBe("Ideas in Log food follow your diet. Search still shows every food.");
  });

  test("the line under the ideas in Log food names the diet, or invites a first choice", () => {
    expect(dietIdeasLink("vegan")).toEqual({ text: "Ideas for your diet: Vegan.", action: "Change" });
    // With no diet set the ideas include meat and fish, so the line says so.
    expect(dietIdeasLink(null)).toEqual({ text: "These ideas include meat and fish.", action: "Set your diet" });
  });
});

describe("the picker's saves", () => {
  const VALUES = ["vegan", "halal", "omnivore"];

  /**
   * Plays every interleaving of the taps with the server's answers (each save succeeds or fails) and checks the end.
   * The server takes requests in the order they are sent and answers them in that order, as the rule sends one at a
   * time. Returns how many endings were checked.
   */
  function explore(start, taps) {
    let endings = 0;
    // `last` is the last thing that happened: a tap, a success or a failure, and the row it was for.
    const walk = (s, server, left, request, last, shownFailures) => {
      // A request was just started: note which value it carries.
      const sending = s.inFlight !== null && (request === null || request.id !== s.sent) ? { id: s.sent, diet: s.inFlight } : request;
      const options = [];
      if (left.length) options.push("tap");
      if (s.inFlight !== null) options.push("ok", "fail");
      if (!options.length) {
        endings++;
        expect(s.queued).toBeNull();
        expect(s.confirmed).toBe(server);
        expect(s.shown).toBe(server);
        // Each failure shown is said once.
        expect(s.failures).toBe(shownFailures);
        if (s.failedDiet !== null) {
          // A row is marked only if the last thing that happened was that row's save failing.
          expect(last).toEqual({ kind: "fail", diet: s.failedDiet });
          expect(s.failedDiet).toBe(taps[taps.length - 1]);
          expect(s.failedDiet).not.toBe(s.shown);
        } else {
          // The latest tap counts: with no failure marked, the screen and the server hold it.
          expect(s.shown).toBe(taps[taps.length - 1]);
        }
        return;
      }
      for (const o of options) {
        if (o === "tap") walk(dietSaveStep(s, { type: "tap", diet: left[0] }), server, left.slice(1), sending, { kind: "tap", diet: left[0] }, shownFailures);
        if (o === "ok") walk(dietSaveStep(s, { type: "saved", request: sending.id, diet: sending.diet }), sending.diet, left, null, { kind: "ok", diet: sending.diet }, shownFailures);
        if (o === "fail") {
          const next = dietSaveStep(s, { type: "failed", request: sending.id });
          walk(next, server, left, null, { kind: "fail", diet: sending.diet }, shownFailures + (next.failedDiet !== null ? 1 : 0));
        }
      }
    };
    walk(dietSaveStart(start), start, taps, null, null, 0);
    return endings;
  }

  test("every interleaving of one, two and three taps, each save passing or failing, ends with the screen equal to the server", () => {
    let endings = 0;
    const seqs = [];
    for (const a of VALUES) {
      seqs.push([a]);
      for (const b of VALUES) {
        seqs.push([a, b]);
        for (const c of VALUES) seqs.push([a, b, c]);
      }
    }
    for (const start of [null, "vegan"]) for (const taps of seqs) endings += explore(start, taps);
    expect(endings).toBeGreaterThan(1000);
  });

  test("a late failure after a newer tap never rolls back over it", () => {
    let s = dietSaveStart(null);
    s = dietSaveStep(s, { type: "tap", diet: "vegan" }); // request 1 on its way
    s = dietSaveStep(s, { type: "tap", diet: "halal" }); // waits
    expect(s).toMatchObject({ shown: "halal", inFlight: "vegan", queued: "halal", sent: 1 });
    s = dietSaveStep(s, { type: "failed", request: 1 }); // vegan failed: halal is sent, no error
    expect(s).toMatchObject({ shown: "halal", inFlight: "halal", queued: null, sent: 2, failedDiet: null, failures: 0 });
    s = dietSaveStep(s, { type: "saved", request: 2, diet: "halal" });
    expect(s).toMatchObject({ confirmed: "halal", shown: "halal", inFlight: null, failedDiet: null });
  });

  test("a failure with nothing newer puts back what the server holds, marks that row, and counts once", () => {
    let s = dietSaveStart("vegan");
    s = dietSaveStep(s, { type: "tap", diet: "halal" });
    s = dietSaveStep(s, { type: "failed", request: 1 });
    expect(s).toMatchObject({ confirmed: "vegan", shown: "vegan", failedDiet: "halal", failures: 1 });
    // An answer to an old request, or a repeat, changes nothing.
    expect(dietSaveStep(s, { type: "failed", request: 1 })).toBe(s);
    expect(dietSaveStep(s, { type: "saved", request: 1, diet: "halal" })).toBe(s);
    // The next tap, on any row, clears the mark.
    expect(dietSaveStep(s, { type: "tap", diet: "omnivore" }).failedDiet).toBeNull();
    expect(dietSaveStep(s, { type: "tap", diet: "halal" }).failedDiet).toBeNull();
    // A later save succeeding clears it too.
    const again = dietSaveStep(dietSaveStep(s, { type: "tap", diet: "omnivore" }), { type: "saved", request: 2, diet: "omnivore" });
    expect(again).toMatchObject({ confirmed: "omnivore", shown: "omnivore", failedDiet: null, failures: 1 });
  });

  test("no failure shows after the member taps back to the saved value", () => {
    let s = dietSaveStart("vegan");
    s = dietSaveStep(s, { type: "tap", diet: "halal" }); // on its way
    s = dietSaveStep(s, { type: "tap", diet: "vegan" }); // back to what the server holds
    s = dietSaveStep(s, { type: "failed", request: 1 });
    expect(s).toMatchObject({ confirmed: "vegan", shown: "vegan", inFlight: null, queued: null, failedDiet: null, failures: 0 });
  });

  test("a success shows what the server holds afterwards, so a later reply from a picker that has gone cannot leave it wrong", () => {
    // The member left while save A (halal) was on its way, came back and tapped vegan. A landed after it: the account
    // now holds halal, and the read-back says so.
    let s = dietSaveStart(null);
    s = dietSaveStep(s, { type: "tap", diet: "vegan" });
    s = dietSaveStep(s, { type: "saved", request: 1, diet: "halal" });
    expect(s).toMatchObject({ confirmed: "halal", shown: "halal", inFlight: null, failedDiet: null });
    // With a newer tap waiting, that tap is still sent, and the list keeps showing it.
    let q = dietSaveStep(dietSaveStep(dietSaveStart(null), { type: "tap", diet: "vegan" }), { type: "tap", diet: "omnivore" });
    q = dietSaveStep(q, { type: "saved", request: 1, diet: "halal" });
    expect(q).toMatchObject({ confirmed: "halal", shown: "omnivore", inFlight: "omnivore", sent: 2 });
  });

  test("a load showing the account holds the value that seemed to fail clears the mark", () => {
    let s = dietSaveStep(dietSaveStep(dietSaveStart("vegan"), { type: "tap", diet: "halal" }), { type: "failed", request: 1 });
    expect(s.failedDiet).toBe("halal");
    s = dietSaveStep(s, { type: "loaded", diet: "halal" });
    expect(s).toMatchObject({ confirmed: "halal", shown: "halal", failedDiet: null });
  });

  test("a tap on the marked choice does nothing; choosing Omnivore from Not set does save", () => {
    const s = dietSaveStart("vegan");
    expect(dietSaveStep(s, { type: "tap", diet: "vegan" })).toBe(s);
    expect(dietSaveStep(dietSaveStart(null), { type: "tap", diet: "omnivore" })).toMatchObject({ inFlight: "omnivore", sent: 1 });
  });

  test("a failed save is said on the row that was tapped, with the row's own name first", () => {
    expect(dietNotSaved("vegan")).toEqual({
      line: "Not saved. Check your connection and try again.",
      label: "Vegan, not saved. Check your connection and try again.",
      announce: "Couldn’t save your diet. Check your connection and try again.",
    });
  });

  test("a fresh load from the account is taken only while nothing is being saved", () => {
    const idle = dietSaveStart(null);
    expect(dietSaveStep(idle, { type: "loaded", diet: "vegan" })).toMatchObject({ confirmed: "vegan", shown: "vegan" });
    const busy = dietSaveStep(idle, { type: "tap", diet: "halal" });
    expect(dietSaveStep(busy, { type: "loaded", diet: "vegan" })).toBe(busy);
  });
});

describe("meal ideas, for every diet", () => {
  test("every idea has a known tag, and the tag the test expects for it", () => {
    expect(IDEAS.map(([id]) => id).sort()).toEqual(Object.keys(EXPECTED_TAGS).sort());
    for (const [id, has] of IDEAS) {
      expect(TAGS).toContain(has);
      expect([id, has]).toEqual([id, EXPECTED_TAGS[id]]);
      expect(ukFoodById(id)).toBeDefined();
    }
  });

  test("the diet rule: which tags each diet takes", () => {
    expect(DIET_TAKES).toEqual({
      omnivore: ["meat", "fish", "egg-or-dairy", "plants"],
      pescatarian: ["fish", "egg-or-dairy", "plants"],
      vegetarian: ["egg-or-dairy", "plants"],
      vegan: ["plants"],
      halal: ["fish", "egg-or-dairy", "plants"],
    });
  });

  test("never an idea outside the diet, by the rule and by the food's name", () => {
    for (const diet of DIET_IDS) {
      for (const r of RESPONSES) {
        const foods = mealIdeas(r, diet, 99).foods;
        for (const f of foods) expect(DIET_TAKES[diet]).toContain(EXPECTED_TAGS[f.id]);
        const names = foods.map((f) => `${f.name} ${f.brand ?? ""}`).join(" | ");
        if (diet !== "omnivore") expect(names).not.toMatch(MEAT);
        if (diet === "vegetarian" || diet === "vegan") expect(names).not.toMatch(FISH);
        if (diet === "vegan") expect(names).not.toMatch(ANIMAL);
      }
    }
  });

  test("names agree with tags: anything that reads as meat, fish or animal is filed so", () => {
    for (const [id, has] of IDEAS) {
      const name = ukFoodById(id).name;
      if (MEAT.test(name)) expect(has).toBe("meat");
      if (FISH.test(name)) expect(["meat", "fish"]).toContain(has);
      if (has === "plants") expect(name).not.toMatch(new RegExp(`${MEAT.source}|${FISH.source}|${ANIMAL.source}`, "i"));
    }
  });

  test("halal shows fish but never meat, as we cannot check it is halal", () => {
    expect(DIET_TAKES.halal).not.toContain("meat");
    expect(mealIdeas(null, "halal", 99).foods.map((f) => f.name).join()).toMatch(FISH);
  });

  test("never an empty list without a line that says what to do", () => {
    for (const diet of DIET_IDS) {
      for (const r of RESPONSES) {
        const ideas = mealIdeas(r, diet);
        expect(ideas.foods.length).toBeGreaterThanOrEqual(4);
        expect(ideas.empty).toBeUndefined();
      }
    }
    const saved = DIET_TAKES.vegan;
    DIET_TAKES.vegan = [];
    try {
      const none = mealIdeas(null, "vegan");
      expect(none.foods).toEqual([]);
      expect(none.empty).toMatch(/Search for any food/);
    } finally {
      DIET_TAKES.vegan = saved;
    }
  });

  test("for the five diets, exactly what main showed: title, foods and order, every response and count", () => {
    let cases = 0;
    for (const diet of DIET_IDS) {
      for (const r of RESPONSES) {
        for (const count of [undefined, ...Array.from({ length: 13 }, (_, i) => i)]) {
          const now = mealIdeas(r, diet, count);
          const before = mainMealIdeas(r, diet, count);
          expect(now.title).toBe(before.title);
          expect(now.foods.map((f) => f.id)).toEqual(before.foods.map((f) => f.id));
          expect(now.empty).toBeUndefined();
          cases++;
        }
      }
    }
    expect(cases).toBe(5 * 6 * 14);
  });

  test("a diet outside the five (unreachable: the app maps null to omnivore, the enum refuses others) falls back to omnivore", () => {
    for (const raw of [null, undefined, "keto"]) expect(mealIdeas(null, raw, 99).foods).toEqual(mealIdeas(null, "omnivore", 99).foods);
    // Main returned no ideas for these; no member can reach them (log/food.tsx passes userProfileFromRow(...).diet).
    expect(mainMealIdeas(null, null, 99).foods).toEqual([]);
  });
});

describe("readers that ignore the diet today", () => {
  test("targets are the same for every diet", () => {
    const base = computeTargets(JAKE_PROFILE, 30, true);
    for (const diet of DIET_IDS) {
      expect(computeTargets({ ...JAKE_PROFILE, diet }, 30, true)).toEqual(base);
      expect(computeTargets({ ...JAKE_PROFILE, diet }, 16, false)).toEqual(computeTargets(JAKE_PROFILE, 16, false));
    }
  });

  test("the replay carries the diet but scores nothing from it", () => {
    const rows = (diet) => ({
      profile: { sex: "male", height_cm: 180, weight_kg: 80, diet, goal: "build", training_days: 3, date_of_birth: "1994-01-01" },
      foods: [
        { id: "a", logged_on: "2026-12-18", meal: "lunch", kind: "food", protein: "70", qty: "1", kcal: 900, created_at: "2026-12-18T12:00:00Z" },
        { id: "b", logged_on: "2026-12-19", meal: "dinner", kind: "food", protein: "150", qty: "1", kcal: 2400, created_at: "2026-12-19T19:00:00Z" },
      ],
      water: [{ id: "w", logged_on: "2026-12-19", amount_ml: 3000, created_at: "2026-12-19T10:00:00Z" }],
      workouts: [{ id: "k", performed_on: "2026-12-19", prs: ["x"], volume_kg: "5000", created_at: "2026-12-19T08:00:00Z" }],
    });
    const now = Date.UTC(2026, 11, 20, 10);
    const base = replayGame(replayInputFromRows(rows(null), now));
    for (const diet of DIET_IDS) {
      expect(replayInputFromRows(rows(diet), now).profile.diet).toBe(diet);
      expect(replayGame(replayInputFromRows(rows(diet), now))).toEqual(base);
    }
  });

  test("the coach context has no diet line, and the coach function never passes one", () => {
    const text = coachContext({ age: 30, goal: "build", experience: null, equipment: null, trainingDays: 3, targets: null, plan: null, days: [], body: null, hideNumbers: false }, { nutrition: true, training: true });
    expect(text).not.toMatch(/vegan|vegetarian|pescatarian|halal|omnivore|diet/i);
    const coach = readFileSync(new URL("../../../supabase/functions/coach/index.ts", import.meta.url), "utf8");
    const call = coach.slice(coach.indexOf("coachContext({"), coach.indexOf("needs)", coach.indexOf("coachContext({")));
    expect(call.length).toBeGreaterThan(20);
    expect(call).not.toMatch(/diet/);
  });
});
