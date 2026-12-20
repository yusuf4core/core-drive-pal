import { describe, expect, it } from "bun:test";
import { FUEL_CARD_BANNED, FUEL_WAITLIST_MIN_AGE, FUEL_WAITLIST_TOASTS, fuelCardCopy, fuelCardShown } from "../src/fuel-waitlist.ts";

const states = [
  { joined: false, email: "sam@example.com" },
  { joined: true, email: "sam@example.com" },
  { joined: false, email: "" },
  { joined: true, email: "  " },
];
const everyLine = () => [
  ...states.flatMap((s) => Object.values(fuelCardCopy(s))),
  FUEL_WAITLIST_TOASTS.joined, FUEL_WAITLIST_TOASTS.left, FUEL_WAITLIST_TOASTS.failed,
];

describe("Fuel card: who sees it", () => {
  it("shows to adults only, as offers do", () => {
    expect(FUEL_WAITLIST_MIN_AGE).toBe(18);
    expect(fuelCardShown(18)).toBe(true);
    expect(fuelCardShown(45)).toBe(true);
    expect(fuelCardShown(17)).toBe(false);
    expect(fuelCardShown(16)).toBe(false);
  });

  it("hides when the age is unknown", () => {
    expect(fuelCardShown(Number.NaN)).toBe(false);
  });
});

describe("Fuel card: the words", () => {
  it("describes the drink only as a ready-to-drink sports drink in development", () => {
    const copy = fuelCardCopy(states[0]);
    expect(copy.title).toBe("4Core Fuel");
    expect(copy.eyebrow).toBe("Coming soon");
    expect(copy.body).toBe("Our own ready-to-drink sports drink. It’s in development now.");
  });

  it("makes no health claim and names no ingredient, price or reservation", () => {
    for (const line of everyLine()) {
      for (const banned of FUEL_CARD_BANNED) expect({ line, hit: banned.test(line) }).toEqual({ line, hit: false });
    }
  });

  it("says it uses the account email, is free and can be left any time", () => {
    const join = fuelCardCopy(states[0]);
    expect(join.button).toBe("Join the waitlist");
    expect(join.note).toBe("We’ll use sam@example.com. Free to join, and you can leave any time.");
    const joined = fuelCardCopy(states[1]);
    expect(joined.status).toBe("You’re on the waitlist.");
    expect(joined.note).toContain("sam@example.com");
    expect(joined.note).toContain("leave any time");
    expect(joined.button).toBe("Leave the waitlist");
  });

  it("falls back to “your account email” when the email is not known", () => {
    expect(fuelCardCopy(states[2]).note).toContain("your account email");
    expect(fuelCardCopy(states[3]).note).not.toContain("  ");
  });

  it("has no em dashes, emoji or straight quotes", () => {
    for (const line of everyLine()) {
      expect(line).not.toMatch(/—|['"]|\p{Extended_Pictographic}/u);
    }
  });
});
