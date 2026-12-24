// The target sheet, when a save is refused. The database checks an under 18's target against its newest weigh-in,
// which can be newer than the phone's: that refusal shows core's refusal box (the youthNoLoss line, the support line
// and the EATING_HELP links), never “Check your connection”. Every other error keeps the connection toast, and the body
// data is refreshed after a refusal too, so a retry does not meet it again.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MemberError, memberMessage, YouthTargetError } from "@4core/api";
import { youthTargetRefusal } from "@4core/core/body-metrics";

const sheet = readFileSync(join(import.meta.dir, "../src/app/body/target.tsx"), "utf8");
const data = readFileSync(join(import.meta.dir, "../src/data/body.ts"), "utf8");
const squash = (s: string) => s.replace(/\s+/g, " ");

describe("the target sheet when a save is refused", () => {
  test("a YouthTargetError shows core's refusal box; any other error shows the connection toast", () => {
    const fail = squash(sheet.slice(sheet.indexOf("const fail = "), sheet.indexOf("const boxShown")));
    expect(fail).toContain('if (!(error instanceof YouthTargetError)) return toast(t("screens:body.add.couldNotSave"), "error");');
    expect(fail).toContain("setRefusedBySave(refused);");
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

  test("a refused save is announced once, and only a refused save", () => {
    const fail = squash(sheet.slice(sheet.indexOf("const fail = "), sheet.indexOf("const boxShown")));
    // iOS reads the line out; Android gets a polite live region on the box, so neither platform hears it twice.
    expect(fail).toContain('if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(refused.message);');
    expect(sheet.match(/AccessibilityInfo\.announceForAccessibility\(/g)?.length).toBe(1);
    // The sheet's own check shows the same box as the member types: no live region then, so no keystroke is announced.
    expect(sheet).toContain('accessibilityLiveRegion={refusedBySave ? "polite" : "none"}');
  });

  test("the box is brought into view once, without animation under Reduce Motion", () => {
    expect(sheet).toContain("<SheetScreen numberPad scrollRef={scrollRef}");
    const shown = squash(sheet.slice(sheet.indexOf("const boxShown"), sheet.indexOf("return (")));
    expect(shown).toContain("if (!bringIntoView.current) return; bringIntoView.current = false;");
    expect(shown).toContain("scrollRef.current?.scrollToEnd({ animated: !reduceMotion });");
    expect(sheet).toContain("<View onLayout={boxShown}");
    expect(sheet).not.toMatch(/<ScrollView/);
    expect(readFileSync(join(import.meta.dir, "../src/components/fuel/SheetScreen.tsx"), "utf8")).toContain("<KeyboardScroll ref={scrollRef}");
  });

  test("each help link is at least 44 points tall", () => {
    const links = sheet.slice(sheet.indexOf("EATING_HELP.map"));
    expect(links).toContain('style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}');
  });

  test("it clears when the answer changes, and Save waits until then", () => {
    for (const setter of ["edit(setKind)", "edit(setText)", "edit(setDate)(null)", "edit(setDate)(d)"]) expect(sheet).toContain(setter);
    expect(sheet).toContain("disabled={!check?.ok || refusedBySave !== null}");
  });

  test("the body data is refreshed whether the save worked or not", () => {
    expect(squash(data)).toMatch(/saveBodyTarget\(db, target\), onSettled: invalidate/);
  });

  test("the error the sheet checks for carries core's own words, as a MemberError", () => {
    expect(new YouthTargetError().message).toBe(youthTargetRefusal().message);
    // Through the one rule (memberMessage) a YouthTargetError says the same, wherever else it is caught.
    expect(new YouthTargetError()).toBeInstanceOf(MemberError);
    expect(memberMessage(new YouthTargetError(), "fallback")).toBe(youthTargetRefusal().message);
  });
});
