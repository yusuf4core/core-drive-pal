import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { replyBreaks } from "../src/coach.ts";
import {
  FUEL_CARD_BANNED, FUEL_LOGO, FUEL_LOGO_CARD_WIDTH, FUEL_SITE_URL, FUEL_WAITLIST_MIN_AGE, FUEL_WAITLIST_MIN_AGE_FROM_16, FUEL_WAITLIST_REFUSED_CODE, FUEL_WAITLIST_TOASTS,
  fuelCardCopy, fuelWaitlistErrorToast, fuelCardShown, fuelLogoBox, fuelWaitlistMinAge,
} from "../src/fuel-waitlist.ts";

const states = [
  { joined: false, email: "sam@example.com" },
  { joined: true, email: "sam@example.com" },
  { joined: false, email: "" },
  { joined: true, email: "  " },
];
const everyLine = () => [
  ...states.flatMap((s) => Object.values(fuelCardCopy(s))),
  FUEL_WAITLIST_TOASTS.joined, FUEL_WAITLIST_TOASTS.left, FUEL_WAITLIST_TOASTS.failed, FUEL_WAITLIST_TOASTS.refused,
];

describe("Fuel card: who sees it", () => {
  it("with the flag off: adults only, as offers are (main's rule)", () => {
    expect(FUEL_WAITLIST_MIN_AGE).toBe(18);
    expect(fuelWaitlistMinAge(false)).toBe(18);
    expect(fuelCardShown(18, false)).toBe(true);
    expect(fuelCardShown(45, false)).toBe(true);
    expect(fuelCardShown(17, false)).toBe(false);
    expect(fuelCardShown(16, false)).toBe(false);
    expect(fuelCardShown(15, false)).toBe(false);
  });

  it("with the flag on: everyone 16 and over, never under 16", () => {
    expect(FUEL_WAITLIST_MIN_AGE_FROM_16).toBe(16);
    expect(fuelWaitlistMinAge(true)).toBe(16);
    expect(fuelCardShown(16, true)).toBe(true);
    expect(fuelCardShown(17, true)).toBe(true);
    expect(fuelCardShown(18, true)).toBe(true);
    expect(fuelCardShown(15, true)).toBe(false);
    expect(fuelCardShown(13, true)).toBe(false);
  });

  it("hides when the age is unknown, either way", () => {
    for (const from16 of [false, true]) {
      expect(fuelCardShown(Number.NaN, from16)).toBe(false);
      expect(fuelCardShown(Number.POSITIVE_INFINITY, from16)).toBe(false);
    }
  });
});

describe("Fuel card: the link", () => {
  it("goes to the drink's own website, over https", () => {
    expect(FUEL_SITE_URL).toBe("https://4corefuel.com");
    expect(new URL(FUEL_SITE_URL).protocol).toBe("https:");
  });

  it("has a plain label and a hint that it opens the website", () => {
    const copy = fuelCardCopy(states[0]);
    expect(copy.link).toBe("Visit 4corefuel.com");
    expect(copy.linkHint).toBe("Opens the 4Core Fuel website in your browser.");
    expect(copy.logo).toBe("4Core Fuel");
  });
});

describe("Fuel card: the logo", () => {
  it("is the owner's file size, and its own transparent border keeps the clear space (the FUEL lettering's height)", () => {
    expect([FUEL_LOGO.width, FUEL_LOGO.height]).toEqual([1980, 813]);
    for (const side of Object.values(FUEL_LOGO.border)) expect(side).toBeGreaterThanOrEqual(FUEL_LOGO.fuelLetteringHeight);
  });

  it("keeps its proportions at any width, and needs no padding beyond the file's own border", () => {
    for (const width of [FUEL_LOGO_CARD_WIDTH, 120, 240, 1980]) {
      const box = fuelLogoBox(width);
      expect(box.width / box.height).toBeCloseTo(1980 / 813, 6);
      expect(box.aspectRatio).toBeCloseTo(1980 / 813, 6);
      expect(box.clearSpace).toBeCloseTo((103 * width) / 1980, 6);
      expect(box.padding).toBe(0);
    }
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

describe("Fuel card: nothing about the drink reaches the coach", () => {
  // coach.ts and coach-prompt.ts are only read here, never changed. The coach is given no waitlist data and no site
  // address, and a reply that makes a claim about 4Core Fuel fails replyBreaks (“claims”) before it shows.
  const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
  it("the coach's rules and prompt never read the waitlist or name the site", () => {
    for (const file of ["../src/coach.ts", "../src/coach-prompt.ts", "../src/ai-logging.ts"]) {
      const src = read(file);
      expect({ file, waitlist: /waitlist/i.test(src), site: /4corefuel\.com/i.test(src) }).toEqual({ file, waitlist: false, site: false });
    }
  });

  it("a claim about 4Core Fuel in a reply is caught, at 16 as at 30", () => {
    for (const age of [16, 17, 30]) {
      expect(replyBreaks("4Core Fuel boosts your training.", { age, eating: false })).toContain("claims");
    }
  });
});

describe("Fuel card: which line a failed join or leave shows", () => {
  it("a refusal by the database's rule (42501) gets its own line, with no blame on the connection", () => {
    expect(FUEL_WAITLIST_REFUSED_CODE).toBe("42501");
    const refused = fuelWaitlistErrorToast(Object.assign(new Error("new row violates row-level security policy"), { code: "42501" }));
    expect(refused).toEqual({ message: "You can’t join the waitlist yet.", refused: true });
    expect(refused.message).not.toMatch(/connection|wi-?fi|signal|try again/i);
  });

  it("anything else keeps the connection line", () => {
    for (const error of [new Error("Network request failed"), { code: "23505" }, { code: 42501 }, { code: "PGRST301" }, null, undefined, "42501"]) {
      expect(fuelWaitlistErrorToast(error)).toEqual({ message: "Couldn’t update the waitlist. Check your connection.", refused: false });
    }
  });
});
