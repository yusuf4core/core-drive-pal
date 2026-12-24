// Where the coach chat scrolls, decided in one place so two scrolls never fight: the chat follows its newest content to
// the end, and a refused change's reason on an older card is brought into view instead, without the end pulling it
// away again. The screen asks after each content size change and after a card or a reason is laid out.

export type ChatScrollTarget = { kind: "end" } | { kind: "index"; index: number } | null;

export type ChatScroller = {
  /** On each render: what the newest content is. New content at the end means follow the end again. */
  seen: (signature: string) => void;
  /** A refusal on a row: show that row's reason next, and stop following the end until new content arrives. */
  reveal: (key: string) => void;
  /** After the content grew, or a card or a reason was laid out: where to scroll now, if anywhere. */
  next: (keys: readonly string[]) => ChatScrollTarget;
};

/** The newest content of a chat, as `seen` compares it: a new message, more words, or its change cards appearing. */
export function chatSignature(rows: ReadonlyArray<{ key: string; body: string; changes: readonly unknown[]; writing?: boolean }>): string {
  const last = rows.at(-1);
  return last ? `${rows.length}:${last.key}:${last.body.length}:${last.changes.length}:${last.writing ? 1 : 0}` : "0";
}

export function chatScroller(): ChatScroller {
  let signature: string | null = null;
  let follow = true;
  let pending: string | null = null;
  return {
    seen(next) {
      if (next === signature) return;
      signature = next;
      follow = true;
      // A reveal still waiting for its line is dropped: the chat has moved on.
      pending = null;
    },
    reveal(key) {
      pending = key;
      follow = false;
    },
    next(keys) {
      if (pending !== null) {
        const index = keys.indexOf(pending);
        pending = null;
        if (index < 0) return null;
        return index === keys.length - 1 ? { kind: "end" } : { kind: "index", index };
      }
      return follow ? { kind: "end" } : null;
    },
  };
}
