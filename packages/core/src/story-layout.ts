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
