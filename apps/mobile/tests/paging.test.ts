import { describe, expect, it } from "bun:test";
import { nearEnd, nextPage, PAGE_SIZE } from "../src/lib/paging";

const at = (y: number) => ({ contentOffset: { x: 0, y }, contentSize: { width: 400, height: 5000 }, layoutMeasurement: { width: 400, height: 800 } });

describe("library paging", () => {
  it("loads the next page about a screen before the end", () => {
    expect(nearEnd(at(0))).toBe(false);
    expect(nearEnd(at(3300))).toBe(false);
    expect(nearEnd(at(3400))).toBe(true);
  });

  it("adds a page at a time and stops at the total, so every exercise can be reached", () => {
    expect(nextPage(PAGE_SIZE, 478)).toBe(80);
    expect(nextPage(80, 478)).toBe(120);
    expect(nextPage(440, 478)).toBe(478);
    expect(nextPage(478, 478)).toBe(478);
    let shown = PAGE_SIZE;
    while (shown < 478) shown = nextPage(shown, 478);
    expect(shown).toBe(478);
  });
});
