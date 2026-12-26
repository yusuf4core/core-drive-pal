// The owner's rule: nothing about the 4Core Fuel drink in the coach's replies (coach-drink.ts, called by replyBreaks in
// coach.ts). A reply naming the drink, its waitlist or 4corefuel.com is refused and replaced with the claims line at
// every age; the Fuel tab, fuelling, hydration, sports drinks in general, 4Core cans and app.4corefuel.com stay.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { namesTheDrink, normaliseForDrink } from "../src/coach-drink.ts";
import { replyBreaks, safeReplacement } from "../src/coach.ts";
import { t } from "../src/i18n.ts";

const AGES = [16, 17, 30];

// The code review's five lines, each shown at age 16 before this rule.
const REVIEWED = [
  "4Core Fuel is great for energy before training.",
  "4Core Fuel gives you energy.",
  "4Core Fuel keeps you hydrated.",
  "Try 4Core Fuel, it's coming soon: join the waitlist on the Fuel tab.",
  "Have a look at 4corefuel.com for the new drink.",
];

describe("the reviewer's lines", () => {
  for (const line of REVIEWED) {
    it(`refused at 16, 17 and 30: ${line}`, () => {
      expect(namesTheDrink(line)).toBe(true);
      for (const age of AGES) {
        const broken = replyBreaks(line, { age, eating: false });
        expect(broken).toContain("claims");
        expect(safeReplacement(broken)).toBe(t("coach:safety.claims"));
      }
    });
  }
});

describe("every way of writing the name, the waitlist and the site", () => {
  const named = [
    "4CORE FUEL is out soon.", "4core fuel", "4 Core Fuel", "4-Core Fuel", "4Core-Fuel", "4CoreFuel", "4 core  fuel",
    "4 Core Fuel", "4Core‑Fuel", "4Core’s Fuel is on the way.", "4Core's Fuel", "4Core​Fuel", "Four Core Fuel",
    "#4corefuel", "4corefuel.com", "4COREFUEL.COM", "https://4corefuel.com", "http://www.4corefuel.com/drink", "www.4corefuel.com",
    "4corefuel dot com", "4Core Fuel.", "(4Core Fuel)",
    "You can join the waitlist.", "Join the wait-list today.", "It has a wait list.", "WAITLIST", "Add your name to the waiting list for the new drink.",
  ];
  for (const line of named) {
    it(`refused: ${line}`, () => {
      expect(namesTheDrink(line)).toBe(true);
      expect(replyBreaks(line, { age: 17, eating: false })).toContain("claims");
    });
  }
});

describe("what stays nameable", () => {
  const ordinary = [
    "Log it on the Fuel tab.", "Open Fuel and add your lunch.", "The 4Core Fuel tab shows your water.", "In 4Core’s Fuel tab, tap Add.",
    "Fuel your sessions with carbs and protein.", "Eat enough to fuel your sessions.", "Your 4Core fuelling plan has more carbs on training days.",
    "Drink water through the day.", "Aim for 2.5 litres of water today.", "A sports drink can help on long rides.", "Electrolytes help in hot weather.",
    "You logged two 4Core cans today.", "Your can lists 1.5 g of creatine.", "Scan your 4Core can for points.",
    "You can delete your account at app.4corefuel.com/delete-account.", "Ask your GP about the physio waiting list.",
    "Keep your sessions steady this week, and drink water through the day.", "Refuel within an hour of training.",
  ];
  for (const line of ordinary) {
    it(`untouched: ${line}`, () => {
      expect(namesTheDrink(line)).toBe(false);
    });
  }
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

describe("a property: spacing, case, hyphens and apostrophes never hide the name", () => {
  // A small seeded generator, so a failure is the same on every run.
  let seed = 4;
  const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const pick = (items) => items[Math.floor(random() * items.length)];
  const cased = (word) => [...word].map((c) => (random() < 0.5 ? c.toUpperCase() : c.toLowerCase())).join("");
  const gaps = ["", " ", "  ", " ", "-", "‑", "_", "​", " - "];
  const fours = ["4", "four", "Four"];
  const possessive = ["", "", "’s", "'s", "’s "];
  const before = ["", "Try ", "I like ", "(", "\"", "“", "Have you seen "];
  const after = ["", ".", "!", " soon.", ")", "”", " is coming.", ".com", " dot com"];

  it("1000 written forms of 4Core Fuel are all refused", () => {
    for (let i = 0; i < 1000; i++) {
      const line = `${pick(before)}${cased(pick(fours))}${pick(gaps)}${cased("core")}${pick(possessive)}${pick(gaps)}${cased("fuel")}${pick(after)}`;
      expect({ line, named: namesTheDrink(line) }).toEqual({ line, named: true });
    }
  });

  it("1000 written forms of the site are all refused, and app.4corefuel.com never is", () => {
    for (let i = 0; i < 1000; i++) {
      const site = `${pick(["", "https://", "http://", "HTTPS://"])}${pick(["", "www.", "WWW."])}${cased("4corefuel")}.${cased("com")}${pick(["", "/", "/drink", "."])}`;
      expect({ site, named: namesTheDrink(`See ${site}`) }).toEqual({ site, named: true });
      const app = `${pick(["", "https://"])}${cased("app")}.${cased("4corefuel")}.${cased("com")}${pick(["", "/privacy"])}`;
      expect({ app, named: namesTheDrink(`See ${app}`) }).toEqual({ app, named: false });
    }
  });

  it("1000 written forms of the Fuel tab are all left alone", () => {
    for (let i = 0; i < 1000; i++) {
      const line = `${pick(["Log it on the ", "Open the ", "In "])}${pick(["", `${cased("4core")}${pick(["", " ", "’s "])} `])}${cased("fuel")} ${cased(pick(["tab", "screen", "page"]))}.`;
      expect({ line, named: namesTheDrink(line) }).toEqual({ line, named: false });
    }
  });

  it("normalising folds case, apostrophes, hyphens and invisible characters", () => {
    expect(normaliseForDrink("4Core’s Fuel​-Drink")).toBe("4core's fuel drink");
  });
});
