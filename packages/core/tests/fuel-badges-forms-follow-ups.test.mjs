// Follow-ups from the reviews and first-time member runs of #218 and #225: the Added water message keeps clear of the
// entries, best lifts says what is saved, and the badges read true aloud and in the celebration.
import { describe, expect, it } from "bun:test";
import { chipsAfterAdding, clearOfRows, clearOfRowsFromParams, clearOfRowsParams, TOAST_HEIGHT, toastBottomClearOf } from "../src/display.ts";
import { liftChipSwap, liftNumbersAsideLine } from "../src/muscle-map.ts";
import { badgeSections, celebratedBadge } from "../src/badge-list.ts";
import { celebrationText } from "../src/celebrations.ts";
import { BADGES } from "../src/game.ts";

describe("the Added water message keeps clear of the entries and the total", () => {
  // An iPhone 17, 874 pt tall, with the toast's usual place 130 pt up: it covers 692 to 744.
  const H = 874;
  const usual = 34 + 96;
  const at = (clearOf) => toastBottomClearOf({ containerBottom: H, bottom: usual, toastHeight: TOAST_HEIGHT, clearOf, topLimit: 62, gap: 8 });
  const span = (bottom) => [H - bottom - TOAST_HEIGHT, H - bottom];
  const covers = (bottom, e) => { const [t, b] = span(bottom); return e.bottom > t && e.top < b; };

  it("chipsAfterAdding leaves room for one more line under the lowest chip, and is undefined with none", () => {
    const chips = [{ top: 300, bottom: 344 }, { top: 300, bottom: 344 }, { top: 352, bottom: 396 }];
    expect(chipsAfterAdding(chips, 8)).toEqual({ top: 300, bottom: 396 + 8 + 44 });
    // Order does not matter; chips not measured are left out.
    expect(chipsAfterAdding([undefined, chips[2], null, chips[0]], 8)).toEqual({ top: 300, bottom: 448 });
    expect(chipsAfterAdding([], 8)).toBeUndefined();
    expect(chipsAfterAdding([undefined, null], 8)).toBeUndefined();
  });

  it("with the chips reaching the usual place, the message goes above them, clear of Glass and Bottle and the total", () => {
    const total = { top: 420, bottom: 500 };
    const glass = { top: 510, bottom: 560 };
    const chips = [{ top: 600, bottom: 644 }, { top: 652, bottom: 696 }];
    const after = chipsAfterAdding(chips, 8);
    const bottom = at(clearOfRows([glass, after], { keep: total, under: 116 }));
    for (const e of [total, glass, ...chips, after]) expect(covers(bottom, e)).toBe(false);
    // On main, only Glass and Bottle were kept clear: it sat over the lowest chips.
    const before = at(glass);
    expect(covers(before, chips[1])).toBe(true);
  });

  it("the new chip's line counts: a last line ending just above the usual place still moves the message", () => {
    const chips = [{ top: 600, bottom: 644 }, { top: 652, bottom: 690 }];
    // Without room for the new chip, the usual place (692 to 744) looks clear.
    expect(at(clearOfRows([{ top: 200, bottom: 250 }, { top: 600, bottom: 690 }], { under: 116 }))).toBe(usual);
    // The added entry may start a new line at 698 to 736, under the usual place: the message keeps clear of it too.
    const bottom = at(clearOfRows([{ top: 200, bottom: 250 }, chipsAfterAdding(chips, 8)], { under: 116 }));
    expect(covers(bottom, { top: 698, bottom: 736 })).toBe(false);
  });

  it("with the chips far above the usual place, the message stays where it always is", () => {
    const bottom = at(clearOfRows([{ top: 200, bottom: 250 }, chipsAfterAdding([{ top: 260, bottom: 304 }], 8)], { keep: { top: 100, bottom: 190 }, under: 116 }));
    expect(bottom).toBe(usual);
  });

  it("the same layout always gives the same place", () => {
    const clearOf = clearOfRows([{ top: 510, bottom: 560 }, chipsAfterAdding([{ top: 600, bottom: 644 }, { top: 652, bottom: 696 }], 8)], { keep: { top: 420, bottom: 500 }, under: 116 });
    expect(at(clearOf)).toBe(at(clearOf));
  });

  // Round 2: Custom's message shows once the water sheet closes, so its clearOf travels as a route value.
  it("Custom: carried through the water sheet's route, the message lands where Glass's does", () => {
    const total = { top: 420, bottom: 500 };
    const buttons = { top: 510, bottom: 610 };
    const chips = [{ top: 640, bottom: 684 }, { top: 692, bottom: 736 }];
    const glass = clearOfRows([buttons, chipsAfterAdding(chips, 8)], { keep: total, under: 116 });
    const { clearRows } = clearOfRowsParams(glass);
    expect(typeof clearRows).toBe("string");
    const custom = clearOfRowsFromParams(clearRows);
    expect(custom).toEqual(glass);
    expect(at(custom)).toBe(at(glass));
    for (const e of [total, buttons, ...chips]) expect(covers(at(custom), e)).toBe(false);
    // Custom on round 1 carried the buttons' edges only, and sat over the chips.
    expect(covers(at(buttons), chips[1])).toBe(true);
  });

  it("Custom: half points round, and nothing measured or a malformed value carries nothing", () => {
    expect(clearOfRowsFromParams(clearOfRowsParams(clearOfRows([{ top: 10.4, bottom: 20.6 }], { under: 99.5 })).clearRows)).toEqual({ top: 10, bottom: 21, rows: [{ top: 10, bottom: 21 }], under: 100 });
    expect(clearOfRowsParams(undefined)).toEqual({});
    for (const bad of [undefined, "", "x", "5,3", "|1,2|", 7]) expect(clearOfRowsFromParams(bad)).toBeUndefined();
    // A bad kept figure or edge is dropped; the rows still count.
    expect(clearOfRowsFromParams("1,2;x|9,3|bar")).toEqual({ top: 1, bottom: 2, rows: [{ top: 1, bottom: 2 }] });
  });

  it("the first glass of the day keeps clear of where the first entry will appear", () => {
    // The unseen copy of the entries' block ends where the card's content ends (560); the first entry opens below it.
    const block = { top: 500, bottom: 560 };
    const first = chipsAfterAdding([], 8, { block, blockGap: 12 });
    expect(first).toEqual({ top: 572, bottom: 632 });
    // Chips on screen win over the copy.
    expect(chipsAfterAdding([{ top: 300, bottom: 344 }], 8, { block, blockGap: 12 })).toEqual({ top: 300, bottom: 396 });
    expect(chipsAfterAdding([], 8, { block: undefined, blockGap: 12 })).toBeUndefined();
    // With the buttons just above the usual place and the new entry landing in it, the message moves above both.
    const buttons = { top: 600, bottom: 680 };
    const entry = chipsAfterAdding([], 8, { block: { top: 620, bottom: 680 }, blockGap: 12 });
    const bottom = at(clearOfRows([buttons, entry], { keep: { top: 500, bottom: 590 }, under: 116 }));
    expect(covers(bottom, entry)).toBe(false);
    expect(covers(bottom, buttons)).toBe(false);
    // Without the first entry's place, the usual place (692 to 744) looked clear and the new entry landed under it.
    expect(at(clearOfRows([buttons], { keep: { top: 500, bottom: 590 }, under: 116 }))).toBe(usual);
    expect(covers(usual, entry)).toBe(true);
  });
});

describe("best lifts says what is saved", () => {
  it("is quiet while no other chip of the lift holds numbers", () => {
    expect(liftNumbersAsideLine({}, "bench", { weight: "80", reps: "5" })).toBeNull();
    // A chip visited and left empty holds nothing.
    const { memory } = liftChipSwap({}, "bench", { weight: "", reps: "" }, "db-bench-press");
    expect(liftNumbersAsideLine(memory, "bench", { weight: "", reps: "", exerciseId: "db-bench-press" })).toBeNull();
  });

  it("names the other chip whose numbers will not be saved, with the selected one empty or filled", () => {
    // Bench 80 x 5, then Flat dumbbell press: Save is off (nothing on the selected chip), and the line says where the 80 is.
    const toDumbbell = liftChipSwap({}, "bench", { weight: "80", reps: "5" }, "db-bench-press");
    expect(liftNumbersAsideLine(toDumbbell.memory, "bench", toDumbbell.row)).toBe("Only the selected exercise is saved. Tap Bench press to see its numbers.");
    // 30 x 8 on the dumbbell, back to Bench: Save sends the bench only, and the line says so before it happens.
    const back = liftChipSwap(toDumbbell.memory, "bench", { ...toDumbbell.row, weight: "30", reps: "8" }, "bench-press");
    expect(back.row).toEqual({ weight: "80", reps: "5", exerciseId: "bench-press" });
    expect(liftNumbersAsideLine(back.memory, "bench", back.row)).toBe("Only the selected exercise is saved. Tap Flat dumbbell press to see its numbers.");
  });

  it("never counts the selected chip, and says the plural when two other chips hold numbers", () => {
    let m = liftChipSwap({}, "squat", { weight: "100", reps: "5" }, "hack-squat");
    m = liftChipSwap(m.memory, "squat", { ...m.row, weight: "120", reps: "8" }, "leg-press");
    expect(liftNumbersAsideLine(m.memory, "squat", m.row)).toBe("Only the selected exercise is saved. Tap another exercise to see its numbers.");
    // Back on Squat: its own remembered numbers do not count, only Hack squat's.
    const squat = liftChipSwap(m.memory, "squat", { ...m.row, weight: "", reps: "" }, "back-squat");
    expect(liftNumbersAsideLine(squat.memory, "squat", squat.row)).toBe("Only the selected exercise is saved. Tap Hack squat to see its numbers.");
    // Another lift is not affected.
    expect(liftNumbersAsideLine(squat.memory, "bench", { weight: "", reps: "" })).toBeNull();
  });

  it("whitespace alone is not a number", () => {
    const { memory, row } = liftChipSwap({}, "bench", { weight: " ", reps: "" }, "db-bench-press");
    expect(liftNumbersAsideLine(memory, "bench", row)).toBeNull();
  });
});

describe("badges read true", () => {
  const all = (unit = "kg") => badgeSections([{ code: "streak-7", count: 1 }], undefined, unit).flatMap((s) => s.rows);

  it("no spoken label says the state twice or reads as part of the name", () => {
    for (const row of all()) {
      expect(row.accessibilityLabel.startsWith(`${row.name}: ${row.earned ? "earned" : "not earned yet"}`)).toBe(true);
      expect(row.accessibilityLabel).not.toMatch(/, locked\b/);
    }
    const month = all().find((r) => r.name === "Month locked");
    expect(month.accessibilityLabel).toBe(`Month locked: not earned yet. ${month.how} to earn it.`);
    const earned = badgeSections([{ code: month.id, count: 2 }]).flatMap((s) => s.rows).find((r) => r.id === month.id);
    expect(earned.accessibilityLabel).toBe(`Month locked: earned 2 times. ${earned.how}.`);
  });

  it("the badge celebration uses the same unit-aware done line as the Badges list", () => {
    const volume = BADGES.find((b) => b.done && /kg/.test(b.done));
    expect(volume).toBeDefined();
    const inLb = celebrationText({ kind: "badges", codes: [volume.id] }, (code) => celebratedBadge(code, "lb"));
    const row = badgeSections([{ code: volume.id, count: 1 }], undefined, "lb").flatMap((s) => s.rows).find((r) => r.id === volume.id);
    expect(inLb.body).toBe(`${row.how}.`);
    expect(inLb.body).toMatch(/lb/);
    expect(inLb.body).not.toMatch(/kg/);
    // In kg, as before.
    expect(celebrationText({ kind: "badges", codes: [volume.id] }, (code) => celebratedBadge(code, "kg")).body).toBe(`${volume.done}.`);
    // Every badge: the celebration's line is the earned row's, in both units.
    for (const unit of ["kg", "lb"]) {
      const rows = badgeSections(BADGES.map((b) => ({ code: b.id, count: 1 })), undefined, unit).flatMap((s) => s.rows);
      for (const b of BADGES) expect(celebrationText({ kind: "badges", codes: [b.id] }, (code) => celebratedBadge(code, unit)).body).toBe(`${rows.find((r) => r.id === b.id).how}.`);
    }
    expect(celebratedBadge("no-such-badge")).toBeUndefined();
  });
});
