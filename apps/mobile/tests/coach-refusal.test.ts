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
    expect(changes).toContain('<Text key={refused[i]} variant="caption" tone="danger" accessibilityLiveRegion="polite" onLayout={onLaidOut}>{refused[i]}</Text>');
    expect(changes.match(/accessibilityLiveRegion=/g)?.length).toBe(1);
  });

  test("is brought into view above the message bar by the one scroll decision, without animation under Reduce Motion (review 7)", () => {
    const all = squash(screen);
    // The same line at once; a new or different one (keyed by its words, so laid out afresh) once it is laid out.
    expect(changes).toContain("onRefused(refused[i] === result.reason);");
    expect(all).toContain("renderItem={({ item }) => <Bubble row={item} onRefused={(now) => reveal(item.key, now)} onLaidOut={scrollNow} />}");
    // Every scroll goes through chatScroller: the content growing, a card or a reason laid out, a refusal.
    expect(all).toContain("onContentSizeChange={scrollNow}");
    expect(all).toContain('<View style={{ width: "88%", gap: space.sm }} onLayout={onLaidOut}>');
    expect(all).toContain("scroller.seen(chatSignature(rows));");
    expect(all.match(/scrollToEnd\(/g)?.length).toBe(2);
    expect(all.match(/scrollToIndex\(/g)?.length).toBe(1);
    for (const call of all.match(/scrollTo(?:End|Index)\(\{[^}]*\}\)/g) ?? []) expect(call).toContain("animated: !reduceMotion");
    expect(all).toContain("onScrollToIndexFailed={() => list.current?.scrollToEnd({ animated: !reduceMotion })}");
    expect(all).not.toContain("animated: true");
  });

  test("is cleared when the plan or the suggestions change, and after a change is applied", () => {
    expect(changes).toContain("useEffect(() => setRefused({}), [prog, row.changes]);");
    const ok = changes.slice(changes.indexOf("onSuccess: () => {"));
    expect(ok.slice(0, ok.indexOf("toast("))).toContain("setRefused({});");
  });
});
