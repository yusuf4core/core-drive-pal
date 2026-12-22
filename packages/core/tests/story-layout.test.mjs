import { describe, expect, it } from "bun:test";
import { storyArtWidth, storyFooter } from "../src/story-layout.ts";

// iPhone SE: 375 pt wide, less the card's 24 pt padding on both sides.
const SE = 327;

describe("story footer", () => {
  it("puts Done only on the last card, so other cards keep that room", () => {
    expect(storyFooter(true, false)).toEqual({ share: true, done: false, donePrimary: false });
    expect(storyFooter(false, false)).toEqual({ share: false, done: false, donePrimary: false });
  });

  it("makes Done the main button on the last card only when there is no Share above it", () => {
    expect(storyFooter(true, true)).toEqual({ share: true, done: true, donePrimary: false });
    expect(storyFooter(false, true)).toEqual({ share: false, done: true, donePrimary: true });
  });
});

describe("story picture at large text", () => {
  it("keeps its full width up to 1.2x, never wider than 420 pt", () => {
    expect(storyArtWidth(SE, 1)).toBe(327);
    expect(storyArtWidth(SE, 1.2)).toBe(327);
    expect(storyArtWidth(SE, 0)).toBe(327);
    expect(storyArtWidth(700, 1)).toBe(420);
  });

  it("gives way as the text grows, to half its width from 2.4x", () => {
    // xxxLarge on iOS is about 1.35x, the largest accessibility size about 3.1x.
    expect(storyArtWidth(SE, 1.35)).toBe(307);
    expect(storyArtWidth(SE, 1.8)).toBe(245);
    expect(storyArtWidth(SE, 2.4)).toBe(164);
    expect(storyArtWidth(SE, 3.12)).toBe(164);
  });

  it("only ever gets smaller as the text grows", () => {
    let last = Infinity;
    for (let s = 0.8; s <= 3.5; s += 0.05) {
      const w = storyArtWidth(SE, s);
      expect(w).toBeLessThanOrEqual(last);
      expect(w).toBeGreaterThanOrEqual(SE / 2 - 1);
      last = w;
    }
  });

  it("never draws a negative width", () => {
    expect(storyArtWidth(-10, 3)).toBe(0);
  });
});
