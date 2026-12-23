// Speed check for the + Log sheet. Each of these must take at most two taps after + Log opens the sheet:
//
//   Log water                 + Log, then "+250 ml"                       1 tap   (logs at once, with Undo)
//   Copy yesterday's breakfast + Log, then "Breakfast" under Copy yesterday,
//                             then "Add to Breakfast" on the confirm sheet  2 taps
//   Re-log a recent food      + Log, then the food under Recent,
//                             then "Add to <slot>" on the confirm sheet     2 taps
//
// Copied and recent food always pass through the confirm sheet (every food can be edited before saving), so the
// second tap is its Add button, which sits in the sheet's pinned footer and is never scrolled away.
// These tests fail if a fast path moves behind another screen or loses its direct handler.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const src = (p: string) => readFileSync(join(import.meta.dir, "../src", p), "utf8");
const sheet = src("app/log/index.tsx");
const confirm = src("app/log/confirm.tsx");

/** The JSX element that carries this testID, from its opening tag to the end of its props. */
function element(source: string, testID: string): string {
  const at = source.indexOf(testID);
  expect(at).toBeGreaterThan(-1);
  const start = source.lastIndexOf("<", at);
  const end = source.indexOf("/>", at);
  return source.slice(start, end);
}

describe("+ Log speed paths", () => {
  test("water is one tap: +250 ml logs straight away", () => {
    expect(element(sheet, `testID="water-250"`)).toMatch(/onPress=\{\(\) => actions\.addWater\(250\)\}/);
    expect(element(sheet, `testID="water-500"`)).toMatch(/onPress=\{\(\) => actions\.addWater\(500\)\}/);
  });

  test("yesterday's slots are on the sheet itself and open the confirm sheet in one tap", () => {
    expect(element(sheet, "testID={`copy-yesterday-${s.slot}`}")).toMatch(/onPress=\{\(\) => openConfirm\(\{ drafts: draftsFromEntries\(s\.entries, "copy"\)/);
    // Shown before any search, above the shortcut tiles.
    expect(sheet.indexOf("copy-yesterday-")).toBeLessThan(sheet.indexOf('t("screens:log.index.scanBarcode")'));
  });

  test("recent foods are on the sheet before any search and open the confirm sheet in one tap", () => {
    expect(sheet).toMatch(/start\.recents\.map\(\(r\) => <ResultRow key=\{r\.id\} result=\{r\} onPress=\{\(\) => pick\(r\)\} testID=\{`recent-\$\{r\.id\}`\}/);
    expect(sheet).toMatch(/if \(r\.kind === "recent"\) openConfirm\(/);
  });

  test("the confirm sheet saves with its pinned footer button, then closes every sheet", () => {
    expect(confirm).toMatch(/footer=\{<Button label=\{editing \? t\("screens:log\.confirm\.saveChanges"\) : .*onPress=\{save\}/);
    // The log says where it went, in a toast with Undo (data/fuel.ts).
    expect(confirm).toMatch(/actions\.logFood\(entries, ownFoods, t\("screens:log\.confirm\.loggedTo"/);
    expect(confirm).toMatch(/router\.dismissAll\(\);/);
  });
});
