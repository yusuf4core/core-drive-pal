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
    expect(stepper).toContain("const next = report(latest.current, owner, raw, decimals, max, shown);");
    expect(stepper).toContain("if (next.commit !== null) onChange(next.commit);");
    // Never compared with a render's copy of the saved number, which can be older than the last report.
    expect(stepper).not.toMatch(/toCommit|fieldText|typeInto/);
  });

  test("the field's text is what it reported, and the cursor is set whenever anything else is given back", () => {
    // The only text the field is given: the typed text while typing (what it reported, or after a refused key the text
    // before it), otherwise the saved value.
    expect(input).toContain("value={shown}");
    expect(stepper).toContain("const shown = fieldValue(typed, owner, savedText);");
    // In the same props: the cursor, set at the end after a refused key or + and − while typing.
    expect(input).toContain("selection={fieldSelection(typed, owner)}");
    // Let go of the cursor as soon as it moves, so the member can put it anywhere.
    expect(input).toContain("onSelectionChange={() => { if (latest.current?.restore) keep(cursorMoved(latest.current)); }}");
    expect(input.match(/\bvalue=/g)).toHaveLength(1);
    expect(input).not.toContain("defaultValue");
    expect(stepper).not.toContain("setNativeProps");
  });

  test("nothing waits for the field to lose focus", () => {
    expect(input).toContain("onEndEditing={() => { editing.current = false; keep(null); }}");
    expect(logger).not.toMatch(/onEndEditing=\{\(e\)/);
    expect(logger).not.toMatch(/onBlur=/);
  });

  test("one typed value, in the Stepper only, owned by its set, changed only through keep()", () => {
    expect(logger.match(/useState<Typed \| null>/g)?.length).toBe(1);
    expect(logger.match(/useState<string \| null>/g) ?? []).toHaveLength(0);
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

  test("+ and − : a weight steps in kilos; while typing the field shows the result at its precision, cursor at the end", () => {
    expect(stepper).toContain("const next = onStep ? steppedTo(owner, onStep(dir), decimals) : stepBy(owner, value, dir, step, max, decimals);");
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
