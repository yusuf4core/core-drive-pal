// Logger small batch 8: the screen only renders the rules in core (logger-small-batch-8.test.mjs there).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const logger = readFileSync(join(import.meta.dir, "../src/app/logger/index.tsx"), "utf8");
const focusView = logger.slice(logger.indexOf("function FocusView("), logger.indexOf("function ExerciseHeader("));
const guard = logger.slice(logger.indexOf("function guardPressFocus("), logger.indexOf("const SET_CLOCK_MAX_SCALE"));

describe("1. quick taps between number fields", () => {
  test("a tap's late request for focus is dropped by core's rule, iOS only, with no waiting", () => {
    expect(guard).toContain('if (Platform.OS !== "ios" || guarded.has(node)) return;');
    expect(guard).toContain("if (!sendsPressFocus(press, performance.now())) return;");
    // Nothing waits: no timer decides where the keyboard goes.
    expect(guard).not.toMatch(/setTimeout|requestAnimationFrame/);
    expect(logger).toContain("onPress={(e) => { pending.current = { releasedAt: e.nativeEvent.timestamp }; }}");
    expect(logger).toContain("if (node) guardPressFocus(node, pending, requestSent);");
    // A focus with no request of its own selects the figure.
    expect(logger).toContain('if (Platform.OS === "ios" && selectOnFocus(requestSent.current)) input.current?.setSelection(0, shown.length);');
    // Return (the field chain) still focuses the next field through its own ref.
    expect(logger).toContain("chain?.ref(node);");
  });
});

describe("2. List view keeps Start and the tick clear of the rest bar", () => {
  test("List view uses the same one move as Focus view, on the open set's row", () => {
    expect(focusView).toContain("function ListView(");
    // Batch 9: after a switch of view, the switch's move stands in for the first rest move (one move, never two).
    expect(focusView).toContain("useRestBarMove({ w, barRoom, card, cardY, switched });");
    expect(logger).toContain("<ListView w={w} now={now} barRoom={restHeight > 0} />");
    expect(logger).toContain('const startRow = w.view === "list" && isFocus && !s.done ? bounds?.startRow : undefined;');
  });
});

describe("3. moving on keeps the next exercise's name in view, in one move", () => {
  test("core decides which move; the rest bar's move carries the name", () => {
    expect(focusView).toContain("const move = movedOnScroll({ before, now: exKey, fromUpNext: exKey !== null && opened.current === exKey, newRest });");
    expect(focusView).toContain("nameTop: showName ? top.top : undefined,");
    expect(focusView).toContain("useRestBarMove({ w, barRoom, card, cardY, nameWithRest, switched });");
  });
});

describe("4. Up next says a set is in progress", () => {
  test("in the existing row, with existing words and colour, and to a screen reader as the row's value", () => {
    expect(focusView).toContain("const running = upNextRunning(e, w.activeSetId);");
    expect(focusView).toContain('{running ? <Text variant="caption" tone="accent">{tx("screens:logger.index.inProgress", { clock: formatClock(activeSetElapsedSec(w, now)) })}</Text> : null}');
    expect(focusView).toContain("accessibilityValue={running ? { text: upNextRunningSpoken(restDurationWords(activeSetElapsedSec(w, now))) } : undefined}");
  });
});
