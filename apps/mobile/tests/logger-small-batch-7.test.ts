// Logger small batch 7: the screen only renders the rules in core (logger-small-batch-7.test.mjs there).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const logger = readFileSync(join(import.meta.dir, "../src/app/logger/index.tsx"), "utf8");
const focusView = logger.slice(logger.indexOf("function FocusView("), logger.indexOf("function ExerciseHeader("));
const logScreen = logger.slice(logger.indexOf("function Logger("), logger.indexOf("function FocusView("));

describe("1. Start set is kept clear of the rest bar", () => {
  test("the Start set row is measured, and the list scrolls by clearOfRestBar in core, once, as the bar arrives", () => {
    expect(logger).toContain('<View ref={bounds?.startRow} collapsable={false} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>');
    expect(focusView).toContain("const y = clearOfRestBar({");
    expect(focusView).toContain("offset: scrollOffsetOf({ y: cardY.current, top: top.top, listTop: area.top }),");
    expect(focusView).toContain("}, [restOn, bounds]);");
    // Not with the keypad up (the bar is under it), and no animation with Reduce Motion.
    expect(focusView).toContain("if (keyboardIsUp()) return;");
    expect(focusView).toContain("scrollTo({ y, animated: !reduceMotion })");
  });
});

describe("3. the finish confirmation says which sets won't be saved", () => {
  test("one line from core, after the Performance line when there is one", () => {
    expect(logScreen).toContain('const unticked = finishUntickedLine(setsNotSaved(w)) ?? tx("screens:logger.index.setsNotDoneAreLeft");');
    expect(logScreen).toContain('Alert.alert(title, credit.closes ? unticked : `${tx("screens:logger.index.performanceClosesAtHalfYour")}\\n\\n${unticked}`, [');
    // Finishing itself is unchanged: the same end(), the same finish.
    expect(logScreen).toContain('if (finish() === "finished") haptic.success();');
  });
});
