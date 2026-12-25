// A typed weight was lost or saved wrong: ticking while the field was focused saved the old weight, the typed text
// carried on to the next set, Android Back dropped it, and after a refused digit the field's text was replaced under
// the cursor (React Native then puts an iPhone's cursor at the start, so Delete did nothing and the next digit went in
// front: 82.375, Delete, 4 saved 482.37 kg). The rules are core typed-field.ts (tested there); this keeps the logger on
// them: the field is only ever given back the text it last reported, except after a refused key, when the cursor is
// set in the same update; and there is no second place holding a typed number.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const logger = readFileSync(join(import.meta.dir, "../src/app/logger/index.tsx"), "utf8");
const stepper = logger.slice(logger.indexOf("function Stepper("), logger.indexOf("const SET_ROW_MIN"));
const input = stepper.slice(stepper.indexOf("<TextInput"), stepper.indexOf("/>", stepper.indexOf("<TextInput")));

describe("the logger saves what the member types", () => {
  test("each report from the field goes through report(), from the latest report, and is saved at once", () => {
    expect(input).toContain("onChangeText={type}");
    expect(stepper).toContain("const next = report(latest.current, owner, raw, decimals, max, shown, Date.now());");
    expect(stepper).toContain("if (next.commit !== null) onChange(next.commit);");
    expect(stepper).toContain("else if (next.why) onRefuse?.(next.why);");
    // Never compared with a render's copy of the saved number, which can be older than the last report.
    expect(stepper).not.toMatch(/toCommit|fieldText|typeInto/);
  });

  test("the field's text is what it reported, and the cursor is set whenever anything else is given back", () => {
    // The only text the field is given: the typed text while typing (what it reported, or after a refused key the text
    // before it), otherwise the saved value.
    expect(input).toContain("value={shown}");
    expect(stepper).toContain("const shown = fieldValue(typed, owner, savedText);");
    // In the same props: the selection, the whole number when tapped into or after + and −, the end after a refused key.
    expect(input).toContain("selection={fieldSelection(typed, owner)}");
    // Let go of it when the member moves the cursor (cursorMoved in core holds it against the phone's own placing until the phone has reported it back).
    expect(input).toContain("const moved = cursorMoved(latest.current, e.nativeEvent.selection, Date.now());");
    expect(input).toContain("if (moved !== latest.current) keep(moved);");
    expect(input.match(/\bvalue=/g)).toHaveLength(1);
    expect(input).not.toContain("defaultValue");
    expect(stepper).not.toContain("setNativeProps");
  });

  test("tapped into, the field selects its whole number, so the next key replaces it", () => {
    expect(input).toContain("onFocus={() => { editing.current = true; keep(tappedInto(owner, shown, decimals, Date.now())); onTyping?.(true); }}");
    expect(input).toContain("selectTextOnFocus");
  });

  test("a refused key says why, once, in the plate line's place, and once to a screen reader", () => {
    expect(logger).toContain("const text = refusedText(why, field);");
    expect(logger).toContain("if (noteShown.current === text) return;");
    expect(logger).toContain("noteTimer.current = setTimeout(() => { noteShown.current = null; setNote(null); }, REFUSED_NOTE_MS);");
    expect(logger).toContain("<SpokenCue cue={noteCue} />");
    expect(logger).toContain("onRefuse={(why) => refuse(why, unit)}");
    expect(logger).toContain("onRefuse={(why) => refuse(why, count)}");
    // The second number names what it counts (Seconds, Metres, Minutes ...), never always reps.
    expect(logger).toContain("const count = setCountKind(e.exerciseId, e.name);");
    expect(logger).not.toContain(`refuse(why, "reps")`);
  });

  test("the note never moves the row: its line is kept while either field is typed into, on any set", () => {
    // The note is laid over the plate line, or over an empty caption line kept while typing: one place, as tall as the
    // taller of the two, so a wrapped plate line does not shrink when the note shows.
    expect(logger).toContain("{note || plates || typing ? (");
    expect(logger).toContain(`style={{ width: "100%", opacity: note ? 0 : 1 }}`);
    expect(logger).toContain(`{plates ? (leftover ? tx("screens:logger.index.short", { plates: platesText, leftover, unit }) : platesText) : " "}`);
    expect(logger).toContain(`{note ? <Text variant="caption" tone="muted" align="center" style={{ width: "100%", marginStart: "-100%" }}>{note}</Text> : null}`);
    expect(logger.match(/onTyping=\{typingNow\}/g)).toHaveLength(2);
    // A blur then a focus (weight to reps) does not drop the line between them.
    expect(logger).toContain("else typingTimer.current = setTimeout(() => setTyping(false), 150);");
    expect(logger).toContain("if (typingTimer.current) clearTimeout(typingTimer.current);");
  });

  test("nothing waits for the field to lose focus", () => {
    expect(input).toContain("onEndEditing={() => { editing.current = false; keep(null); onTyping?.(false); }}");
    expect(logger).not.toMatch(/onEndEditing=\{\(e\)/);
    expect(logger).not.toMatch(/onBlur=/);
  });

  test("one typed value, in the Stepper only, owned by its set, changed only through keep()", () => {
    expect(logger.match(/useState<Typed \| null>/g)?.length).toBe(1);
    expect(stepper.match(/useState<string \| null>/g) ?? []).toHaveLength(0);
    expect(stepper.match(/setTyped\(/g)).toHaveLength(1);
    expect(stepper).toContain("latest.current = next;");
    expect(logger).toContain("<SetControls key={set.id}");
    expect(logger).toContain("owner={`${s.id}:weight`}");
    expect(logger).toContain("owner={`${s.id}:reps`}");
  });

  test("the unit's own precision, and never more than a set holds", () => {
    expect(logger).not.toContain("Math.round(n * 4) / 4");
    expect(logger).toContain("decimals={liftDecimals(unit)} max={liftWeightValue(SET_MAX_KG, unit)}");
    expect(logger).toContain("decimals={0} max={SET_MAX_REPS}");
  });

  test("+ and − : a weight steps the figure it shows; while typing the field shows the result at its precision, all selected", () => {
    expect(stepper).toContain("const next = onStep ? steppedTo(owner, onStep(dir), decimals, Date.now()) : stepBy(owner, value, dir, step, max, decimals, Date.now());");
    expect(stepper).toContain("keep(editing.current ? next.typed : null);");
    expect(stepper).toContain("if (!onStep) onChange(next.commit);");
    expect(logger).toContain("weightKg: stepWeightKg(kgNow(x), unit, dir, wStep, SET_MAX_KG, heldKg)");
    expect(logger).toContain("return liftWeightValue(next ? kgNow(next) : s.weightKg, unit);");
    expect(logger).toContain("onChange={typeWeight} onStep={stepWeight}");
  });

  test("typing back the figure a set shows keeps its kilos, read from the live workout, never a render", () => {
    expect(logger).toContain("weightKg: typedWeightKg(v, unit, kgNow(x), heldKg)");
    expect(logger).toContain("const [heldKg] = useState(s.weightKg);");
    expect(logger).not.toMatch(/weightToKg\(v, unit\)/);
  });
});
