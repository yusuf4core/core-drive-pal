// How a story card (the weekly recap and Wrapped) is laid out at the member's text size. Pure: the viewer
// (apps/mobile/src/components/recap/StoryViewer.tsx) only draws what this returns.
//
// Each card carries its own footer, so Done arrives with the last card as it slides in and nothing on screen moves when
// it appears, while every other card keeps the room Done would take. At large text the picture gives way first, so
// the words on a card with a picture still fit; if a card is still too tall, it scrolls.

/** What sits under a card: Share when it can be shared (else the line that says only you see it), and Done on the last. */
export type StoryFooter = {
  share: boolean;
  done: boolean;
  /** Done is the main button when there is no Share above it. */
  donePrimary: boolean;
};

export function storyFooter(shareable: boolean, last: boolean): StoryFooter {
  return { share: shareable, done: last, donePrimary: last && !shareable };
}

/** The widest a card's picture is drawn, in points. */
export const STORY_ART_MAX_WIDTH = 420;
/** Up to this text size the picture keeps its full width. */
export const STORY_ART_FULL_UP_TO = 1.2;
/** From this text size on, the picture is at its smallest. */
export const STORY_ART_SMALLEST_FROM = 2.4;
/** The smallest the picture is drawn, as a share of its full width. */
export const STORY_ART_MIN_SHARE = 0.5;

/**
 * The picture's width on a card `column` points wide at the phone's text size (`fontScale`). Full width up to 1.2x,
 * then smaller in step with the text, to half at 2.4x and beyond (iOS accessibility sizes reach about 3.1x).
 */
export function storyArtWidth(column: number, fontScale: number): number {
  const full = Math.max(0, Math.min(column, STORY_ART_MAX_WIDTH));
  if (!(fontScale > STORY_ART_FULL_UP_TO)) return full;
  const along = Math.min(
    1,
    (fontScale - STORY_ART_FULL_UP_TO) / (STORY_ART_SMALLEST_FROM - STORY_ART_FULL_UP_TO),
  );
  return Math.round(full * (1 - along * (1 - STORY_ART_MIN_SHARE)));
}

/** How far a finger may move, in points, and still count as a tap on a card. Further, it is a drag (a scroll or a swipe). */
export const STORY_TAP_SLOP = 10;
/** The share of the card's width, from the start edge, where a tap goes back a card. */
export const STORY_BACK_ZONE = 0.3;

type Point = { x: number; y: number };

/**
 * What a touch on a card does, from where it went down and where it lifted (screen points): "back" in the first 30%
 * from the start edge, "next" elsewhere, or nothing when the finger moved more than STORY_TAP_SLOP, so a drag never
 * advances, goes back or closes. `x` is measured on the card, from its left edge.
 */
export function storyTap(down: Point, up: Point, x: number, width: number, rtl = false): "back" | "next" | null {
  if (Math.hypot(up.x - down.x, up.y - down.y) > STORY_TAP_SLOP) return null;
  const fromStart = rtl ? width - x : x;
  return fromStart < width * STORY_BACK_ZONE ? "back" : "next";
}

/**
 * Where a screen reader's double tap on card `index` (of `total`) goes: the next card, as a tap does, or "done" on the
 * last card (and a lone one), which does what Done does, as its hint says ("Use Done to close"). A double tap that did
 * nothing would be dishonest: TalkBack announces "double tap to activate" on every card, since the card takes taps.
 * The card takes the double tap itself, as an action. Left to the system, VoiceOver would touch the middle of the card,
 * and on a card taller than its page that point can be below the card, on Share. Null only for a card out of range.
 */
export function storyActivation(index: number, total: number): number | "done" | null {
  if (!(index >= 0 && index < total)) return null;
  return index < total - 1 ? index + 1 : "done";
}

/** How close to the end, in points, still counts as having reached it. */
export const STORY_END_SLACK = 4;

/** Whether a card is taller than its page, so it scrolls. */
export function storyOverflows(contentHeight: number, pageHeight: number): boolean {
  return pageHeight > 0 && contentHeight - pageHeight > STORY_END_SLACK;
}

/**
 * Whether to show the fade at the top of a card: it overflows and has been scrolled down, so its words run under the
 * date line above it. The mirror of storyMoreBelow. A card at its top (or one that fits) has nothing above.
 */
export function storyMoreAbove(contentHeight: number, pageHeight: number, scrolled: number): boolean {
  return storyOverflows(contentHeight, pageHeight) && scrolled > STORY_END_SLACK;
}

/** Whether to show the cue that more of the card is below: it overflows and has not been scrolled to its end. */
export function storyMoreBelow(contentHeight: number, pageHeight: number, scrolled: number): boolean {
  return storyOverflows(contentHeight, pageHeight) && scrolled + pageHeight < contentHeight - STORY_END_SLACK;
}
