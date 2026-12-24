// The coach chat's one scroll decision (review 7 and the UX re-check): it follows new content to the end, a new change
// card included once laid out; a refused reason on an older card is shown and not pulled away by the end; a reveal
// never waits on after the chat has moved on.
import { describe, expect, test } from "bun:test";
import { chatScroller, chatSignature } from "../src/lib/chat-scroll";

const row = (key: string, body: string, changes: unknown[] = [], writing = false) => ({ key, body, changes, writing });

describe("chatScroller", () => {
  test("new content, and a new change card laid out, scroll to the end", () => {
    const s = chatScroller();
    const rows = [row("a", "Hi"), row("b", "Steady.")];
    s.seen(chatSignature(rows));
    expect(s.next(rows.map((r) => r.key))).toEqual({ kind: "end" });
    // The card arrives on the last reply: a new signature, so its layout scrolls to the end too.
    const withCard = [row("a", "Hi"), row("b", "Steady.", [{}])];
    expect(chatSignature(withCard)).not.toBe(chatSignature(rows));
    s.seen(chatSignature(withCard));
    expect(s.next(withCard.map((r) => r.key))).toEqual({ kind: "end" });
    expect(s.next(withCard.map((r) => r.key))).toEqual({ kind: "end" });
  });

  test("a refusal on an older card shows that card, and the end does not pull it away", () => {
    const s = chatScroller();
    const rows = [row("a", "Hi"), row("b", "Steady.", [{}]), row("c", "Thanks"), row("d", "Any time.")];
    s.seen(chatSignature(rows));
    s.reveal("b");
    expect(s.next(rows.map((r) => r.key))).toEqual({ kind: "index", index: 1 });
    // The content grew with the reason, and the card was laid out again: no scroll to the end after it.
    s.seen(chatSignature(rows));
    expect(s.next(rows.map((r) => r.key))).toBeNull();
    expect(s.next(rows.map((r) => r.key))).toBeNull();
    // A new message: the chat follows the end again.
    const more = [...rows, row("e", "Next")];
    s.seen(chatSignature(more));
    expect(s.next(more.map((r) => r.key))).toEqual({ kind: "end" });
  });

  test("a refusal on the last card scrolls to the end", () => {
    const s = chatScroller();
    const rows = [row("a", "Hi"), row("b", "Steady.", [{}])];
    s.seen(chatSignature(rows));
    s.reveal("b");
    expect(s.next(rows.map((r) => r.key))).toEqual({ kind: "end" });
  });

  test("a reveal never waits on: once used, or once the chat moves on, it is gone", () => {
    const s = chatScroller();
    const rows = [row("a", "Hi", [{}]), row("b", "Later")];
    s.seen(chatSignature(rows));
    s.reveal("a");
    const more = [...rows, row("c", "New")];
    s.seen(chatSignature(more));
    expect(s.next(more.map((r) => r.key))).toEqual({ kind: "end" });
    // A row no longer there: nothing.
    s.reveal("gone");
    expect(s.next(more.map((r) => r.key))).toBeNull();
  });
});
