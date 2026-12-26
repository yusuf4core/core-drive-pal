// A typed weight was lost or saved wrong: ticking while the field was focused saved the old weight, the typed text
// carried on to the next set, and every attempt to steer the cursor from JavaScript (refusing a key, putting the cursor
// at the end, holding a select-all) raced the phone's own keyboard, so a quick tap then 225 could save 5. The rules are
// core typed-field.ts (tested there); this keeps the logger on them: the field is only ever given back the text it
// last reported, the app never reads or sets the cursor, and there is no second place holding a typed number.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const logger = readFileSync(join(import.meta.dir, "../src/app/logger/index.tsx"), "utf8");
const stepper = logger.slice(logger.indexOf("function Stepper("), logger.indexOf("const SET_ROW_MIN"));
const input = stepper.slice(stepper.indexOf("<TextInput"), stepper.indexOf("/>", stepper.indexOf("<TextInput")));

describe("the logger saves what the member types", () => {
  test("each report from the field goes through report() and is saved at once", () => {
    expect(input).toContain("onChangeText={type}");
    expect(stepper).toContain("const next = report(owner, raw, decimals, max, held.current, refusedKeeps(from.current, held.current));");
    // How the typing began (over the figure, or beside it) and when each key came are read at every key (afterKey in
    // core): the app passes the time, core reads no clock.
    expect(stepper).toContain("from.current = afterKey(from.current, raw, performance.now(), decimals, max);");
    // A monotonic clock: a change to the phone's time between two keys never makes a passed figure look settled.
    expect(stepper).not.toContain("Date.now()");
    expect(stepper).toContain("keep(next.typed);");
    expect(stepper).toContain("if (next.restored && onRestore) onRestore();");
    expect(stepper).toContain("else onChange(next.commit);");
    // Every note starts with what the set now holds, “Kept” or “Saved” (refusedText in core).
    // Logger leftovers: with a way to ask whether the field still shows text the set does not hold (noteStays), and
    // any other report tells the note so it can go once held over.
    expect(stepper).toContain("if (next.why) onRefuse?.(next.why, noteFigure(next, held.current, !!placeholder), noteHeld(next, held.current), stillOff);\n    else onEdited?.();");
    // It only reads the field's text and the set: it never sets either.
    expect(stepper).toContain("const stillOff = () => noteStays({ text: editing.current && typed.current?.owner === owner ? typed.current.text : null, decimals, max, holds: current() });");
  });

  test("an empty field goes back to the figure held at the last tap (moved only by + and −); refused text never keeps a figure only passed through", () => {
    expect(stepper).toContain("const held = useRef(saved);");
    // Each field takes the held figure in its own onFocus, every time, and on every touch, from the live workout:
    // never a render's copy (Android: weight 200, type 1, reps, weight, 1351 went back to 200).
    // Batch 8: onFocus also selects the figure when no request of the field's own did (selectOnFocus, below).
    expect(input).toContain("onFocus={() => { editing.current = true; hold(current(), shown); if (Platform.OS");
    expect(input).toContain("onPressIn={() => hold(current(), shown)}");
    // Each tap starts the typing afresh from the text the field shows (typingFrom in core).
    expect(stepper).toContain("from.current = typingFrom(text);");
    expect(stepper).not.toContain("hold(saved)");
    expect(logger).toContain("current={weightNow}");
    expect(logger).toContain("current={repsNow}");
    expect(logger).toContain("return liftWeightValue(live ? kgNow(live) : s.weightKg, unit);");
    expect(logger).toContain("return (live ? findSet(live, s.id)?.set.reps : undefined) ?? s.reps;");
    expect(stepper).toContain("hold(next.commit, next.typed.text);");
    // Refused text keeps only the held figure or one that stood (refusedKeeps, tested key by key with times in core's
    // logger-small-batch-7.test.mjs): never what the set holds after a run of fast keys.
    expect(stepper).toContain("refusedKeeps(from.current, held.current))");
    expect(stepper).not.toContain("refusedKeeps(from.current, held.current, current())");
    // The weight puts back the exact kilos it held, read from the live workout at focus or after + and −.
    expect(logger).toContain("onHold={holdWeight} current={weightNow} onRestore={restoreWeight}");
    expect(logger).toContain("focusKg.current = live ? kgNow(live) : s.weightKg;");
    expect(logger).toContain("const restoreWeight = () => apply((x) => updateSet(x, s.id, { weightKg: focusKg.current }));");
  });

  test("the app never sets or reads the cursor: no selection prop, no selection handler, no cursor rules", () => {
    expect(input).not.toMatch(/\bselection=/);
    expect(input).not.toContain("onSelectionChange");
    // One exception (batch 8): a field that took the keyboard with no focus request of its own selects its figure, as
    // selectTextOnFocus would have, only at focus and only against the text the app last heard, so the phone ignores it
    // once the member has typed (selectOnFocus in core). Nothing else sets the cursor.
    const select = "if (Platform.OS === \"ios\" && selectOnFocus(requestSent.current)) input.current?.setSelection(0, shown.length);";
    expect(input).toContain(select);
    // And one named exception for focus (batch 8): the wrapper around the field's own focus request, which drops a tap's
    // late request (guardPressFocus, sendsPressFocus in core). It keeps the request it wraps and calls only that.
    const wrapper = ["const request = node.focus.bind(node);", "node.focus = () => {", "    request();\n"];
    for (const line of wrapper) expect(logger.split(line)).toHaveLength(2);
    const rest = wrapper.reduce((text, line) => text.replace(line, ""), logger.replace(select, ""));
    expect(rest).not.toMatch(/fieldSelection|cursorMoved|tappedInto|HOLD_CAP_MS|setSelection|setNativeProps|\.focus\b|\brequest\(\)|\.clear\(\)/);
    // Selecting the number on focus is the platform's own.
    expect(input).toContain("selectTextOnFocus");
  });

  test("the field is given back exactly the text it last reported while focused, otherwise the saved value", () => {
    expect(input).toContain("value={shown}");
    expect(stepper).toContain("const shown = fieldValue(typed.current, owner, savedText);");
    expect(input.match(/\bvalue=/g)).toHaveLength(1);
    expect(input).not.toContain("defaultValue");
  });

  test("on blur the field shows the saved figure; nothing waits for blur to save", () => {
    expect(input).toContain("onEndEditing={() => { editing.current = false; keep(null); onEdited?.(); }}");
    expect(logger).not.toMatch(/onEndEditing=\{\(e\)/);
    // Batch 8: blur only forgets that the field's own focus request went out (press-focus.ts in core); it saves nothing.
    const blur = "onBlur={() => { requestSent.current = false; }}";
    expect(input).toContain(blur);
    expect(logger.replace(blur, "")).not.toMatch(/onBlur=/);
  });

  test("a text not saved as typed says why, once, under the buttons, and once to a screen reader", () => {
    expect(logger).toContain("const text = refusedText(why, field, figure, held, max);");
    expect(logger).toContain("if (noteShown.current === text) return;");
    // One timer: a new note clears the old one first, unmounting clears it, and how long it holds comes from the
    // phone's text size (refusedNoteMs in core: 4 seconds from 1.35 times the default, where the note wraps).
    expect(logger).toContain("if (noteTimer.current) clearTimeout(noteTimer.current);\n    noteOff.current = off;\n    heldOver.current = false;\n    noteTimer.current = setTimeout(noteTimeUp, refusedNoteMs(fontScale));");
    // Logger leftovers: when its time is up it stays only while the field still shows text the set does not hold.
    expect(logger).toContain("if (noteOff.current?.()) heldOver.current = true;\n    else dropNote();");
    expect(logger).toContain("const dropNote = () => {\n    if (noteTimer.current) clearTimeout(noteTimer.current);\n    noteTimer.current = null;\n    noteOff.current = null;\n    heldOver.current = false;\n    noteShown.current = null;\n    noteSizes.current = { whole: 0, limit: 0, figure: 0 };\n    noteLimitNow.current = null;\n    setNote(null);\n    setNoteLimit(null);\n    setNoteShort(null);\n    setForm(\"whole\");\n    setPlace(null);\n  };");
    expect(logger).toContain("useEffect(() => () => {\n    if (noteTimer.current) clearTimeout(noteTimer.current);\n  }, []);");
    expect(logger).toContain("const { fontScale } = useWindowDimensions();");
    expect(logger.match(/noteTimer\.current = setTimeout/g)?.length).toBe(1);
    expect(logger).not.toContain("REFUSED_NOTE_MS");
    expect(logger).toContain("<SpokenCue cue={noteCue} />");
    expect(logger).toContain("onRefuse={(why, figure, held, off) => refuse(why, unit, figure, held, liftWeightValue(SET_MAX_KG, unit), off)} onEdited={fieldEdited}");
    expect(logger).toContain("onRefuse={(why, figure, held, off) => refuse(why, count, figure, held, SET_MAX_REPS, off)} onEdited={fieldEdited}");
    expect(logger).toContain("const count = setCountKind(e.exerciseId, e.name);");
    expect(logger).not.toContain(`refuse(why, "reps")`);
  });

  test("the note never moves what the member is about to tap: it is drawn out of the flow and lets taps through", () => {
    // A note that took layout space pushed Start set and the tick down when it came (a set ticked with the field
    // focused mounted the next set's controls without a line for it). Reserving a line for it instead left a blank
    // band on every set without plates. So the note takes no space at all: absolutely placed just under Start set and
    // the tick (or the clock and Done), over the top of the set list, on the card's own colour, with pointer events
    // off, and wrapping at the member's own text size. Under the fields the gap is shorter than a line (it hid Start
    // set); above them, at the largest sizes the keyboard scrolled it under the top bar.
    const controls = logger.slice(logger.indexOf("function SetControls("), logger.indexOf("function Stepper("));
    const overlay = controls.slice(controls.indexOf("{note ? ("), controls.indexOf(") : null}", controls.indexOf("{note ? (")));
    // Its own shape, from theme tokens: the set rows' corners (radius.inner) and outline colour (c.border) in a
    // hairline, padding inside, and inset from the rows' edges, so it reads as a message over the list, not a cut.
    // Follow-ups 3: placed above the fields or under the buttons, as notePlace in core measures (unseen for the one
    // frame before that; opacity is only that, never a fade).
    expect(overlay).toContain(`pointerEvents="none"`);
    // Round 2: above, it spans the label line edge to edge (start and end 0), so no letter of the label pokes out.
    expect(overlay).toContain(`{ position: "absolute", paddingVertical: form === "whole" ? space.sm : space.xs, paddingHorizontal: space.sm, borderRadius: radius.inner, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border, backgroundColor: c.surface, opacity: place ? 1 : 0 }`);
    expect(overlay).toContain(`place === "above" ? { start: 0, end: 0, bottom: boxHeight - fieldsY + NOTE_GAP } : { start: space.xs, end: space.xs, top: "100%", marginTop: NOTE_GAP }`);
    expect(overlay).not.toMatch(/Animated|withTiming|FadeIn/);
    // A screen reader always reads the whole note, even when the short form shows.
    expect(overlay).toContain(`<Text variant="caption" tone="muted" align="center" accessibilityLabel={note}>{form === "limit" && noteLimit ? noteLimit : form === "figure" && noteShort ? noteShort : note}</Text>`);
    expect(overlay).not.toMatch(/numberOfLines|adjustsFontSizeToFit|minimumFontScale/);
    // The controls are drawn above what is around them, so the note over it is seen.
    expect(controls).toContain(`style={{ gap: space.md, zIndex: 1 }}>`);
    // The note is the last child of the controls, after the buttons; nothing in the flow knows it.
    expect(controls.indexOf("{note ? (")).toBeGreaterThan(controls.indexOf("completeWithoutTimingLabel(e.exerciseId)"));
    expect(controls.slice(controls.indexOf(") : null}", controls.indexOf("{note ? ("))).trimStart()).toMatch(/^\) : null\}\s*<\/View>\s*\);\s*\}/);
    // In the flow: the label, the fields row, the plate slot (barbell lifts only), the spoken cue, then the clock and
    // Done or Start set and the tick. Nothing about focus or typing.
    const row = controls.slice(controls.indexOf(`style={{ flexDirection: "row", gap: STEPPER.rowGap }}>`), controls.indexOf("<SpokenCue"));
    expect(row).not.toContain("note");
    // Follow-ups 3: a barbell lift keeps the plate line's place on every set; other exercises have none. Round 2: the
    // slot is as tall as the exercise's longest plate line (laid out unseen and unheard), so a line that wraps at large
    // text moves nothing between the warm-up and set 1; this set's own line is drawn over it, never shrunk or cut.
    expect(row).toContain(`{barbell && tallestPlates ? (`);
    expect(row).toContain(`<Text variant="caption" align="center" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ opacity: 0 }}>{tallestPlates}</Text>`);
    expect(row).toContain(`<Text variant="caption" tone="muted" align="center" style={{ position: "absolute", top: 0, start: 0, end: 0 }}>{plateLine}</Text>`);
    expect(row).toContain(`) : barbell ? (`);
    expect(row).not.toMatch(/numberOfLines|adjustsFontSizeToFit/);
    expect(controls).toContain("const tallestPlates = barbell ? e.sets.reduce<string | null>(");
    // No slot is shown or hidden by the note. The one rule that reads it (round 3) hides the set label while the note
    // sits over it; the label is always in the flow, so nothing moves.
    expect(controls).not.toMatch(/note \|\| plates|plates \|\| typing|: " "\}|opacity: note(?! && place === "above" \? 0\.01 : 1 \}\}>)|typingNow|setTyping|typingIn|onTyping/);
    expect(stepper).not.toContain("onTyping");
  });

  test("a weight under the empty bar says so, never “just the bar”", () => {
    expect(logger).toContain(`belowTheBar(shown, barWeight) ? tx("screens:logger.index.lessThanBar"`);
    expect(logger).toContain("const shown = weightValue(s.weightKg, unit, 2);");
  });

  test("no render hands the field an older text: the reported text is written to a ref first, and value reads it", () => {
    // A render the live workout forces (a restore, a save) can come before a batched state update: it must still
    // read the latest text, or it overwrites the phone's newer one and the next key lands on the old.
    const handler = stepper.slice(stepper.indexOf("const type = (raw: string) => {"));
    expect(handler.split("\n")[1]?.trim()).toBe("typed.current = { owner, text: raw };");
    expect(stepper).toContain("const typed = useRef<Typed | null>(null);");
    expect(stepper).toContain("typed.current = next;");
    expect(stepper).not.toMatch(/useState<Typed/);
  });

  test("one typed value, in the Stepper only, owned by its set", () => {
    expect(logger.match(/useRef<Typed \| null>/g)?.length).toBe(1);
    expect(logger).not.toMatch(/useState<Typed/);
    expect(stepper.match(/useState<string \| null>/g) ?? []).toHaveLength(0);
    expect(stepper).not.toContain("setTyped(");
    expect(logger).toContain("<SetControls key={set.id}");
    expect(logger).toContain("owner={`${s.id}:weight`}");
    expect(logger).toContain("owner={`${s.id}:reps`}");
  });

  test("the unit's own precision, and never more than a set holds", () => {
    expect(logger).not.toContain("Math.round(n * 4) / 4");
    expect(logger).toContain("decimals={liftDecimals(unit)} max={liftWeightValue(SET_MAX_KG, unit)}");
    expect(logger).toContain("decimals={0} max={SET_MAX_REPS}");
  });

  test("+ and − : a weight steps the figure it shows; while typing the field shows the result at its precision", () => {
    expect(stepper).toContain("const next = onStep ? steppedTo(owner, onStep(dir), decimals) : stepBy(owner, value, dir, step, max, decimals);");
    expect(stepper).toContain("keep(editing.current ? next.typed : null);");
    expect(stepper).toContain("if (!onStep) onChange(next.commit);");
    expect(logger).toContain("weightKg: stepWeightKg(kgNow(x), unit, dir, wStep, SET_MAX_KG, heldKg)");
    expect(logger).toContain("return liftWeightValue(next ? kgNow(next) : s.weightKg, unit);");
    expect(logger).toContain("onChange={typeWeight} onStep={stepWeight}");
  });

  test("typing back the figure a set shows keeps its kilos, read from the live workout, never a render", () => {
    expect(logger).toContain("weightKg: typedWeightKg(v, unit, kgNow(x), heldKg, focusKg.current)");
    expect(logger).toContain("const [heldKg] = useState(s.weightKg);");
    expect(logger).not.toMatch(/weightToKg\(v, unit\)/);
  });
});

describe("logger follow-ups 3", () => {
  test("a barbell lift keeps the plate line's place on every set; other exercises get no line", () => {
    expect(logger).toMatch(/\) : barbell \? \(\s*<Text variant="caption" align="center" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">/);
  });

  test("the note is placed by notePlace in core, takes no layout space and lets taps through", () => {
    expect(logger).toContain("const fit = notePlace({");
    expect(logger).toContain("setForm(fit.form);\n    setPlace(fit.place);");
    expect(logger).toContain("limitHeight: noteLimitNow.current && limit > 0 ? limit + frame(space.xs) : null,");
    expect(logger).toContain('pointerEvents="none"');
    expect(logger).toContain('position: "absolute"');
    expect(logger).toContain("opacity: place ? 1 : 0");
  });

  test("round 2: what can be seen is measured from the pinned row to the keyboard or the rest bar (noteArea in core)", () => {
    expect(logger).toContain("const area = noteArea({ scrollTop: scrollArea?.top ?? insets.top, pinnedBottom: pinnedArea?.bottom ?? null,");
    expect(logger).toContain("restTop: restArea?.top ?? null });");
    // The Focus view and List view row and the music panel are wrapped in the view measured as pinned.
    expect(logger).toContain("<View ref={pinned} collapsable={false}>");
    expect(logger).toContain("<RestBar ref={restBar}");
  });

  test("round 2: placed again when the layout, keyboard or rest bar changes while it shows", () => {
    expect(logger).toContain("if (note && noteSizes.current.whole > 0) void placeNote();");
    expect(logger).toContain("}, [note, noteLimit, noteShort, cover.keyboard, cover.band, windowHeight, fontScale, restRunning, boxHeight, fieldsY]);");
  });

  test("round 3: while the note is above, the set label under it is all but invisible, keeps its place and words, and comes back", () => {
    const controls = logger.slice(logger.indexOf("function SetControls("), logger.indexOf("function Stepper("));
    // 0.01, not 0: at 0 iOS takes the label out of what VoiceOver can reach.
    const label = `<Text variant="label" tone="accent" onLayout={(e) => { labelHeight.current = e.nativeEvent.layout.height; }} style={{ opacity: note && place === "above" ? 0.01 : 1 }}>`;
    expect(controls).toContain(label);
    expect(controls).not.toContain(`place === "above" ? 0 : 1`);
    // Only that label: the first Text in the controls, right after the box opens, and the only one with this rule.
    expect(controls.indexOf(label)).toBeLessThan(controls.indexOf("liveSetHeading("));
    expect(controls.match(/opacity: note && place === "above" \? 0\.01 : 1/g)?.length).toBe(1);
    // Hidden from sight only: no accessibility change on it, and nothing that takes it out of the layout.
    const tag = controls.slice(controls.indexOf(label), controls.indexOf("liveSetHeading("));
    expect(tag).not.toMatch(/accessibilityElementsHidden|importantForAccessibility|display: "none"|height: 0/);
    // It comes back when the note goes: the timer clears both the note and its place (dropNote).
    expect(logger).toContain("noteTimer.current = setTimeout(noteTimeUp, refusedNoteMs(fontScale));");
    expect(logger).toMatch(/const dropNote = \(\) => \{[\s\S]*?setNote\(null\);[\s\S]*?setPlace\(null\);\n  \};/);
  });

  test("round 4: a tap on Done at any pace lands on Done, never on the set row behind it", () => {
    const controls = logger.slice(logger.indexOf("function SetControls("), logger.indexOf("function Stepper("));
    // Before: Start set's row was swapped for the clock and then Done, which sat lower, where the first set row (the
    // warm-up) had been; a tap before the redraw focused that row and hid the controls. Now one button stays put.
    expect(controls).not.toContain(`<View style={{ gap: space.sm }}>\n          <Text variant="display"`);
    expect(controls.match(/label=\{tx\("screens:logger\.index\.done"\)\}/g)).toBeNull();
    expect(controls).toContain(`label={active ? tx("screens:logger.index.done") : startButtonLabel(e.exerciseId)}`);
    // The press asks the workout as it is now, not the render it came from.
    // Round 5: inside half a second of Start set the press is ignored (a double tap), with no change to how it looks.
    expect(controls).toContain(`const live = getLive();\n              if (!live) return;\n              const press = pressStartOrDone(live, s.id, Date.now());\n`);
    // Logger leftovers: a swallowed press gives the lightest haptic tick and nothing else (haptic.selection follows the
    // member's haptics setting), then Done or Start set as before.
    expect(controls).toMatch(/const press = pressStartOrDone\(live, s\.id, Date\.now\(\)\);\n(\s*\/\/[^\n]*\n)*\s*if \(press === "ignore"\) return void haptic\.selection\(\);\n\s*if \(press === "done"\) return tick\(live, s\.id\);/);
    expect(controls).not.toMatch(/disabled=\{[^}]*(DONE_GUARD|doneReady|ignore)/);
    // Logger leftovers: the clock takes the tick's place beside Done, in the button's row, so neither the button nor
    // the set rows below move when the set starts; it never grows past the button's height.
    const button = controls.indexOf("label={active ? ");
    const clock = controls.indexOf(`<Text variant="title" maxFontSizeMultiplier={SET_CLOCK_MAX_SCALE}`);
    expect(button).toBeGreaterThan(0);
    expect(clock).toBeGreaterThan(button);
    expect(controls).not.toContain(`<Text variant="display" align="center" accessibilityRole="timer"`);
    expect(controls).toContain(") : (\n          <Pressable\n            onPress={() => tick(w, s.id)}");
    expect(logger).toContain("const SET_CLOCK_MAX_SCALE = 1.4;");
    // Its 36 pt line at 1.4 times stays inside the button's 52 pt.
    expect(36 * 1.4).toBeLessThanOrEqual(52);
  });

  test("the note goes as soon as + or − changes the figure it names", () => {
    // Stepper calls onMoved after its own + or − change; both fields pass dropNote.
    expect(logger).toContain("hold(next.commit, next.typed.text);\n        // A note about the figure before this one would now be out of date.\n        onMoved?.();");
    expect(logger.match(/onMoved=\{dropNote\}/g)?.length).toBe(2);
  });

  test("over the ceiling, a middle form says why in a few words before the figure alone", () => {
    expect(logger).toContain("const limitText = refusedLimitText(why, field, figure, held, max);");
    expect(logger).toContain(`{([["whole", note], ["limit", noteLimit], ["figure", noteShort ?? note]] as const).map(([key, text]) => text === null ? null : (`);
    expect(logger).toMatch(/key=\{key\}\s+variant="caption"\s+align="center"\s+accessibilityElementsHidden\s+importantForAccessibility="no-hide-descendants"/);
  });

  test("round 3: nothing scrolls or moves for the note; when the whole note fits nowhere, its figure sentence shows", () => {
    expect(logger).not.toContain("notePlan");
    // Logger leftovers: the one scroll is FocusView's, once, when an exercise is opened from Up next; the note and its
    // controls never scroll. Batch 7 adds the second, also FocusView's: once, as the rest bar arrives over Start set.
    // Batch 9 adds the third: once, as a view opens after a switch between Focus view and List view.
    expect(logger.match(/scrollTo\(/g)?.length).toBe(3);
    const controls = logger.slice(logger.indexOf("function SetControls("), logger.indexOf("function Stepper("));
    expect(controls).not.toContain("scrollTo(");
    expect(logger).not.toContain("onScroll=");
    expect(logger).toContain("setNoteShort(refusedFigureText(field, figure, held));");
    // What is spoken is the whole note.
    expect(logger).toContain("setNoteCue((last) => ({ text, id: (last?.id ?? 0) + 1 }));");
  });
});
