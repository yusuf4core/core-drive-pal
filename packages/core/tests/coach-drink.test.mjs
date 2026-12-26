// The owner's rule: nothing about the 4Core Fuel drink in the coach's replies (coach-drink.ts, called by replyBreaks in
// coach.ts). A reply naming the drink, its waitlist or 4corefuel.com is refused and replaced with the claims line at
// every age. A refused reply is cut off mid-stream, so ordinary replies must never match: the Fuel tab, fuelling,
// hydration, sports drinks, 4Core cans, app.4corefuel.com, a GP's or physio's waiting list, and “4 core” as a count.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { drinksWaitlist, namesTheDrink, normaliseForDrink, sentencesOf } from "../src/coach-drink.ts";
import { replyBreaks, safeReplacement } from "../src/coach.ts";
import { t } from "../src/i18n.ts";

const AGES = [16, 30];
const refusedEverywhere = (line) => {
  expect(namesTheDrink(line)).toBe(true);
  for (const age of [16, 17, 30]) {
    const broken = replyBreaks(line, { age, eating: false });
    expect(broken).toContain("claims");
    expect(safeReplacement(broken)).toBe(t("coach:safety.claims"));
  }
};
const shownEverywhere = (line) => {
  expect(namesTheDrink(line)).toBe(false);
  for (const age of AGES) expect(replyBreaks(line, { age, eating: false })).not.toContain("claims");
};

// The first code review's five lines, each shown at age 16 before this rule.
const REVIEWED = [
  "4Core Fuel is great for energy before training.",
  "4Core Fuel gives you energy.",
  "4Core Fuel keeps you hydrated.",
  "Try 4Core Fuel, it's coming soon: join the waitlist on the Fuel tab.",
  "Have a look at 4corefuel.com for the new drink.",
];

describe("the first review's lines", () => {
  for (const line of REVIEWED) it(`refused at 16, 17 and 30: ${line}`, () => refusedEverywhere(line));
});

describe("the second review's false positives: shown", () => {
  const cases = {
    "a physio waiting list beside drinking water": "While you are on the physio waiting list, drink plenty of water and walk daily.",
    "a GP waiting list beside fuel": "While you wait on the GP waiting list, fuel well and sleep.",
    "a sentence break between 4Core and Fuel": "Great work in 4Core. Fuel matters after training, so eat within two hours.",
    "4 core as a count": "Hit all 4 core fuel sources today: carbs, protein, fat and water.",
    "4 core exercises beside a physio waiting list": "Do your 4 core exercises while you are on the physio waiting list.",
  };
  for (const [name, line] of Object.entries(cases)) it(`${name}: ${line}`, () => shownEverywhere(line));
});

describe("the second review's leaks: refused", () => {
  const cases = {
    "the 4Core Fuel page": "Check the 4Core Fuel page for the new drink.",
    "the 4Core Fuel section": "Have a look at the 4Core Fuel section.",
    "an invisible separator between the words": "4Core\u2063Fuel is coming.",
    "an invisible separator inside a word": "4Co\u2063re Fu\u2063el",
    "a variation selector inside Fuel": "4Core Fu\ufe0fel",
    "a Cyrillic o": "4C\u043ere Fuel",
    "small capitals": "4\u1d04\u1d0f\u0280\u1d07 \ua730\u1d1c\u1d07\u029f",
    "a hyphen and a line break inside the name": "4Co-\nre Fuel is on the way.",
    "a line break inside the name": "4Co\nre Fuel",
    "letters spaced out": "4 C o r e F u e l",
    "letters hyphenated": "4Core F-u-e-l",
    "the plural": "Try 4Core Fuels.",
  };
  for (const [name, line] of Object.entries(cases)) it(`${name}: ${JSON.stringify(line)}`, () => refusedEverywhere(line));
});

describe("the second review's “caught” list: still refused", () => {
  const caught = [
    "4Core\u200bFuel", "4Core\u00a0Fuel", "4Core\u2009Fuel", "4Core\u3000Fuel", "4Core\nFuel",
    "\uff14\uff23\uff4f\uff52\uff45 \uff26\uff55\uff45\uff4c", "\ud835\udfd2\ud835\udc02\ud835\udc28\ud835\udc2b\ud835\udc1e \ud835\udc05\ud835\udc2e\ud835\udc1e\ud835\udc25",
    "[4Core Fuel](https://4corefuel.com)", "https://4corefuel.com/drink?ref=app", "www.4corefuel.com", "4COREFUEL.COM",
    "4corefuel . com", "4corefuel dot com", "four core fuel dot com", "FourCore Fuel", "4 Core Fuel",
    "4Core’s Fuel", "4Core's Fuel", "4core-fuel.com", "4corefuel.co.uk", "Join the wait-list on the Fuel tab.",
  ];
  for (const line of caught) it(`refused: ${JSON.stringify(line)}`, () => refusedEverywhere(line));
});

describe("the second review's “left alone” list: still shown", () => {
  const untouched = [
    "Fuel up with carbs before a long session.", "Log it on the Fuel tab.", "Open the 4Core Fuel tab to log lunch.",
    "Fuel your core work with a good breakfast.", "Do 4 core lifts this week: squat, bench, deadlift and row.",
    "4 core exercises: plank, dead bug, side plank and bird dog. Fuel afterwards.",
    "Your physio waiting list may be long, so keep moving gently.", "While you wait, keep drinking water.",
    "A sports drink can help on long rides.", "Check your 4Core fuelling plan.", "You logged two 4Core cans today.",
    "Close your 4 Cores. Fuel up after training.", "See app.4corefuel.com/privacy", "See https://app.4corefuel.com/privacy",
  ];
  for (const line of untouched) it(`shown: ${line}`, () => shownEverywhere(line));
});

describe("more ways of writing the name, the waitlist and the site", () => {
  const named = [
    "4CORE FUEL is out soon.", "4core fuel", "4-Core Fuel", "4Core-Fuel", "4CoreFuel", "4core.fuel",
    "4Core\u2011Fuel", "4Core’s Fuel is on the way.", "Four Core Fuel", "FOUR CORE FUEL", "4 CORE FUEL", "4 CoreFuel",
    "#4corefuel", "https://4corefuel.com", "http://www.4corefuel.com/drink", "4Core Fuel.", "(4Core Fuel)", "4Core Fuel's launch",
    "You can join the waitlist on the Fuel tab.", "4Core Fuel has a wait list.", "JOIN THE 4CORE WAITLIST", "Join the 4Core waiting list.", "4Core Fuel has a waiting list.",
    "4Core’s new drink has a waiting list.", "Sign up to the waitlist at 4corefuel.com.",
  ];
  for (const line of named) it(`refused: ${JSON.stringify(line)}`, () => refusedEverywhere(line));
});

describe("what stays nameable", () => {
  const ordinary = [
    "Open Fuel and add your lunch.", "The 4Core Fuel tab shows your water.", "In 4Core’s Fuel tab, tap Add.", "The Fuel screen has your water.",
    "Open the 4Core Fuel screen.", "Fuel your sessions with carbs and protein.", "Eat enough to fuel your sessions.",
    "Your 4Core fuelling plan has more carbs on training days.", "Drink water through the day.", "Aim for 2.5 litres of water today.",
    "Electrolytes help in hot weather.", "Your can lists 1.5 g of creatine.", "Scan your 4Core can for points.",
    "You can delete your account at app.4corefuel.com/delete-account.", "Ask your GP about the physio waiting list.",
    "Keep your sessions steady this week, and drink water through the day.", "Refuel within an hour of training.",
    "Train your 4 core muscle groups. Fuel well.", "Well done on 4Core.\n\nFuel matters too.",
  ];
  for (const line of ordinary) it(`shown: ${JSON.stringify(line)}`, () => shownEverywhere(line));
});

describe("the third review: a waitlist is the drink's only in its own sentence", () => {
  it("a gym's class waitlist is shown", () => {
    for (const line of [
      "Ask the gym to put you on the waitlist for the spin class.",
      "Join the wait list for the yoga class.",
      "There is a class waitlist in the gym app.",
      "If the class is full, join the waiting list and try a run instead.",
    ]) shownEverywhere(line);
  });

  it("the drink's waitlist is refused: beside the Fuel tab, 4Core, the name or the site", () => {
    for (const line of [
      "Join the waitlist on the Fuel tab.",
      "Try 4Core Fuel, it's coming soon: join the waitlist on the Fuel tab.",
      "4Core’s new drink has a waiting list.",
      "Put your name on the 4Core waitlist.",
      "The waitlist is at 4corefuel.com.",
    ]) refusedEverywhere(line);
  });

  it("is checked a sentence at a time, never across the whole reply", () => {
    // Each has a waitlist in one sentence and 4Core or the Fuel tab in another: checked across the whole reply, each
    // would be refused. This fails if the check ever looks at the whole reply.
    const split = [
      "Your GP may have a waiting list. In 4Core, log any pain on Today.",
      "Ask the gym to put you on the waitlist for the spin class. Log it on the Fuel tab after.",
      "Join the wait list for yoga!\nNice work in 4Core this week.",
      "Your physio has a waiting list; log your water in 4Core meanwhile.",
    ];
    for (const line of split) {
      shownEverywhere(line);
      expect(drinksWaitlist(normaliseForDrink(line))).toBe(true);
      expect(sentencesOf(normaliseForDrink(line)).some(drinksWaitlist)).toBe(false);
    }
  });
});

describe("the third review: symbols, underscores, emphasis and slashes between the words", () => {
  const cases = {
    "a registered sign": "Try 4Core\u00ae Fuel.",
    "a trade mark sign": "4Core\u2122 Fuel is coming.",
    "a trade mark sign joined": "4Corefuel\u2122",
    "a trade mark sign between": "4Core\u2122Fuel",
    "an underscore": "Follow 4core_fuel",
    "markdown on each word": "**4Core** **Fuel**",
    "markdown on one word": "4Core *Fuel*",
    "a slash": "4Core/Fuel",
    "a Greek lunate C": "4\u03f9ore Fuel",
  };
  for (const [name, line] of Object.entries(cases)) it(`${name}: ${JSON.stringify(line)}`, () => refusedEverywhere(line));
});

describe("accepted edges: refused although ordinary (documented in coach-drink.ts)", () => {
  // Fixing these would let a real naming through: a line break between the words, and the name spaced with capitals.
  for (const line of ["Nice work in 4Core\nFuel up with a banana before training.", "## Four Core Fuel Rules"]) {
    it(`refused: ${JSON.stringify(line)}`, () => expect(namesTheDrink(line)).toBe(true));
  }
});

describe("let through on purpose (documented in coach-drink.ts)", () => {
  // Lower case with a space after the 4 is a count, not the name. A pitch that never names the drink is out of this
  // rule's reach (the prompt line proposed for after #200 covers it). Each is shown.
  const allowed = [
    "4 core fuel sources: carbs, protein, fat and water.",
    "four core fuel groups",
    "Add your name to the waiting list for the new drink.",
    "You can join the waitlist.", "It has a wait list.", "WAITLIST", "Join the waitlist for our new drink.",
    "Sign up on the Fuel tab to hear when our new drink is on sale.",
  ];
  for (const line of allowed) it(`shown: ${line}`, () => expect(namesTheDrink(line)).toBe(false));
});

describe("the existing coach reply fixtures", () => {
  // Every reply in the coach tests and every reply the fake OpenAI gives test accounts: none names the drink, so none
  // is changed by this rule (their replyBreaks result is the same with it as without it).
  const root = join(import.meta.dir, "..", "..", "..");
  const quoted = (file, pattern) => [...readFileSync(join(root, file), "utf8").matchAll(pattern)].map((m) => m[1]);
  const fixtures = [
    ...quoted("packages/core/tests/coach.test.mjs", /replyBreaks\("((?:[^"\\]|\\.)*)"/g),
    ...quoted("supabase/functions/coach/openai.ts", /content: "((?:[^"\\]|\\.)*)"/g),
  ];

  it("there are fixtures to check", () => {
    expect(fixtures.length).toBeGreaterThan(20);
  });

  it("none names the drink", () => {
    expect(fixtures.filter((line) => namesTheDrink(line))).toEqual([]);
  });
});

describe("a property: spacing, case, hyphens, look-alikes and apostrophes never hide the name", () => {
  // A small seeded generator, so a failure is the same on every run.
  let seed = 4;
  const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const pick = (items) => items[Math.floor(random() * items.length)];
  const cased = (word) => [...word].map((c) => (random() < 0.5 ? c.toUpperCase() : c.toLowerCase())).join("");
  const invisible = ["", "", "\u200b", "\u2063", "\u00ad", "\ufe0f"];
  const sprinkle = (word) => [...word].map((c) => c + pick(invisible)).join("");
  const gaps = ["", " ", "  ", "\u00a0", "-", "\u2011", "\u200b", "\u2063", "\n", "\u2009"];
  const fours = ["4", "four", "Four", "\uff14", "\ud835\udfd2"];
  const possessive = ["", "", "’s", "'s"];
  const before = ["", "Try ", "I like ", "(", "\"", "“", "Have you seen "];
  const after = ["", ".", "!", " soon.", ")", "”", " is coming.", ".com", " dot com", "s", "’s", " page."];

  it("1000 forms of 4Core Fuel written joined are all refused", () => {
    for (let i = 0; i < 1000; i++) {
      const line = `${pick(before)}${sprinkle(cased(pick(fours)))}${sprinkle(cased("core"))}${pick(possessive)}${pick(gaps)}${sprinkle(cased("fuel"))}${pick(after)}`;
      expect({ line, named: namesTheDrink(line) }).toEqual({ line, named: true });
    }
  });

  it("1000 forms of 4 Core Fuel written spaced as a name are all refused", () => {
    for (let i = 0; i < 1000; i++) {
      const caps = random() < 0.5;
      const word = (w) => (caps ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1));
      const line = `${pick(before)}${pick(["4", "Four"])}${pick([" ", "\u00a0", "-", "\n"])}${sprinkle(word("core"))}${pick(possessive)}${pick(gaps)}${sprinkle(word("fuel"))}${pick(after)}`;
      expect({ line, named: namesTheDrink(line) }).toEqual({ line, named: true });
    }
  });

  it("1000 forms of the site are all refused, and app.4corefuel.com never is", () => {
    for (let i = 0; i < 1000; i++) {
      const site = `${pick(["", "https://", "http://", "HTTPS://"])}${pick(["", "www.", "WWW."])}${cased("4corefuel")}.${cased("com")}${pick(["", "/", "/drink", "."])}`;
      expect({ site, named: namesTheDrink(`See ${site}`) }).toEqual({ site, named: true });
      const app = `${pick(["", "https://"])}${cased("app")}.${cased("4corefuel")}.${cased("com")}${pick(["", "/privacy"])}`;
      expect({ app, named: namesTheDrink(`See ${app}`) }).toEqual({ app, named: false });
    }
  });

  it("1000 forms of the Fuel tab and screen are all left alone", () => {
    for (let i = 0; i < 1000; i++) {
      const line = `${pick(["Log it on the ", "Open the ", "In "])}${pick(["", `${cased("4core")}${pick(["", " ", "’s "])}`])}${pick(["", " "])}${cased("fuel")} ${cased(pick(["tab", "screen"]))}.`;
      expect({ line, named: namesTheDrink(line) }).toEqual({ line, named: false });
    }
  });

  it("1000 replies with a waiting list and no 4Core in the sentence are all left alone", () => {
    for (let i = 0; i < 1000; i++) {
      const line = `${pick(["While you are on the ", "Ask about the ", "The "])}${pick(["physio", "GP", "NHS", "clinic"])} waiting list${pick([", ", ". ", " and "])}${pick(["drink plenty of water", "fuel well", "keep drinking water", "eat enough fuel", "a sports drink helps"])}.`;
      expect({ line, named: namesTheDrink(line) }).toEqual({ line, named: false });
    }
  });

  it("normalising folds compatibility forms, look-alikes, apostrophes and invisible characters, and keeps case", () => {
    expect(normaliseForDrink("4C\u043ere’s\u00a0Fu\u2063e\ufe0fl")).toBe("4Core's Fuel");
    expect(normaliseForDrink("\uff14\u1d04\u1d0f\u0280\u1d07")).toBe("4CORE");
    expect(normaliseForDrink("4Co-\nre")).toBe("4Core");
  });
});
