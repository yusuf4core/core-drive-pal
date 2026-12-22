// A story card taller than its page must scroll. A Pressable wrapped around the card's ScrollView takes every drag as
// a tap (and on the last card a tap closes the story), so the tap target sits inside the ScrollView, around the content,
// and what counts as a tap comes from core (storyTap).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = readFileSync(join(import.meta.dir, "..", "src", "components", "recap", "StoryViewer.tsx"), "utf8");
const page = src.slice(src.indexOf("function Page("));

describe("story card scrolling", () => {
  test("the card's Pressable sits inside its ScrollView, never around it", () => {
    const scrollOpen = page.indexOf("<ScrollView");
    const scrollClose = page.indexOf("</ScrollView>");
    const pressOpen = page.indexOf("<Pressable");
    const pressClose = page.indexOf("</Pressable>");
    for (const i of [scrollOpen, scrollClose, pressOpen, pressClose]) expect(i).toBeGreaterThan(-1);
    expect(scrollOpen).toBeLessThan(pressOpen);
    expect(pressClose).toBeLessThan(scrollClose);
  });

  test("a tap is decided by storyTap, so a drag never advances, goes back or closes", () => {
    expect(page).toContain("storyTap(down.current, up,");
    expect(page).not.toContain("locationX");
  });

  test("an overflowing card shows that more is below, with a still version for Reduce Motion", () => {
    expect(page).toContain("storyMoreBelow(");
    expect(page).toContain("flashScrollIndicators()");
    expect(page).toMatch(/current && overflows && !still/);
  });
});
