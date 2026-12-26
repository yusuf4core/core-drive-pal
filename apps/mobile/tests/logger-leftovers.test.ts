// Logger leftovers (after #219): the screen wiring. The rules are in core (logger-leftovers.test.mjs).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (p: string) => readFileSync(join(import.meta.dir, "../src", p), "utf8");
const logger = read("app/logger/index.tsx");
const focusView = logger.slice(logger.indexOf("function FocusView("), logger.indexOf("function ExerciseHeader("));
const controls = logger.slice(logger.indexOf("function SetControls("), logger.indexOf("function Stepper("));

describe("5. a Done press swallowed by the half-second guard", () => {
  test("gives the lightest haptic and nothing else", () => {
    expect(controls).toContain('if (press === "ignore") return void haptic.selection();');
    // Nothing visual: the button is never disabled or restyled by the guard.
    expect(controls).not.toMatch(/disabled=\{[^}]*(DONE_GUARD|doneReady|ignore)/);
  });

  test("the haptics helper follows the member's Haptics setting", () => {
    const haptics = read("lib/haptics.ts");
    expect(haptics).toContain("const on = () => Platform.OS !== \"web\" && currentPrefs().haptics;");
    expect(haptics).toContain("selection: () => on() && safe(Haptics.selectionAsync()),");
  });
});

describe("2. an exercise opened from Up next shows its set and fields", () => {
  test("only the Up next press asks for it, and it scrolls once, with no animation", () => {
    expect(focusView).toContain("onPress={() => { opened.current = e.key; apply((x) => focusExercise(x, e.key)); }}");
    expect(focusView).toContain("if (exKey === null || opened.current !== exKey) return;\n    opened.current = null;");
    expect(focusView).toContain("const y = openedExerciseScroll({ cardTop: top.top, visibleTop: area.top, cardY: cardY.current, gap: space.lg });");
    expect(focusView).toContain("if (y !== null) bounds?.scroll.current?.scrollTo({ y, animated: false });");
    // Three scrolls in all: this one, the one that keeps Start set clear of the rest bar as it arrives (batch 7), and
    // the one at a switch of view (batch 9).
    expect(focusView.match(/scrollTo\(/g)?.length).toBe(3);
    expect(focusView).toContain("}, [exKey, bounds]);");
  });

  test("with the keypad up, the scroll comes only after the keyboard has finished closing", () => {
    // Ordering: the rule in core picks the moment; with the keyboard up the jump is handed to afterKeyboardCloses,
    // which waits for the keyboard's own did-hide (not a timer), and is cancelled if the exercise changes again.
    expect(focusView).toContain('const stop = openedExerciseScrollWhen(keyboardIsUp()) === "now" ? (jump(), () => {}) : afterKeyboardCloses(jump);');
    expect(focusView.indexOf("const jump = () => {")).toBeLessThan(focusView.indexOf("const stop = openedExerciseScrollWhen("));
    expect(focusView).toContain("stop();\n      cancelAnimationFrame(frame);");
    expect(focusView).not.toMatch(/setTimeout\(jump/);
    const keyboard = read("ui/keyboard.tsx");
    const after = keyboard.slice(keyboard.indexOf("export function afterKeyboardCloses("), keyboard.indexOf("/** Whether the keyboard is up (or on its way up). */"));
    expect(after).toContain("void KeyboardController.dismiss().then(() => {\n    if (live) then();");
    expect(after).not.toContain("setTimeout");
    // dismiss() resolves on the keyboard's did-hide event (react-native-keyboard-controller).
    const lib = readFileSync(join(import.meta.dir, "../node_modules/react-native-keyboard-controller/src/module.ts"), "utf8");
    expect(lib).toContain('KeyboardEvents.addListener("keyboardDidHide", () => {\n      resolve(undefined);');
  });

  test("the card is measured where it is in the list", () => {
    expect(focusView).toContain("<View ref={card} collapsable={false} onLayout={(e) => { cardY.current = e.nativeEvent.layout.y; }}>");
  });
});

describe("3. a dot never starts or ends a line", () => {
  test("the logger header and the session preview lay out their parts with DotLine", () => {
    expect(logger).toContain("<DotLine parts={liveExerciseParts(e, view)} />");
    expect(read("app/session/[dayId].tsx")).toContain("<DotLine parts={targetSummaryParts(");
    expect(logger).not.toContain("keepDotWithNext");
    expect(read("app/session/[dayId].tsx")).not.toContain("keepDotWithNext");
  });

  test("each part carries the dot before it, and the row is pulled back by one dot and clipped", () => {
    const dot = read("ui/DotLine.tsx");
    expect(dot).toContain('style={{ overflow: "hidden" }}');
    expect(dot).toContain('flexDirection: "row", flexWrap: "wrap", marginStart: -dotWidth');
    expect(dot).toContain("<Text variant={variant} tone={tone} onLayout={i === 0 ? (e) => setDotWidth(e.nativeEvent.layout.width) : undefined}>{GAP}</Text>");
    expect(dot).toContain("const GAP = `\\u00a0${DOT}\\u00a0`;");
    // Read as one line, with the words as written.
    expect(dot).toContain("accessibilityLabel={spoken}");
    // Unseen for the one frame before the dot is measured, so no dot shows at a line start.
    expect(dot).toContain("opacity: dotWidth > 0 ? 1 : 0");
  });
});

describe("4. the set rows stay put when a set starts", () => {
  test("the clock takes the tick's place beside Done, never a line under it", () => {
    const row = controls.slice(controls.indexOf('<View ref={bounds?.startRow} collapsable={false} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>'), controls.indexOf("{note ? ("));
    expect(row).toContain('<Text variant="title" maxFontSizeMultiplier={SET_CLOCK_MAX_SCALE}');
    expect(row).toContain('fontVariant: ["tabular-nums"]');
    expect(row).toContain('accessibilityRole="timer"');
    expect(controls).not.toContain('<Text variant="display"');
  });

  test("the running row adds no clock line where the clock already shows beside Done", () => {
    expect(logger).toContain('{active && !(w.view === "focus" && isFocus) ? <Text variant="caption" tone="accent">{tx("screens:logger.index.inProgress"');
  });
});

describe("7. the note's place knows where the set label ends", () => {
  test("the label's height is measured, and the line above it is passed to notePlace", () => {
    expect(controls).toContain("onLayout={(e) => { labelHeight.current = e.nativeEvent.layout.height; }}");
    expect(controls).toContain("lineAboveBottom: labelHeight.current > 0 ? fields.top - space.md - labelHeight.current - space.md : null,");
  });
});

describe("8. the note stays while the field shows what the set does not hold", () => {
  test("held over at its time, it goes at the next key that is not refused, on leaving the field, or on + or −", () => {
    expect(controls).toContain("if (noteOff.current?.()) heldOver.current = true;\n    else dropNote();");
    expect(controls).toContain("const fieldEdited = () => {\n    if (heldOver.current) dropNote();\n  };");
    expect(logger.match(/onEdited=\{fieldEdited\}/g)?.length).toBe(2);
    expect(logger.match(/onMoved=\{dropNote\}/g)?.length).toBe(2);
  });

  test("it is said once: a refusal with the same words while held over keeps it without a second announcement", () => {
    expect(controls).toContain("if (noteShown.current === text) return;");
    expect(controls.match(/setNoteCue\(/g)?.length).toBe(1);
  });
});
