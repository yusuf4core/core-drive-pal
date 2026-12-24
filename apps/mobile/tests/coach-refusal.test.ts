// The coach's plan change, when Apply is refused (review 5, must-fix 2). The reason shows on the change's own card.
// accessibilityLiveRegion works on Android only, so on iOS the reason is read out as well, as the toast it replaced
// was (the pattern body/target.tsx uses). A refusal is cleared when the plan or the suggestions change, so a change
// another one has since made possible is not left marked as refused.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const screen = readFileSync(join(import.meta.dir, "../src/app/coach/index.tsx"), "utf8");
const squash = (s: string) => s.replace(/\s+/g, " ");
const changes = squash(screen.slice(screen.indexOf("function PlanChanges("), screen.indexOf("function Composer(")));

describe("a refused coach change", () => {
  test("is read out on iOS, with the same words the card shows", () => {
    const refusedAt = changes.indexOf("if (!result.ok) {");
    const branch = changes.slice(refusedAt, changes.indexOf("save.mutate(", refusedAt));
    expect(branch).toContain('if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(result.reason);');
    expect(branch).toContain("setRefused((r) => ({ ...r, [i]: result.reason }))");
    // Said once per refusal: the screen has no other call that could say it again.
    expect(screen.match(/AccessibilityInfo\.announceForAccessibility\(/g)?.length).toBe(1);
  });

  test("on Android the card's line is a polite live region, and only that line", () => {
    expect(changes).toContain('<Text variant="caption" tone="danger" accessibilityLiveRegion="polite">{refused[i]}</Text>');
    expect(changes.match(/accessibilityLiveRegion=/g)?.length).toBe(1);
  });

  test("is brought into view above the message bar from where it is on screen, the first time, without animation under Reduce Motion (round 8)", () => {
    const all = squash(screen);
    // The end stops pulling; the same line again is shown at once, a new or different one (keyed by its words, so laid
    // out afresh) once it is laid out.
    expect(changes).toContain("onRefused(); if (refused[i] === result.reason) onReason(lines.current[i] ?? null); else showWhenLaidOut.current = i;");
    expect(changes).toContain("<View key={refused[i]} ref={(v) => { lines.current[i] = v; }} onLayout={() => { if (showWhenLaidOut.current !== i) return; showWhenLaidOut.current = null; onReason(lines.current[i] ?? null); }}>");
    // Measured on the next frame against the list on screen (the list's own row heights lag a card that has just grown),
    // and moved only when it is not already fully in view (revealOffset).
    expect(all).toContain("const bringIntoView = (line: Line) => requestAnimationFrame(() => {");
    expect(all).toContain("scroll.measureInWindow((_x, listTop, _w, listHeight) => line.measureInWindow(");
    expect(all).toContain("if (y !== null) scroll.scrollTo({ y, animated: !reduceMotion });");
    expect(all).toContain("onScroll={(e) => { scrollY.current = e.nativeEvent.contentOffset.y; }}");
    expect(all).toContain("renderItem={({ item }) => <Bubble row={item} onRefused={scroller.reveal} onReason={bringIntoView} onLaidOut={scrollNow} />}");
    // The end: the scroll view's own (its real content size), on the next frame, only while following.
    expect(all).toContain('if (scroller.next() === "end") requestAnimationFrame(() => list.current?.getNativeScrollRef()?.scrollToEnd({ animated: !reduceMotion }));');
    expect(all).toContain("onContentSizeChange={scrollNow}");
    expect(all).toContain('<View style={{ width: "88%", gap: space.sm }} onLayout={onLaidOut}>');
    expect(all).toContain("scroller.seen(chatSignature(rows));");
    expect(all.match(/scrollToEnd\(/g)?.length).toBe(1);
    expect(all).not.toContain("scrollToIndex(");
    expect(all).not.toContain("animated: true");
  });

  test("is cleared when the plan or the suggestions change, and after a change is applied", () => {
    expect(changes).toContain("useEffect(() => setRefused({}), [prog, row.changes]);");
    const ok = changes.slice(changes.indexOf("onSuccess: () => {"));
    expect(ok.slice(0, ok.indexOf("toast("))).toContain("setRefused({});");
  });
});
