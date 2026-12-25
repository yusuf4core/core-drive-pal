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
    expect(stepper).toContain("const next = report(owner, raw, decimals, max, held.current);");
    expect(stepper).toContain("keep(next.typed);");
    expect(stepper).toContain("if (next.restored && onRestore) onRestore();");
    expect(stepper).toContain("else onChange(next.commit);");
    // Every note ends with what the set now holds, “Kept” or “Saved” (refusedText in core).
    expect(stepper).toContain("if (next.why) onRefuse?.(next.why, noteFigure(next, held.current, !!placeholder), held.current);");
  });

  test("text that saves nothing goes back to the figure held at the last tap (moved only by + and −), never a typed prefix", () => {
    expect(stepper).toContain("const held = useRef(saved);");
    // Each field takes the held figure in its own onFocus, every time, and on every touch, from the live workout:
    // never a render's copy (Android: weight 200, type 1, reps, weight, 1351 went back to 200).
    expect(input).toContain("onFocus={() => { editing.current = true; hold(current()); }}");
    expect(input).toContain("onPressIn={() => hold(current())}");
    expect(stepper).not.toContain("hold(saved)");
    expect(logger).toContain("current={weightNow}");
    expect(logger).toContain("current={repsNow}");
    expect(logger).toContain("return liftWeightValue(live ? kgNow(live) : s.weightKg, unit);");
    expect(logger).toContain("return (live ? findSet(live, s.id)?.set.reps : undefined) ?? s.reps;");
    expect(stepper).toContain("hold(next.commit);");
    // The weight puts back the exact kilos it held, read from the live workout at focus or after + and −.
    expect(logger).toContain("onHold={holdWeight} current={weightNow} onRestore={restoreWeight}");
    expect(logger).toContain("focusKg.current = live ? kgNow(live) : s.weightKg;");
    expect(logger).toContain("const restoreWeight = () => apply((x) => updateSet(x, s.id, { weightKg: focusKg.current }));");
  });

  test("the app never sets or reads the cursor: no selection prop, no selection handler, no cursor rules", () => {
    expect(input).not.toMatch(/\bselection=/);
    expect(input).not.toContain("onSelectionChange");
    expect(logger).not.toMatch(/fieldSelection|cursorMoved|tappedInto|HOLD_CAP_MS|setSelection|setNativeProps|\.focus\(\)|\.clear\(\)/);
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
    expect(input).toContain("onEndEditing={() => { editing.current = false; keep(null); }}");
    expect(logger).not.toMatch(/onEndEditing=\{\(e\)/);
    expect(logger).not.toMatch(/onBlur=/);
  });

  test("a text not saved as typed says why, once, in the plate line's place, and once to a screen reader", () => {
    expect(logger).toContain("const text = refusedText(why, field, figure, held);");
    expect(logger).toContain("if (noteShown.current === text) return;");
    expect(logger).toContain("noteTimer.current = setTimeout(() => { noteShown.current = null; setNote(null); }, REFUSED_NOTE_MS);");
    expect(logger).toContain("<SpokenCue cue={noteCue} />");
    expect(logger).toContain("onRefuse={(why, figure, held) => refuse(why, unit, figure, held)}");
    expect(logger).toContain("onRefuse={(why, figure, held) => refuse(why, count, figure, held)}");
    expect(logger).toContain("const count = setCountKind(e.exerciseId, e.name);");
    expect(logger).not.toContain(`refuse(why, "reps")`);
  });

  test("the note never moves what the member is about to tap: its line is always there while a set's controls are", () => {
    // One rule: the line is drawn on every render of a set's controls, as tall as the taller of the plate line and one
    // caption line. Nothing about focus, typing, mount order or a timer decides whether it is there (a set ticked
    // with the field focused mounted the next set's controls without it, and the note then pushed the tick down).
    const controls = logger.slice(logger.indexOf("function SetControls("), logger.indexOf("function Stepper("));
    const line = controls.slice(controls.indexOf("<SpokenCue") - 1200, controls.indexOf("<SpokenCue"));
    expect(line).toContain(`<View style={{ flexDirection: "row", alignItems: "flex-start" }}>`);
    expect(line).not.toMatch(/\?\s*\(\s*\n?\s*<View style=\{\{ flexDirection: "row", alignItems: "flex-start" \}\}>/);
    expect(controls).not.toMatch(/note \|\| plates|plates \|\| typing|useState\(false\)|typingNow|setTyping|typingIn|onTyping/);
    expect(stepper).not.toContain("onTyping");
    expect(logger).toContain(`style={{ width: "100%", opacity: note ? 0 : 1 }}`);
    expect(logger).toContain(`{plates ? (leftover ? tx("screens:logger.index.short", { plates: platesText, leftover, unit }) : platesText) : " "}`);
    // The note keeps to one line, so a long one at a large text size never makes the line taller than it was.
    expect(logger).toContain(`{note ? <Text variant="caption" tone="muted" align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ width: "100%", marginStart: "-100%" }}>{note}</Text> : null}`);
  });

  test("a weight under the empty bar says so, never “just the bar”", () => {
    expect(logger).toContain(`belowTheBar(weightValue(s.weightKg, unit, 2), prefs.barWeight) ? tx("screens:logger.index.lessThanBar"`);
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
