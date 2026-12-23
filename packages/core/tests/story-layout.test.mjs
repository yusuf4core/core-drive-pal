import { describe, expect, it } from "bun:test";
import { STORY_END_SLACK, STORY_TAP_SLOP, storyActivation, storyArtWidth, storyFooter, storyMoreAbove, storyMoreBelow, storyOverflows, storyTap } from "../src/story-layout.ts";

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

describe("tap or drag on a card", () => {
  const W = 375;
  const at = (x, y = 300) => ({ x, y });
  it("a tap in the first 30% goes back, elsewhere next", () => {
    expect(storyTap(at(50), at(50), 50, W)).toBe("back");
    expect(storyTap(at(300), at(300), 300, W)).toBe("next");
    expect(storyTap(at(112), at(112), 112, W)).toBe("back");
    expect(storyTap(at(113), at(113), 113, W)).toBe("next");
  });

  it("goes the other way round in right to left", () => {
    expect(storyTap(at(50), at(50), 50, W, true)).toBe("next");
    expect(storyTap(at(330), at(330), 330, W, true)).toBe("back");
  });

  it("a small wobble is still a tap", () => {
    expect(storyTap(at(300, 300), at(306, 308), 306, W)).toBe("next");
    expect(STORY_TAP_SLOP).toBe(10);
  });

  it("a drag up or down never advances, goes back or closes", () => {
    for (const x of [50, 300]) {
      expect(storyTap(at(x, 600), at(x, 300), x, W)).toBeNull();
      expect(storyTap(at(x, 300), at(x, 600), x, W)).toBeNull();
      expect(storyTap(at(x, 300), at(x, 311), x, W)).toBeNull();
    }
  });

  it("a sideways drag is not a tap either (the pager swipes)", () => {
    expect(storyTap(at(300), at(100), 100, W)).toBeNull();
  });
});

describe("cue that more of the card is below", () => {
  it("shows only when the card is taller than its page", () => {
    expect(storyOverflows(500, 600)).toBe(false);
    expect(storyOverflows(603, 600)).toBe(false);
    expect(storyOverflows(700, 600)).toBe(true);
    expect(storyOverflows(700, 0)).toBe(false);
  });

  it("shows until the card is scrolled to its end", () => {
    expect(storyMoreBelow(700, 600, 0)).toBe(true);
    expect(storyMoreBelow(700, 600, 50)).toBe(true);
    expect(storyMoreBelow(700, 600, 97)).toBe(false);
    expect(storyMoreBelow(700, 600, 100)).toBe(false);
    expect(storyMoreBelow(500, 600, 0)).toBe(false);
  });
});

describe("a screen reader's double tap on a card", () => {
  it("goes to the next card, as a tap does", () => {
    expect(storyActivation(0, 5)).toBe(1);
    expect(storyActivation(3, 5)).toBe(4);
  });

  it("on the last card, or a lone card, does what Done does, as the hint says, so a double tap is never a dead end", () => {
    expect(storyActivation(4, 5)).toBe("done");
    expect(storyActivation(0, 1)).toBe("done");
  });

  it("goes nowhere for a card out of range", () => {
    expect(storyActivation(0, 0)).toBeNull();
    expect(storyActivation(-1, 5)).toBeNull();
    expect(storyActivation(5, 5)).toBeNull();
  });
});

describe("the fade at the top of a card", () => {
  it("shows only once an overflowing card has been scrolled down", () => {
    expect(storyMoreAbove(900, 600, 0)).toBe(false);
    expect(storyMoreAbove(900, 600, STORY_END_SLACK)).toBe(false);
    expect(storyMoreAbove(900, 600, STORY_END_SLACK + 1)).toBe(true);
    expect(storyMoreAbove(900, 600, 300)).toBe(true);
  });

  it("never shows on a card that fits, or one not yet measured, even if it bounced", () => {
    expect(storyMoreAbove(500, 600, 20)).toBe(false);
    expect(storyMoreAbove(0, 0, 20)).toBe(false);
  });

  it("mirrors the fade below: in the middle of a long card both show, at either end only one", () => {
    expect([storyMoreAbove(1200, 600, 0), storyMoreBelow(1200, 600, 0)]).toEqual([false, true]);
    expect([storyMoreAbove(1200, 600, 300), storyMoreBelow(1200, 600, 300)]).toEqual([true, true]);
    expect([storyMoreAbove(1200, 600, 600), storyMoreBelow(1200, 600, 600)]).toEqual([true, false]);
  });
});
