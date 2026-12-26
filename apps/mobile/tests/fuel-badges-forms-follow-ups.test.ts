// Follow-ups from the reviews and first-time member runs of #218 and #225 (rules in core:
// packages/core/tests/fuel-badges-forms-follow-ups.test.mjs). These pin how the app uses them.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (p: string) => readFileSync(join(import.meta.dir, "..", "src", p), "utf8");

describe("Undo on a removed water entry puts it back as it was", () => {
  const data = read("data/fuel.ts");
  test("only the Undo after a removal sends the entry's own logged time; a new glass leaves it to the server", () => {
    expect(data).toContain("mutationFn: ({ row, restore }: WaterVars) => addWater(db, row.logged_on, row.amount_ml, { id: row.id, ...(restore ? { loggedAt: row.logged_at } : {}) }),");
    expect(data.match(/restore: true/g)?.length).toBe(1);
    expect(data).toContain("saveOrSay(addWaterM.mutateAsync, { uid, row, restore: true }, say(t(\"screens:data.fuel.restoreThat\")))");
    // A new glass: the same call as before, with no time sent.
    expect(data).toContain("saveOrSay(addWaterM.mutateAsync, { uid, row }, () => toast(waterNotAdded(), \"error\"));");
  });
});

describe("the Added message keeps clear of the entries and the total", () => {
  const shared = read("components/fuel/water-added.tsx");
  test("one rule: the water buttons, the entries with room for one more (or the first one's place), the total and the bar's edge", () => {
    expect(shared).toContain("chipsAfterAdding([...v.chips].map(edgesInWindow), space.sm, { block: edgesInWindow(v.firstEntry.current), blockGap: space.md })");
    // Since small batch 11 the figures, the Drinks rows and the words that give way (the hint, the can line and the
    // Drinks heading) come from waterFiguresKeep, shared with the Removed message.
    expect(shared).toContain("clearOfRows([edgesInWindow(v.row.current), entries], waterFiguresKeep(v)) ?? edgesInWindow(v.row.current)");
    expect(shared).toContain("soft: [at(f.hint), at(f.canNote), at(f.drinksHeading)]");
  });
  test.each(["app/(tabs)/fuel/index.tsx", "components/fuel/FuelDayLayout.tsx"])("%s: Glass, Bottle and Custom all use that one rule", (file) => {
    const src = read(file);
    // Round 3: with what a member taps elsewhere on Fuel (each meal's buttons, rows and Copy, and the waitlist button).
    expect(src).toContain("const figures = () => ({ header: waterHeader, total: waterTotal, canNote, hint: waterHint, drinks: drinksBlock, drinksHeading, around: around.views(), under: headerHeight });");
    expect(src).toContain("buttonsRef={around.ref(`${s.slot}:buttons`)}");
    expect(src).toContain("<View ref={around.ref(`${s.slot}:rows`)} style={{ gap: space.md }}>");
    // Round 4: ListItems stays mounted while a meal is empty (the condition is inside it), so the first row added still
    // animates in: ListItems skips the entrance of rows present when it mounts.
    expect(src).toMatch(/<ListItems>\s*\{s\.entries\.length \? \(\s*<View ref=\{around\.ref\(`\$\{s\.slot\}:rows`\)\}/);
    expect(src).not.toMatch(/\{s\.entries\.length \? \(\s*<View ref=\{around\.ref\(`\$\{s\.slot\}:rows`\)\} style=\{\{ gap: space\.md \}\}>\s*<ListItems>/);
    expect(src).toContain("<Pressable ref={around.ref(`${s.slot}:copy`)} ");
    expect(src).toContain('around.ref("waitlist")');
    expect(src).toContain("const clearOfAdded = () => waterAddedClearOf({ ...figures(), row: waterRow, chips: waterChipViews.current.values(), firstEntry: firstWaterEntry });");
    // Small batch 11 round 2: the Drinks heading is measured on its own, as words that give way.
    expect(src).toContain("<View ref={drinksHeading}><SectionLabel ");
    // Small batch 10: the Drinks list and the entries' block (with its hint) are kept clear of too.
    // The rows only, not the Drinks heading, so at the largest text the message can sit between the buttons and the rows.
    expect(src).toContain("<View ref={drinksBlock} style={{ gap: space.sm }}>\n");
    expect(src).not.toMatch(/ref={drinksBlock}[^\n]*\n\s*(?:{\/\*[^\n]*\n\s*)?<SectionLabel/);
    // Small batch 11 round 2: the hint is measured on its own (it gives way), so the entries' block is no longer.
    expect(src).not.toContain("ref={waterEntries}");
    expect(src).toContain("<View ref={waterHint}><Text ");
    // No add path measures on its own any more.
    expect(src).not.toContain("chipsAfterAdding");
    expect(src).not.toMatch(/customWater\(edgesInWindow|clearOfParams\(edgesInWindow/);
    // The unseen first entry is there only while the day has no entries, pinned inside the card's padding.
    expect(src).toMatch(/!\(?water(\.data \?\? \[\]\))?\.length \? <FirstWaterEntry refTo=\{firstWaterEntry\}/);
    expect(src).toContain("hint inset={space.xl} />");
  });
  test("each tap still calls the water action once, and Custom carries the same clearOf to the sheet", () => {
    const fuel = read("app/(tabs)/fuel/index.tsx");
    // Since small batch 11 each tap carries when it was touched (tapMoment), so an unseen repeat adds nothing more.
    expect(fuel).toContain("const addWater = (ml: number, tapAt: number) => actions.addWater(ml, undefined, clearOfAdded(), tapAt);");
    expect(fuel).toContain("onPress={(at) => addWater(250, at)}");
    expect(fuel).toContain("onPress={(at) => addWater(500, at)}");
    expect(fuel).toContain("onPress={(e) => onPress(tapMoment(e.nativeEvent.timestamp, performance.now()))}");
    expect(fuel).toContain("onPress={() => router.push({ pathname: \"/log/water\", params: waterSheetParams(clearOfAdded()) })} />");
    const layout = read("components/fuel/FuelDayLayout.tsx");
    expect(layout).toContain("onPress={() => on.addWater(250, clearOfAdded())}");
    expect(layout).toContain("onPress={() => on.addWater(500, clearOfAdded())}");
    expect(layout).toContain("onPress={() => on.customWater(clearOfAdded())} />");
    // The flagged past-day screen hands it to the sheet the same way.
    expect(read("components/fuel/FuelDayScreen.tsx")).toContain("params: { ...dated, ...waterSheetParams(clearOf) } })");
  });
  test("the water sheet reads the whole set of rows, and still the plain edges", () => {
    const sheet = read("app/log/water.tsx");
    expect(sheet).toContain("return waterSheetClearOf(params, useWindowDimensions().height);");
    expect(shared).toContain("return clearOfRowsFromParams(params.clearRows, windowHeight) ?? clearOfFromParams(params.clearTop, params.clearBottom, windowHeight);");
    // Both of the sheet's adds use it.
    expect(sheet).toContain("actions.addWater(amount, undefined, clearOf);");
    expect(sheet).toContain("actions.addWater(amount, to, clearOf);");
  });
  test("the unseen first entry takes no space, no touch and is never read aloud", () => {
    for (const s of ["pointerEvents=\"none\"", "accessibilityElementsHidden", "importantForAccessibility=\"no-hide-descendants\"", "position: \"absolute\"", "opacity: 0"]) expect(shared).toContain(s);
  });
});

describe("best lifts", () => {
  const form = read("components/progress/BestLiftsForm.tsx");
  test("Progress and Train settings say when another chip holds numbers that will not be saved; onboarding is unchanged", () => {
    expect(form).toContain("const aside = revised ? liftNumbersAsideLine(chips, lift, row) : null;");
    expect(form).toContain("{aside ? <Text variant=\"caption\" tone=\"muted\">{aside}</Text> : null}");
  });
  test("a chip tapped with the keyboard up acts on the first tap (Progress and Train settings only)", () => {
    expect(form).toContain("<ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps={revised ? \"handled\" : undefined}");
  });
  test("Train settings' Save and rebuild stays off while nothing would be sent", () => {
    expect(read("app/plan/fine-tune.tsx")).toContain("disabled={busy !== null || lifts === null || !liftFormHasSomething(liftsShown)} onPress={saveLifts}");
  });
});

test("the badge celebration reads its done line in the member's weight unit", () => {
  const screen = read("components/celebrate/CelebrationScreen.tsx");
  expect(screen).toContain("const look = celebrationText(x, (code) => celebratedBadge(code, unit));");
  expect(screen).toContain("const unit = useUnits().weight;");
});
