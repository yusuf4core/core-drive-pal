// Fixes from the end-of-day first-time-member run (25 December 2026): food search puts the food searched for first,
// Describe a meal speaks in its own voice when it cannot answer and counts AI uses in plain words, food search points
// a meal of several words to Describe a meal, and a body chart waits for a second reading.
import { describe, expect, it } from "bun:test";
import { addLateResults, foodNameRank, headWord, rankFoodsByName, sameWord, searchLocalFoods, searchWords, UK_FOODS } from "../src/foods.ts";
import { aiUsesLeftText, describeFromSearch, describeKeepsRefusal, describeRefusalText, describeSearchStep, describedSearchParams, describeSubtitle, describeUnavailableText, openedFrom, quickAddStartName, readDescribeReply } from "../src/ai-logging.ts";
import { t } from "../src/i18n.ts";
import { metricNote, TREND_CHART_MIN, trendChartView } from "../src/body-metrics.ts";
import { AI_DAILY_CAP, capReachedText, usesLeftText } from "../src/coach.ts";

const names = (items) => items.map((f) => f.name);
const KINDS = ["meal", "photo", "workout"];
const CODES = ["cap", "slow", "consent", "unavailable", "words", "empty", "too-long"];
// A line that is a language key, not words: "aiLog.usesLeft", "coach:describe.mealSubtitle" and the like.
const rawKey = (line) => !line.trim() || /^[\w-]+(:[\w.-]+)?$/.test(line.trim()) || /\w\.\w/.test(line);
const food = (name, brand) => ({ name, ...(brand ? { brand } : {}) });

describe("food search ranks the food searched for first", () => {
  it("puts eggs above Greggs for “egg”", () => {
    // The catalogue's own order, A to Z, as the screen got it on main: Greggs items matched “egg” on the brand.
    const catalogue = [
      food("Bacon Breakfast Roll", "Greggs"),
      food("Chicken Bake", "Greggs"),
      food("Egg & Cress Sandwich", "Tesco"),
      food("Free Range Egg & Spinach Pot", "Pret A Manger"),
      food("Free Range Eggs, whole", "UK Staple"),
      food("Liquid Egg Whites", "Two Chicks"),
      food("Sausage Roll", "Greggs"),
      food("Steak Bake", "Greggs"),
    ];
    expect(names(rankFoodsByName("egg", catalogue))).toEqual([
      "Free Range Eggs, whole",
      "Egg & Cress Sandwich",
      "Free Range Egg & Spinach Pot",
      "Liquid Egg Whites",
      "Bacon Breakfast Roll",
      "Chicken Bake",
      "Sausage Roll",
      "Steak Bake",
    ]);
  });

  it("matches singular and plural both ways", () => {
    expect(sameWord("egg", "eggs")).toBe(true);
    expect(sameWord("eggs", "egg")).toBe(true);
    expect(sameWord("tomato", "tomatoes")).toBe(true);
    expect(sameWord("egg", "eggnog")).toBe(false);
    expect(foodNameRank("egg", "Free Range Eggs, whole")).toBe(0);
    expect(foodNameRank("eggs", "Egg & Cress Sandwich")).toBe(1);
    expect(foodNameRank("eggs", "Free Range Egg & Spinach Pot")).toBe(2);
  });

  it("ranks the food itself, then a name that starts with the word, then a whole word, then part of a word, then a brand alone", () => {
    expect(foodNameRank("chicken", "Roast Chicken")).toBe(0);
    expect(foodNameRank("chicken", "Chicken Breast")).toBe(1);
    expect(foodNameRank("chicken", "Roast Chicken Thighs")).toBe(2);
    expect(foodNameRank("egg", "Eggnog")).toBe(3);
    expect(foodNameRank("egg", "Bacon Breakfast Roll")).toBe(4);
    expect(names(rankFoodsByName("chicken", [food("Roast Chicken Thighs"), food("Chickpeas"), food("Chicken Breast"), food("Roast Chicken")]))).toEqual(["Roast Chicken", "Chicken Breast", "Roast Chicken Thighs", "Chickpeas"]);
  });

  it("finds the word a name is about: the last before any comma or bracket", () => {
    expect(headWord("Free Range Eggs, whole")).toBe("eggs");
    expect(headWord("Egg & Cress Sandwich")).toBe("sandwich");
    expect(headWord("Baked Beans (in tomato sauce)")).toBe("beans");
    expect(headWord(", odd")).toBe("odd");
    expect(headWord("")).toBeUndefined();
    // The eggs themselves before dishes made with them; plain words only, never the brand.
    expect(names(rankFoodsByName("egg", [food("Egg Fried Rice"), food("Boiled Egg"), food("Egg & Cress Sandwich"), food("Eggs, free range, large")]))).toEqual(["Boiled Egg", "Eggs, free range, large", "Egg Fried Rice", "Egg & Cress Sandwich"]);
  });

  it("needs every word searched for, in any order", () => {
    expect(foodNameRank("rice basmati", "Basmati Rice, cooked")).toBe(2);
    expect(foodNameRank("basmati rice", "Basmati Rice, cooked")).toBe(0);
    expect(foodNameRank("chicken breast", "Chicken Breast Sandwich")).toBe(1);
    expect(foodNameRank("brown rice", "Basmati Rice, cooked")).toBe(4);
  });

  it("keeps the order it was given within a rank", () => {
    const given = [food("Scrambled Eggs"), food("Boiled Egg"), food("Poached Eggs")];
    expect(names(rankFoodsByName("egg", given))).toEqual(["Scrambled Eggs", "Boiled Egg", "Poached Eggs"]);
    expect(rankFoodsByName("egg", [])).toEqual([]);
  });

  it("reads names without accents, case or punctuation", () => {
    expect(searchWords("Crème Fraîche, half-fat")).toEqual(["creme", "fraiche", "half", "fat"]);
    expect(foodNameRank("CREME", "Crème Fraîche")).toBe(1);
    expect(foodNameRank("fraiche", "Crème Fraîche")).toBe(0);
    expect(foodNameRank("  ", "Anything")).toBe(4);
  });

  it("the offline list finds eggs first too", () => {
    const found = searchLocalFoods("egg");
    expect(found.length).toBeGreaterThan(1);
    // Every food with “egg” in its name comes before any that matched on the brand alone.
    const named = found.map((f) => /egg/i.test(f.name));
    expect(named).toEqual([...named].sort((a, b) => Number(b) - Number(a)));
    expect(named[0]).toBe(true);
    expect(found.some((f) => f.id === "uk-eggs")).toBe(true);
    expect(searchLocalFoods("").length).toBe(Math.min(16, UK_FOODS.length));
  });
});

describe("Describe a meal says what it is", () => {
  it("names the shared daily allowance as the coach's limit line does", () => {
    expect(aiUsesLeftText(9)).toBe("9 coach messages left today. Each meal you describe uses one.");
    expect(aiUsesLeftText(1)).toBe("1 coach message left today. Each meal you describe uses one.");
    expect(aiUsesLeftText(0, "meal")).toBe("0 coach messages left today. Each meal you describe uses one.");
    expect(aiUsesLeftText(1, "photo")).toBe("1 coach message left today. Each photo you add uses one.");
    expect(aiUsesLeftText(5, "workout")).toBe("5 coach messages left today. Each workout you describe uses one.");
    // One allowance across coach, describe and photo, under one name: the coach's own limit line says “coach messages”.
    expect(capReachedText("00:00")).toContain(`${AI_DAILY_CAP} coach messages`);
    expect(usesLeftText(9)).toBe("9 messages left today");
    for (const kind of KINDS) for (const n of [0, 1, 9]) expect(aiUsesLeftText(n, kind)).not.toMatch(/\bAI uses?\b|upgrade|plus/i);
  });

  it("says a meal could not be read, in the meal's voice, when the model cannot answer", () => {
    const line = describeUnavailableText("meal");
    expect(line).toBe("We couldn’t read that meal just now. Try again, or search for it instead.");
    expect(line).not.toMatch(/coach/i);
    expect(describeUnavailableText("photo")).toMatch(/photo/);
    expect(describeUnavailableText("workout")).toMatch(/workout.*log it yourself/);
    for (const kind of KINDS) {
      expect(describeKeepsRefusal("unavailable", kind)).toBe(false);
      expect(describeKeepsRefusal(null, kind)).toBe(false);
      expect(describeKeepsRefusal(undefined, kind)).toBe(false);
    }
  });

  it("says the use did not count when the coach function gave it back", () => {
    expect(describeUnavailableText("meal", true)).toBe("We couldn’t read that meal just now. It didn’t count. Try again, or search for it instead.");
    expect(describeUnavailableText("photo", true)).toMatch(/photo.*It didn’t count/);
    expect(describeUnavailableText("workout", true)).toMatch(/workout.*It didn’t count/);
    // Only "unavailable" gives the use back; a network failure may have spent it, so it says nothing either way.
    expect(describeRefusalText("unavailable", "meal", "The coach can’t answer right now.")).toBe(describeUnavailableText("meal", true));
    expect(describeRefusalText(null, "meal", null)).toBe(describeUnavailableText("meal"));
    expect(describeRefusalText(null, "meal", null)).not.toMatch(/count/);
  });

  it("never says “Write something first.” when words were sent", () => {
    // The screen only sends words it has, so an “empty” refusal on words means the server could not read them.
    expect(describeKeepsRefusal("empty", "meal")).toBe(false);
    expect(describeKeepsRefusal("empty", "workout")).toBe(false);
    expect(describeRefusalText("empty", "meal", "Write something first.")).toBe(describeUnavailableText("meal"));
    expect(describeRefusalText("empty", "workout", "Write something first.")).toBe(describeUnavailableText("workout"));
  });

  it("keeps the server's words for a photo it cannot read: the same photo would fail again", () => {
    const server = "That photo couldn’t be read. Try another.";
    expect(describeKeepsRefusal("empty", "photo")).toBe(true);
    expect(describeRefusalText("empty", "photo", server)).toBe(server);
  });

  it("shows the coach function's own explanation for a refusal it chose, on every step", () => {
    for (const kind of KINDS) {
      for (const code of ["cap", "slow", "consent", "words", "too-long"]) {
        expect([kind, code, describeKeepsRefusal(code, kind)]).toEqual([kind, code, true]);
        expect(describeRefusalText(code, kind, "Server words.")).toBe("Server words.");
        // With no words from the server, the step's own line, never a blank toast.
        expect(describeRefusalText(code, kind, "  ")).toBe(describeUnavailableText(kind));
      }
    }
  });

  it("every refusal, on every step, is a sentence and never a raw key", () => {
    for (const kind of KINDS) {
      for (const code of [...CODES, null, undefined, "something-new"]) {
        const line = describeRefusalText(code, kind, null);
        expect([kind, code, rawKey(line)]).toEqual([kind, code, false]);
      }
    }
  });

  it("words carry no em dash, no straight quote and no upgrade", () => {
    const lines = [...KINDS.map((k) => aiUsesLeftText(3, k)), ...KINDS.flatMap((k) => [describeUnavailableText(k), describeUnavailableText(k, true), describeSubtitle(k, null)])];
    for (const line of lines) expect(line).not.toMatch(/[—'"]|upgrade|plus/i);
  });
});

describe("food search points a meal to Describe a meal", () => {
  const base = { results: 0, searching: false, describeOn: true, online: true, from: null };
  it("only for several words that found nothing, once the search is done", () => {
    expect(describeFromSearch({ ...base, query: "Two eggs on toast" })).toBe(true);
    expect(describeFromSearch({ ...base, query: "  chicken   rice " })).toBe(true);
    expect(describeFromSearch({ ...base, query: "zorblax" })).toBe(false);
    expect(describeFromSearch({ ...base, query: "Two eggs on toast", results: 1 })).toBe(false);
    expect(describeFromSearch({ ...base, query: "Two eggs on toast", searching: true })).toBe(false);
  });

  it("never with Describe a meal switched off", () => {
    expect(describeFromSearch({ ...base, query: "Two eggs on toast", describeOn: false })).toBe(false);
  });

  it("never offline: Describe a meal cannot answer without the back end", () => {
    expect(describeFromSearch({ ...base, query: "Two eggs on toast", online: false })).toBe(false);
  });

  it("never when the search was opened from Describe a meal, so the two cannot send the member round for ever", () => {
    expect(describeFromSearch({ ...base, query: "zoblax stew", from: "describe" })).toBe(false);
    expect(describeFromSearch({ ...base, query: "zoblax stew", from: null })).toBe(true);
  });

  it("reads where a sheet was opened from, and nothing else", () => {
    expect(openedFrom("describe")).toBe("describe");
    expect(openedFrom("search")).toBe("search");
    for (const v of [undefined, null, "", "Describe", ["describe"], 1]) expect(openedFrom(v)).toBeNull();
  });

  it("Search on Describe goes back to the search that opened it, else opens one", () => {
    expect(describeSearchStep("search")).toBe("back");
    expect(describeSearchStep(null)).toBe("open");
    expect(describeSearchStep("describe")).toBe("open");
  });

  // Press the offer or Search each time, as the screens do. Describe finds what it can of the meal searched for and
  // leaves one food unmatched ("zoblax stew"); on "back", the search below is left as describedSearchParams says.
  const UNMATCHED = "zoblax stew";
  const MEAL = "two eggs on toast and zoblax stew";
  const pressRound = (start, markOnBack) => {
    const stack = [{ ...start }];
    let describes = 0;
    for (let i = 0; i < 12; i++) {
      const top = stack.at(-1);
      if (top.sheet === "food") {
        if (!describeFromSearch({ ...base, query: top.q, from: top.from })) break;
        stack.push({ sheet: "describe", from: "search" });
      } else {
        describes++; // Find: one use spent, one food not matched.
        if (describeSearchStep(top.from) === "back") {
          stack.pop();
          if (markOnBack) Object.assign(stack.at(-1), describedSearchParams(UNMATCHED));
        } else stack.push({ sheet: "food", from: "describe", q: UNMATCHED });
      }
    }
    return { stack, describes };
  };

  it("pressing on round the two sheets never holds more than one of each, and spends at most one use", () => {
    // From either start: + Log's food search, or + Log's Describe a meal.
    for (const start of [{ sheet: "food", from: null, q: MEAL }, { sheet: "describe", from: null }]) {
      const { stack, describes } = pressRound(start, true);
      expect(stack.filter((x) => x.sheet === "food").length).toBeLessThanOrEqual(1);
      expect(stack.filter((x) => x.sheet === "describe").length).toBeLessThanOrEqual(1);
      expect(describes).toBe(1);
    }
  });

  it("going back from Describe to the search that opened it: a search for the unmatched food, offering Quick add", () => {
    const { stack } = pressRound({ sheet: "food", from: null, q: MEAL }, true);
    // Not the whole meal first typed: the one food Describe could not find, so Quick add starts with its name.
    expect(stack).toEqual([{ sheet: "food", from: "describe", q: "zoblax stew" }]);
    expect(describeFromSearch({ ...base, query: stack[0].q, from: stack[0].from })).toBe(false);
    // Without the mark, round 2's gap: every go round spent another use.
    expect(pressRound({ sheet: "food", from: null, q: MEAL }, false).describes).toBeGreaterThan(1);
  });

  it("leaves the search below marked as described, searching for the food's own name", () => {
    expect(describedSearchParams("Zoblax stew")).toEqual({ from: "describe", q: "Zoblax stew" });
    expect(describedSearchParams("  zoblax stew ")).toEqual({ from: "describe", q: "zoblax stew" });
  });

  it("Quick add then starts with that food's name, not the whole meal", () => {
    const { stack } = pressRound({ sheet: "food", from: null, q: MEAL }, true);
    expect(quickAddStartName(stack[0].q)).toBe("Zoblax stew");
    expect(quickAddStartName("  Half Peri-Peri Chicken ")).toBe("Half Peri-Peri Chicken");
    expect(quickAddStartName("éclair")).toBe("Éclair");
    expect(quickAddStartName("   ")).toBe("");
  });
});

describe("late search results never move a row already shown", () => {
  it("adds Open Food Facts under ours, ranked among themselves", () => {
    const ours = [food("Free Range Egg & Spinach Pot"), food("Liquid Egg Whites")];
    const late = [food("Gregg’s Pasty"), food("Eggs"), food("Liquid Egg Whites"), food("Egg Mayo Sandwich")];
    expect(names(addLateResults("egg", ours, late))).toEqual(["Free Range Egg & Spinach Pot", "Liquid Egg Whites", "Eggs", "Egg Mayo Sandwich", "Gregg’s Pasty"]);
  });

  it("adds nothing twice and keeps ours when nothing comes in", () => {
    const ours = [food("Eggs")];
    expect(names(addLateResults("egg", ours, []))).toEqual(["Eggs"]);
    expect(names(addLateResults("egg", ours, [food("EGGS"), food("eggs")]))).toEqual(["Eggs"]);
    expect(names(addLateResults("egg", [], [food("Egg Mayo Sandwich"), food("Eggs")]))).toEqual(["Eggs", "Egg Mayo Sandwich"]);
  });
});

describe("a Describe answer, whatever its shape", () => {
  const eating = "It sounds like food might feel hard right now. You don’t have to go through it alone.";
  it("a support reply keeps the server's message exactly, with its kind, and no uses line", () => {
    expect(readDescribeReply({ ok: true, items: [], support: "eating", message: eating })).toEqual({ left: null, support: { kind: "eating", message: eating }, note: null });
    expect(readDescribeReply({ items: [], support: "self-harm", message: "Words." }).support).toEqual({ kind: "self-harm", message: "Words." });
    expect(readDescribeReply({ items: [], support: "self-harm" }).support).toEqual({ kind: "self-harm", message: null });
  });

  it("only a number is a uses count", () => {
    expect(readDescribeReply({ items: [], left: 7 }).left).toBe(7);
    expect(readDescribeReply({ items: [], left: 0 }).left).toBe(0);
    for (const left of [undefined, null, "7", Number.NaN, Infinity]) expect(readDescribeReply({ items: [], left }).left).toBeNull();
    expect(readDescribeReply({ items: [], left: -2 }).left).toBe(0);
  });

  it("a message with no support kind is a note, as on main", () => {
    expect(readDescribeReply({ items: [], left: 3, message: "Only the lifts were found." })).toEqual({ left: 3, support: null, note: "Only the lifts were found." });
    expect(readDescribeReply({ items: [], left: 3, support: "other", message: "x" }).support).toBeNull();
  });

  it("no raw key can render for any shape of reply, on any step", () => {
    const shapes = [
      { ok: true, items: [{ said: "egg" }], left: 9 },
      { ok: true, items: [], left: 0 },
      { ok: true, items: [] },
      { ok: true, items: [], support: "eating", message: eating },
      { ok: true, items: [], support: "self-harm", message: "Words." },
      {},
    ];
    for (const kind of KINDS) {
      for (const shape of shapes) {
        const line = describeSubtitle(kind, readDescribeReply(shape).left);
        expect([kind, shape, rawKey(line)]).toEqual([kind, shape, false]);
      }
    }
    expect(describeSubtitle("meal", 4)).toBe("4 coach messages left today. Each meal you describe uses one.");
    expect(describeSubtitle("photo", 1)).toBe("1 coach message left today. Each photo you add uses one.");
    expect(describeSubtitle("meal", null)).toBe(t("coach:describe.mealSubtitle"));
    expect(describeSubtitle("photo", null)).toBe(t("coach:photo.subtitle"));
    expect(describeSubtitle("workout", null)).toBe(t("coach:describe.workoutSubtitle"));
    // What main showed for a support reply, so the check above would catch it.
    expect(rawKey("aiLog.usesLeft")).toBe(true);
    expect(rawKey("cap.usesLeft")).toBe(true);
  });
});

describe("a body chart waits for a second reading", () => {
  it("shows nothing with no readings, a short line with one, and the chart from two", () => {
    expect(TREND_CHART_MIN).toBe(2);
    expect(trendChartView(0)).toEqual({ kind: "none" });
    expect(trendChartView(1)).toEqual({ kind: "wait", line: "Add one more reading to see your trend." });
    expect(trendChartView(2)).toEqual({ kind: "chart" });
    expect(trendChartView(40)).toEqual({ kind: "chart" });
  });

  it("the Waist tab: the tape note only with a chart, the one-more line with one reading", () => {
    // As the Body metrics screen draws it: the wait line, else the chart with metricNote under it.
    const screen = (metric, readings) => {
      const view = trendChartView(readings);
      return view.kind === "wait" ? [view.line] : view.kind === "chart" ? ["chart", metricNote(metric)] : [];
    };
    expect(screen("waist", 1)).toEqual(["Add one more reading to see your trend."]);
    expect(screen("waist", 2)).toEqual(["chart", t("plan:bodyMetrics.tapeVaries")]);
    expect(screen("waist", 0)).toEqual([]);
    expect(screen("weight", 2)).toEqual(["chart", t("plan:bodyMetrics.scalesVary")]);
    expect(screen("weight", 1)).not.toContain(t("plan:bodyMetrics.scalesVary"));
  });
});
