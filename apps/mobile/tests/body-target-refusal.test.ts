// The target sheet, when a save is refused. The database checks an under 18's target against its newest weigh-in,
// which can be newer than the phone's: that refusal shows core's refusal box (the youthNoLoss line, the support line
// and the EATING_HELP links), never “Check your connection”. Every other error keeps the connection toast, and the body
// data is refreshed after a refusal too, so a retry does not meet it again.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { YouthTargetError } from "@4core/api";
import { youthTargetRefusal } from "@4core/core/body-metrics";

const sheet = readFileSync(join(import.meta.dir, "../src/app/body/target.tsx"), "utf8");
const data = readFileSync(join(import.meta.dir, "../src/data/body.ts"), "utf8");
const squash = (s: string) => s.replace(/\s+/g, " ");

describe("the target sheet when a save is refused", () => {
  test("a YouthTargetError shows core's refusal box; any other error shows the connection toast", () => {
    expect(squash(sheet)).toContain('const fail = (error: unknown) => (error instanceof YouthTargetError ? setRefusedBySave(youthTargetRefusal()) : toast(t("screens:body.add.couldNotSave"), "error"));');
    // Every save sends its error to fail, with nothing else on the error path.
    const saves = sheet.match(/save\.mutate\([^\n]*/g) ?? [];
    expect(saves.length).toBe(3);
    for (const s of saves) expect(s).toContain("onError: fail");
  });

  test("the refusal from a save is the one the box draws, with the support lines and links", () => {
    expect(sheet).toContain("const refusal = refusedBySave ?? (check && !check.ok ? check : null);");
    const box = sheet.slice(sheet.indexOf("{refusal?.support ? ("));
    expect(box).toContain("{refusal.message}");
    expect(box).toContain('t("screens:body.goal.support")');
    expect(box).toContain("EATING_HELP.map");
    expect(youthTargetRefusal().support).toBe(true);
  });

  test("it clears when the answer changes, and Save waits until then", () => {
    for (const setter of ["edit(setKind)", "edit(setText)", "edit(setDate)(null)", "edit(setDate)(d)"]) expect(sheet).toContain(setter);
    expect(sheet).toContain("disabled={!check?.ok || refusedBySave !== null}");
  });

  test("the body data is refreshed whether the save worked or not", () => {
    expect(squash(data)).toMatch(/saveBodyTarget\(db, target\), onSettled: invalidate/);
  });

  test("the error the sheet checks for carries core's own words", () => {
    expect(new YouthTargetError().message).toBe(youthTargetRefusal().message);
  });
});
