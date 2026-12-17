import { describe, expect, it } from "bun:test";
import { greeting, greetingPart, greetingTitle, hiGreeting, msUntilGreetingChanges } from "../src/greeting.ts";

const at = (h, m, s = 0) => new Date(2026, 11, 17, h, m, s);

describe("greeting by local time", () => {
  it("is evening up to 02:59 and morning from 03:00", () => {
    expect(greeting(at(2, 59, 59))).toBe("Good evening");
    expect(greeting(at(3, 0))).toBe("Good morning");
  });
  it("is morning up to 11:59 and afternoon from 12:00", () => {
    expect(greeting(at(11, 59, 59))).toBe("Good morning");
    expect(greeting(at(12, 0))).toBe("Good afternoon");
  });
  it("is afternoon up to 16:59 and evening from 17:00", () => {
    expect(greeting(at(16, 59, 59))).toBe("Good afternoon");
    expect(greeting(at(17, 0))).toBe("Good evening");
  });
  it("is evening through midnight, never night", () => {
    expect(greeting(at(23, 59))).toBe("Good evening");
    expect(greeting(at(0, 0))).toBe("Good evening");
    for (let h = 0; h < 24; h++) expect(greeting(at(h, 30))).not.toContain("night");
  });
  it("covers every hour", () => {
    const parts = Array.from({ length: 24 }, (_, h) => greetingPart(h));
    expect(parts.filter((p) => p === "morning")).toHaveLength(9);
    expect(parts.filter((p) => p === "afternoon")).toHaveLength(5);
    expect(parts.filter((p) => p === "evening")).toHaveLength(10);
  });
});

describe("greeting with a name", () => {
  it("adds the first name after a comma", () => {
    expect(greeting(at(9, 0), "Sam")).toBe("Good morning, Sam");
    expect(greeting(at(13, 0), "Sam")).toBe("Good afternoon, Sam");
    expect(greeting(at(20, 0), "Sam")).toBe("Good evening, Sam");
  });
  it("shows the greeting alone with no first name", () => {
    expect(greeting(at(9, 0), null)).toBe("Good morning");
    expect(greeting(at(9, 0), undefined)).toBe("Good morning");
    expect(greeting(at(9, 0), "")).toBe("Good morning");
    expect(greeting(at(9, 0), "   ")).toBe("Good morning");
  });
  it("trims the name", () => {
    expect(greeting(at(9, 0), "  Sam ")).toBe("Good morning, Sam");
  });
});

describe("when the greeting next changes", () => {
  const MIN = 60_000;
  it("counts to the next boundary today", () => {
    expect(msUntilGreetingChanges(at(2, 59))).toBe(MIN);
    expect(msUntilGreetingChanges(at(3, 0))).toBe(9 * 60 * MIN);
    expect(msUntilGreetingChanges(at(11, 59))).toBe(MIN);
    expect(msUntilGreetingChanges(at(12, 0))).toBe(5 * 60 * MIN);
    expect(msUntilGreetingChanges(at(16, 59))).toBe(MIN);
  });
  it("counts from the evening to 03:00 tomorrow", () => {
    expect(msUntilGreetingChanges(at(17, 0))).toBe(10 * 60 * MIN);
    expect(msUntilGreetingChanges(at(23, 0))).toBe(4 * 60 * MIN);
  });
  it("lands exactly on a boundary, where the greeting is new", () => {
    for (const now of [at(1, 13, 7), at(8, 0), at(14, 22), at(21, 45)]) {
      const next = new Date(now.getTime() + msUntilGreetingChanges(now));
      expect(greetingPart(next.getHours())).not.toBe(greetingPart(now.getHours()));
      expect(greetingPart(new Date(next.getTime() - 1).getHours())).toBe(greetingPart(now.getHours()));
    }
  });
});

describe("Today title", () => {
  const fits = { full: true, hi: true };
  const hiOnly = { full: false, hi: true };
  const neither = { full: false, hi: false };
  it("1. the time greeting with the name when it fits on one line", () => {
    expect(greetingTitle(at(13, 0), "Jake", fits)).toBe("Good afternoon, Jake");
    expect(greetingTitle(at(9, 0), "Sam", fits)).toBe("Good morning, Sam");
  });
  it("2. otherwise Hi and the name, with no comma", () => {
    expect(greetingTitle(at(13, 0), "Jake", hiOnly)).toBe("Hi Jake");
    expect(greetingTitle(at(20, 0), "Alexandria", hiOnly)).toBe("Hi Alexandria");
    expect(greetingTitle(at(20, 0), "Alexandria", hiOnly)).not.toContain(",");
  });
  it("3. the time greeting alone when neither fits", () => {
    expect(greetingTitle(at(13, 0), "Maximiliana-Josephine", neither)).toBe("Good afternoon");
    expect(greetingTitle(at(2, 0), "Maximiliana-Josephine", neither)).toBe("Good evening");
  });
  it("the full greeting wins whenever it fits", () => {
    expect(greetingTitle(at(13, 0), "Jake", { full: true, hi: false })).toBe("Good afternoon, Jake");
  });
  it("the time greeting alone with no name, whatever fits", () => {
    for (const fit of [fits, hiOnly, neither]) {
      expect(greetingTitle(at(13, 0), null, fit)).toBe("Good afternoon");
      expect(greetingTitle(at(13, 0), "  ", fit)).toBe("Good afternoon");
    }
  });
  it("trims the name in the short form", () => {
    expect(hiGreeting(" Jake ")).toBe("Hi Jake");
  });
});
