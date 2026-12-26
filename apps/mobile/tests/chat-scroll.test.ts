// The coach chat's one scroll decision (review 7, UX looks in rounds 7 and 8): it follows new content to the end, a new
// change card included once laid out; a refused reason is brought into view from where it is on screen, only when it is
// not already fully in view, and the end does not pull it away until new content arrives.
import { describe, expect, test } from "bun:test";
import { chatScroller, chatSignature, revealOffset } from "../src/lib/chat-scroll";

const row = (key: string, body: string, changes: unknown[] = [], writing = false) => ({ key, body, changes, writing });

describe("chatScroller", () => {
  test("new content, and a new change card laid out, scroll to the end", () => {
    const s = chatScroller();
    const rows = [row("a", "Hi"), row("b", "Steady.")];
    s.seen(chatSignature(rows));
    expect(s.next()).toBe("end");
    // The card arrives on the last reply: a new signature, so its layout scrolls to the end too.
    const withCard = [row("a", "Hi"), row("b", "Steady.", [{}])];
    expect(chatSignature(withCard)).not.toBe(chatSignature(rows));
    s.seen(chatSignature(withCard));
    expect(s.next()).toBe("end");
    expect(s.next()).toBe("end");
  });

  test("after a refusal the end does not pull the reason away, until new content arrives", () => {
    const s = chatScroller();
    const rows = [row("a", "Hi"), row("b", "Steady.", [{}]), row("c", "Thanks"), row("d", "Any time.")];
    s.seen(chatSignature(rows));
    s.reveal();
    // The content grew with the reason, and the card was laid out again: no scroll to the end after it.
    s.seen(chatSignature(rows));
    expect(s.next()).toBeNull();
    expect(s.next()).toBeNull();
    // A new message: the chat follows the end again.
    const more = [...rows, row("e", "Next")];
    s.seen(chatSignature(more));
    expect(s.next()).toBe("end");
  });
});

describe("revealOffset", () => {
  // The list from 100 to 700 on screen (the message bar starts at 700), scrolled to 400, a 16 pt margin.
  const at = (top: number, bottom: number) => revealOffset({ listTop: 100, listBottom: 700, top, bottom, offset: 400, margin: 16 });

  test("a reason already fully in view: nothing moves", () => {
    expect(at(300, 340)).toBeNull();
    expect(at(100, 700)).toBeNull();
  });

  test("a reason under the message bar: scrolled up until its bottom is a margin above the bar", () => {
    // Half under the bar (the round 8 look): 690 to 730 needs 46 pt.
    expect(at(690, 730)).toBe(446);
    // Wholly under it.
    expect(at(760, 800)).toBe(516);
  });

  test("a reason taller than the list keeps its top in view", () => {
    expect(at(600, 1400)).toBe(400 + 600 - 100 - 16);
  });

  test("a reason above the list: scrolled down until its top is a margin below the list's top, never past the start", () => {
    expect(at(60, 100)).toBe(400 - 40 - 16);
    expect(revealOffset({ listTop: 100, listBottom: 700, top: 0, bottom: 40, offset: 30, margin: 16 })).toBe(0);
  });
});
