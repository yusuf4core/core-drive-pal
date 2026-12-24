// Where the coach chat scrolls, decided in one place so two scrolls never fight: the chat follows its newest content to
// the end, and a refused change's reason is brought into view instead, without the end pulling it away again. The
// screen asks after each content size change and after a card is laid out, and measures a reason on screen to show it.
//
// Both scrolls work from where things are on screen, never from the list's own record of its rows' heights: that record
// catches up a moment after a card grows, so a scroll worked out from it stopped short (UX looks, rounds 7 and 8: the
// chat opened about 130 pt short of the end, and a first refusal put its reason under the message bar).

export type ChatScroller = {
  /** On each render: what the newest content is. New content at the end means follow the end again. */
  seen: (signature: string) => void;
  /** A refusal: its reason is brought into view (revealOffset), and the end stops pulling until new content arrives. */
  reveal: () => void;
  /** After the content grew or a card was laid out: whether to scroll to the end now. */
  next: () => "end" | null;
};

/** The newest content of a chat, as `seen` compares it: a new message, more words, or its change cards appearing. */
export function chatSignature(rows: ReadonlyArray<{ key: string; body: string; changes: readonly unknown[]; writing?: boolean }>): string {
  const last = rows.at(-1);
  return last ? `${rows.length}:${last.key}:${last.body.length}:${last.changes.length}:${last.writing ? 1 : 0}` : "0";
}

export function chatScroller(): ChatScroller {
  let signature: string | null = null;
  let follow = true;
  return {
    seen(next) {
      if (next === signature) return;
      signature = next;
      follow = true;
    },
    reveal() {
      follow = false;
    },
    next() {
      return follow ? "end" : null;
    },
  };
}

/**
 * Where to scroll the chat so a line is fully in view, from where the list and the line are on screen now (window
 * points) and the list's scroll offset: its bottom `margin` above the list's bottom (the message bar), or its top
 * `margin` below the list's top when it is above. Never so far that its top goes out of view. Null when it is already
 * fully in view: then nothing moves.
 */
export function revealOffset(at: { listTop: number; listBottom: number; top: number; bottom: number; offset: number; margin: number }): number | null {
  const { listTop, listBottom, top, bottom, offset, margin } = at;
  if (top >= listTop && bottom <= listBottom) return null;
  if (top < listTop) return Math.max(0, offset - (listTop - top) - margin);
  const down = bottom + margin - listBottom;
  const most = top - listTop - margin;
  return offset + Math.max(0, Math.min(down, most));
}
