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
    // A chat that loaded empty still says its first message; a burst is said as the newest few and a count.
    expect(chat).toContain("seen.current = newest ?? (loaded ? NOTHING_SEEN : undefined)");
    expect(chat).toContain("const words = arrivalLine(fresh)");
    // Only while this chat is on screen.
    expect(chat).toContain("if (!fresh.length || !focused.current) return;");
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

  test("the not-medical-advice line takes the full width at accessibility text sizes", () => {
    expect(coach).toContain("const { fontScale } = useWindowDimensions();\n  const stackHeader = stackBesideFigure(fontScale);");
    expect(coach).toContain('flexDirection: stackHeader ? "column" : "row"');
    expect(coach).toContain('style={{ flexGrow: stackHeader ? 0 : 1, flexShrink: 1, flexBasis: stackHeader ? "auto" : 0 }}>{t("coach:screen.notAdvice")}');
    expect(coach).not.toContain('style={{ flex: 1 }}>{t("coach:screen.notAdvice")}');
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

  test("Chats beside it in the Squad header is two bubbles, so the two icons differ", () => {
    const squad = read("app/(tabs)/squad/index.tsx");
    expect(squad).toContain("<MessagesSquare size={22} color={c.text} />");
    expect(squad).not.toMatch(/<MessageCircle\b/);
  });
});

describe("1v1 and challenge cards", () => {
  test("the mark and the spoken line come from core for the card's stage, in words too, in accentMark (A-030)", () => {
    const card = read("components/squad/OneOnOneCard.tsx");
    expect(card).toContain("headToHead(stage, x.metric, x.myScore, x.theirScore, x.them.firstName)");
    expect(card).toContain("accessibilityLabel={shown.spoken}");
    expect(card).toContain("borderColor: s.mark ? c.accentMark : c.surface2");
    // Both the live and the settled card pass their stage in, so a finished 1v1 never says "Ahead".
    expect(card.match(/<HeadToHead item=\{x\} stage=\{stage\} \/>/g)?.length).toBe(2);
    expect(card).not.toContain("<HeadToHead item={x} />");
    // The mark's line is always laid out, so the card keeps its height, and the icon grows with the text.
    expect(card).toContain("opacity: s.mark ? 1 : 0");
    expect(card).toContain("const { stacked, icon, fit } = headToHeadLayout(useWindowDimensions().fontScale);");
  });

  test("the tiles follow a text size change while the screen is open, with no fixed height that clips", () => {
    const card = read("components/squad/OneOnOneCard.tsx");
    // Every flex value is set in both layouts: going back to side by side leaves no stale basis.
    expect(card).toContain('flexGrow: stacked ? 0 : 1, flexShrink: stacked ? 0 : 1, flexBasis: stacked ? "auto" : 0, minWidth: 0');
    expect(card).not.toContain("flex: stacked ? undefined : 1");
    // Keyed by the text size, so a score fitted to its width measures again.
    expect(card).toContain("key={`${s.key}-${fit}`}");
    expect(card).toContain("adjustsFontSizeToFit");
    // The Me dot grows if it must; nothing in the card has a fixed height.
    expect(card).toContain("minWidth: 32, minHeight: 32");
    expect(card).not.toMatch(/\bheight: \d/);
    expect(card).not.toContain("allowFontScaling={false}");
  });

  test("the challenge bar fill is accentMark, not brand purple, so it shows in dark", () => {
    expect(read("components/squad/ChallengeCard.tsx")).toContain("backgroundColor: share >= 1 ? c.success : c.accentMark");
  });
});
