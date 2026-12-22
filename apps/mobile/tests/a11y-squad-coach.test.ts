// Accessibility in Squad chats, 1v1 and challenge cards, and the coach (ux-audit A-026 to A-032). These live in which
// prop or token a screen uses, so they are checked on the source.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(import.meta.dir, "../src", path), "utf8");
const chat = read("app/squad/chat/[id].tsx");
const coach = read("app/coach/index.tsx");

describe("chat", () => {
  test("Join sits outside the message bubble, so a screen reader can reach it (A-026)", () => {
    const bubble = chat.slice(chat.indexOf("function Bubble"), chat.indexOf("function Composer"));
    const bubbleEnd = bubble.indexOf("</Pressable>");
    const join = bubble.indexOf('accessibilityLabel={t("screens:squad.chatId.joinTheSession")}');
    expect(join).toBeGreaterThan(bubbleEnd);
  });

  test("reaction chips reach 44 pt with their slop, and quick messages are 44 pt (A-027, A-028)", () => {
    expect(chat).toMatch(/reactionSpoken[^\n]*hitSlop=\{6\}\s*\n\s*style=\{\{[^}]*minHeight: 32/);
    expect(chat).toMatch(/QUICK_ACTIONS\.map[\s\S]{0,400}minHeight: 44/);
  });

  test("new messages from others are said as they arrive (A-029)", () => {
    expect(chat).toContain("arrivedFromOthers(list, seen.current, me)");
    expect(chat).toContain("useAnnounce(arrived?.words, { attempt: arrived?.n })");
    expect(chat).toContain("{spoken}");
  });

  test("Send is disabled, not just faded, with nothing typed", () => {
    expect(chat).toContain('variant="accent" disabled={!body.trim()}');
    expect(chat).not.toContain("0.45");
  });
});

describe("coach", () => {
  test("the finished reply is said once (A-029)", () => {
    expect(coach).toContain('t("screens:squadCoachAccess.coachReply", { body: live.text })');
    expect(coach).toContain("useAnnounce(reply?.words, { attempt: reply?.n })");
    expect(coach).toContain("{spoken}");
  });

  test("Send is disabled, not just faded, with nothing typed (A-031)", () => {
    expect(coach).toContain('variant="accent" disabled={!body.trim()} onPress={send}');
    expect(coach).not.toContain("0.45");
  });

  test("the coach button says coach, not AI, in text colour (A-032)", () => {
    const button = read("components/CoachButton.tsx");
    expect(button).not.toContain("Sparkles");
    expect(button).toContain("<MessageCircleQuestionMark size={20} color={c.text} />");
  });
});

describe("1v1 and challenge cards", () => {
  test("who is ahead is in words too, and the mark is accentMark (A-030)", () => {
    const card = read("components/squad/OneOnOneCard.tsx");
    expect(card).toContain('borderColor: s.ahead ? c.accentMark : c.surface2');
    expect(card).toContain('t("screens:squadCoachAccess.ahead")');
    expect(card).toContain("screens:squadCoachAccess.youAhead");
    expect(card).toContain("screens:squadCoachAccess.themAhead");
  });

  test("the challenge bar fill is accentMark, not brand purple, so it shows in dark", () => {
    expect(read("components/squad/ChallengeCard.tsx")).toContain("backgroundColor: share >= 1 ? c.success : c.accentMark");
  });
});
