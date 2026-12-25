// Logger small batch 7: the screen only renders the rules in core (logger-small-batch-7.test.mjs there).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const logger = readFileSync(join(import.meta.dir, "../src/app/logger/index.tsx"), "utf8");
const focusView = logger.slice(logger.indexOf("function FocusView("), logger.indexOf("function ExerciseHeader("));
const logScreen = logger.slice(logger.indexOf("function Logger("), logger.indexOf("function FocusView("));

describe("1. Start set is kept clear of the rest bar", () => {
  test("the Start set row is measured, and the list scrolls by clearOfRestBar in core, once, as each rest's bar arrives", () => {
    expect(logger).toContain('<View ref={bounds?.startRow} collapsable={false} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>');
    expect(focusView).toContain("const y = clearOfRestBar({");
    expect(focusView).toContain("offset: scrollOffsetOf({ y: cardY.current, top: top.top, listTop: area.top }),");
    // Keyed on the rest's start, so a rest started during a rest moves too; and only once the bar has been measured,
    // so the list's room for it is there on the first rest of a workout.
    expect(focusView).toContain("const restKey = w.rest && barRoom ? `${w.rest.afterSetId}:${w.rest.startedAt}` : null;");
    expect(focusView).toContain("}, [restKey, bounds]);");
    expect(logScreen).toContain("<FocusView w={w} now={now} onFinish={confirmFinish} barRoom={restHeight > 0} />");
    expect(logScreen).toContain("paddingBottom: (w.rest ? restHeight + space.lg : 40) + insets.bottom");
    // Not with the keypad up (the bar is under it), and no animation with Reduce Motion.
    expect(focusView).toContain("if (keyboardIsUp()) return;");
    expect(focusView).toContain("scrollTo({ y, animated: !reduceMotion })");
  });
});

describe("3. the finish confirmation names sets the member started and did not tick", () => {
  test("main's line as before, then core's line only when there is one, joined by core", () => {
    expect(logScreen).toContain('const usual = credit.closes ? tx("screens:logger.index.setsNotDoneAreLeft") : tx("screens:logger.index.performanceClosesAtHalfYour");');
    expect(logScreen).toContain("Alert.alert(title, finishAlertMessage([usual, finishUntickedLine(setsStartedNotTicked(w))]), [");
    // Finishing itself is unchanged: the same end(), the same finish.
    expect(logScreen).toContain('if (finish() === "finished") haptic.success();');
  });
});
