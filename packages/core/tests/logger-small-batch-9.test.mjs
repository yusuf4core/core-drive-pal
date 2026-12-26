// Logger small batch 9.
// 1. Largest text, Focus view, after an exercise's last set: when the next card is too tall to fit above the rest bar
//    and its buttons are already clear, nothing moved, so Start set sat far above the bar with the fields and “Set 1 of
//    3” out of sight. The card now comes down as far as Start set and the tick stay clear (clearOfRestBarShowingName).
// 2. Switching between List view and Focus view kept the list's offset, so the exercise the member is on could be out
//    of sight. One move at the switch shows it, by the same rules (viewSwitchScroll).
// 3. A set row said “1 reps”: the row's sentences now take their plural forms from the language file.
// 4. Best-lift lines (the summary, History, a Squad post and the exercise library) group thousands as the set rows do,
//    on screen only.
import { describe, expect, it } from "bun:test";
import { clearOfRestBar, clearOfRestBarShowingName, viewSwitchScroll } from "../src/logger-scroll.ts";
import { setText } from "../src/workout-session.ts";
import { keptText } from "../src/typed-field.ts";
import { prInUnit, prOnScreen } from "../src/share-cards.ts";
import { exerciseStats } from "../src/exercise-library.ts";
import { exerciseById } from "../src/exercises.ts";
import { formatTrackedWeight } from "../src/tracking.ts";

describe("1. the next card comes down as far as Start set stays clear of the bar", () => {
  // The reviewer's case, in round figures: a tall card (name to buttons 900 pt) that cannot fit between the top (410)
  // and the bar (1180); Start set clear, 580 pt above the bar; the name well above the top.
  const tall = { buttonsTop: 520, buttonsBottom: 584, restTop: 1180, visibleTop: 410, offset: 1500, gap: 16, nameTop: -316 };

  it("moves down by what keeps the buttons a gap above the bar, not by what the name needs", () => {
    const room = 1180 - 16 - 584; // 580
    expect(clearOfRestBarShowingName(tall)).toBe(1500 - room);
    // Start set ends exactly a gap above the bar, so it is still clear.
    expect(584 + room + 16).toBe(1180);
  });

  it("the name then still misses the top: only the top of the card stays above it", () => {
    const after = -316 + (1180 - 16 - 584);
    expect(after).toBeLessThan(410 + 16);
  });

  it("where the card fits, it moves only as far as the name needs, as before", () => {
    expect(clearOfRestBarShowingName({ ...tall, nameTop: 300, buttonsTop: 820, buttonsBottom: 884 })).toBe(1500 - (410 + 16 - 300));
  });

  it("stays put when the name shows, when the buttons sit a gap above the bar already, and at the list's start", () => {
    expect(clearOfRestBarShowingName({ ...tall, nameTop: 430 })).toBeNull();
    expect(clearOfRestBarShowingName({ ...tall, buttonsTop: 1100, buttonsBottom: 1164 })).toBeNull();
    expect(clearOfRestBarShowingName({ ...tall, offset: 0 })).toBeNull();
    // Less than a point: no move.
    expect(clearOfRestBarShowingName({ ...tall, buttonsTop: 1099.5, buttonsBottom: 1163.5 })).toBeNull();
  });

  it("buttons under the bar: exactly #231's lift, with or without the name", () => {
    const under = { ...tall, buttonsTop: 1300, buttonsBottom: 1380, nameTop: -100 };
    const { nameTop: _n, ...plain } = under;
    expect(clearOfRestBarShowingName(under)).toBe(clearOfRestBar(plain));
    expect(clearOfRestBarShowingName({ ...under, nameTop: Number.NaN })).toBe(clearOfRestBar(plain));
  });

  it("over many layouts: what #231 and #232 settled holds, and a clear card with its name above comes down", () => {
    let seed = 19;
    const rnd = (k) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % k; };
    let tallClear = 0;
    for (let i = 0; i < 200_000; i++) {
      const visibleTop = 100 + rnd(100), gap = 12, offset = rnd(2000);
      const nameTop = visibleTop - 600 + rnd(1100);
      const buttonsTop = nameTop + 60 + rnd(900), buttonsBottom = buttonsTop + 44 + rnd(100), restTop = 300 + rnd(600);
      const o = { buttonsTop, buttonsBottom, restTop, visibleTop, offset, gap };
      const lift = (y) => (y === null ? 0 : y - offset);
      const old = lift(clearOfRestBar(o));
      const y = clearOfRestBarShowingName({ ...o, nameTop });
      const now = lift(y);
      const clearAfter = (l) => buttonsBottom - l + gap <= restTop + 1e-6;
      const clear = buttonsBottom + gap <= restTop;
      const top = visibleTop + gap;
      // Start set never ends under the bar where #231 cleared it; a clear one is never pushed under.
      if (clearAfter(old)) expect(clearAfter(now)).toBe(true);
      if (clear) expect(clearAfter(now)).toBe(true);
      // Under the bar: exactly #231's lift.
      if (!clear) expect(now).toBe(old);
      // Never lifted above the top; never brought down further than the name needs; no move when the name shows.
      if (now > 0) expect(buttonsTop - now).toBeGreaterThanOrEqual(top - 1e-6);
      if (now < 0) expect(nameTop - now).toBeLessThanOrEqual(top + 1e-6);
      if (clear && nameTop >= top) expect(y).toBeNull();
      // The new case: too tall to fit, clear, name above, room to scroll back: down as far as the bar allows.
      const fits = buttonsBottom - nameTop + 2 * gap <= restTop - visibleTop;
      if (!fits && clear && nameTop < top - 1 && restTop - gap - buttonsBottom >= 1 && offset >= restTop - gap - buttonsBottom) {
        tallClear++;
        expect(now).toBeCloseTo(-(restTop - gap - buttonsBottom), 6);
      }
    }
    expect(tallClear).toBeGreaterThan(1000);
  });
});

describe("2. switching views keeps the open exercise in view", () => {
  const base = { visibleTop: 410, bottom: 1180, gap: 16 };

  it("Focus view opened at the bottom of Up next: the card comes down, Start set clear of the bar or the screen's foot", () => {
    // The card's name and buttons both above the top (the list kept List view's offset).
    const y = viewSwitchScroll({ ...base, offset: 900, cardTop: -200, buttons: { top: 200, bottom: 264 } });
    expect(y).toBe(900 - (410 + 16 + 200));
  });

  it("a card too tall to fit: down only as far as Start set stays clear", () => {
    const y = viewSwitchScroll({ ...base, offset: 2000, cardTop: -900, buttons: { top: 200, bottom: 264 } });
    expect(y).toBe(2000 - (1180 - 16 - 264));
  });

  it("List view opened with the open exercise below: up until its buttons are clear, never past the top", () => {
    const y = viewSwitchScroll({ ...base, offset: 0, cardTop: 1500, buttons: { top: 1900, bottom: 1964 } });
    expect(y).toBe(1964 + 16 - 1180);
    // Still never lifts the buttons above the top.
    const tall = viewSwitchScroll({ ...base, offset: 0, cardTop: 1500, buttons: { top: 1500, bottom: 2564 } });
    expect(tall).toBe(1500 - (410 + 16));
  });

  it("nothing moves when the card already shows", () => {
    expect(viewSwitchScroll({ ...base, offset: 300, cardTop: 500, buttons: { top: 800, bottom: 864 } })).toBeNull();
    expect(viewSwitchScroll({ ...base, offset: 300, cardTop: 500, buttons: null })).toBeNull();
  });

  it("with no set to start, the card's top comes into view from above or below", () => {
    expect(viewSwitchScroll({ ...base, offset: 900, cardTop: 100, buttons: null })).toBe(900 - (426 - 100));
    expect(viewSwitchScroll({ ...base, offset: 0, cardTop: 1500, buttons: null })).toBe(1500 - 426);
    expect(viewSwitchScroll({ ...base, offset: 100, cardTop: -2000, buttons: null })).toBe(0);
    expect(viewSwitchScroll({ ...base, offset: 0, cardTop: 100, buttons: null })).toBeNull();
    expect(viewSwitchScroll({ ...base, offset: 0, cardTop: Number.NaN, buttons: null })).toBeNull();
  });

  it("with buttons, it is the rest bar's own rule, with the screen's foot standing in for the bar", () => {
    const o = { ...base, offset: 700, cardTop: -50, buttons: { top: 900, bottom: 964 } };
    expect(viewSwitchScroll(o)).toBe(clearOfRestBarShowingName({ buttonsTop: 900, buttonsBottom: 964, restTop: 1180, visibleTop: 410, offset: 700, gap: 16, nameTop: -50 }));
  });
});

describe("3. a set row says “1 rep”, as the note does", () => {
  it("every kind of row, at 1 and at more", () => {
    expect(setText({ weightKg: 80, reps: 1 }, "bench-press", "Bench press")).toBe("1 rep · 80 kg");
    expect(setText({ weightKg: 80, reps: 8 }, "bench-press", "Bench press")).toBe("8 reps · 80 kg");
    expect(setText({ weightKg: 0, reps: 1 }, "push-up", "Push-up")).toBe("1 rep · bodyweight");
    expect(setText({ weightKg: 0, reps: 12 }, "push-up", "Push-up")).toBe("12 reps · bodyweight");
    expect(setText({ weightKg: 0, reps: 1 }, "band-pull-apart", "Band pull-apart")).toBe("1 rep · band");
    expect(setText({ weightKg: 20, reps: 1 }, "weighted-pull-up", "Weighted pull-up")).toBe("1 rep · +20 kg");
    expect(setText({ weightKg: 20, reps: 1 }, "assisted-pullup", "Assisted pull-up")).toBe("1 rep · 20 kg assistance");
    expect(setText({ weightKg: 0, reps: 1 }, "plank", "Plank")).toBe("1 sec");
    expect(setText({ weightKg: 0, reps: 45 }, "plank", "Plank")).toBe("45 sec");
    expect(setText({ weightKg: 24, reps: 1 }, "farmers-carry", "Farmer’s carry")).toBe("1 sec · 24 kg");
    expect(setText({ weightKg: 24, reps: 40 }, "farmers-carry", "Farmer’s carry")).toBe("40 sec · 24 kg");
  });

  it("the row and the note agree, for reps and seconds", () => {
    expect(setText({ weightKg: 80, reps: 1 }, "bench-press", "Bench press").startsWith(keptText(1, "reps"))).toBe(true);
    expect(setText({ weightKg: 0, reps: 1 }, "plank", "Plank")).toBe(keptText(1, "seconds"));
    expect(setText({ weightKg: 0, reps: 8000 }, "plank", "Plank")).toBe(keptText(8000, "seconds"));
  });

  it("thousands still grouped (batch 8)", () => {
    expect(setText({ weightKg: 500, reps: 8000 }, "bench-press", "Bench press", "lb")).toBe("8,000 reps · 1,102.3 lb");
  });
});

describe("4. best-lift lines group thousands on screen, as the rows do", () => {
  it("a saved personal best reads as the rows above it", () => {
    expect(prOnScreen("Machine hack squat 105 kg × 8000", "kg")).toBe("Machine hack squat 105 kg × 8,000");
    expect(prOnScreen("Bench press 500 kg × 2", "lb")).toBe("Bench press 1,102.3 lb × 2");
    expect(prOnScreen("Weighted pull-up +32.5 kg × 1200", "kg")).toBe("Weighted pull-up +32.5 kg × 1,200");
    // Older records (“80kg x 8”) are tidied first, as before.
    expect(prOnScreen("Squat 80kg x 1200", "kg")).toBe("Squat 80 kg × 1,200");
    // Small figures read as they always have.
    expect(prOnScreen("Bench press 82.5 kg × 8", "kg")).toBe(prInUnit("Bench press 82.5 kg × 8", "kg"));
    expect(prOnScreen("Bench press 82.5 kg × 8", "lb")).toBe(prInUnit("Bench press 82.5 kg × 8", "lb"));
  });

  it("what is saved and what share cards draw do not change", () => {
    expect(prInUnit("Machine hack squat 105 kg × 8000", "kg")).toBe("Machine hack squat 105 kg × 8000");
    expect(prInUnit("Bench press 500 kg × 2", "lb")).toBe("Bench press 1102.3 lb × 2");
    expect(formatTrackedWeight(500, "strength", false, "lb")).toBe("1102.3 lb");
  });

  it("the exercise library's best set", () => {
    const set = (weightKg, reps) => ({ weightKg, reps, rpe: 8, done: true, setType: "working" });
    const workout = (exerciseId, sets) => ({ id: exerciseId, date: "2026-12-08", week: 1, programmeId: "p", dayId: "d", title: "Day", durationMin: 30, volumeKg: 0, prs: [], exercises: [{ exerciseId, name: exerciseId, isLower: false, sets }] });
    expect(exerciseStats(exerciseById("bench-press"), [workout("bench-press", [set(32.5, 1200)])], 30)?.bestSet).toBe("32.5 kg × 1,200");
    expect(exerciseStats(exerciseById("bench-press"), [workout("bench-press", [set(500, 2)])], 30, "lb")?.bestSet).toBe("1,102.3 lb × 2");
    expect(exerciseStats(exerciseById("farmers-carry"), [workout("farmers-carry", [set(500, 1200)])], 30, "lb")?.bestSet).toBe("1,200 sec · 1,102.3 lb");
    expect(exerciseStats(exerciseById("assisted-pullup"), [workout("assisted-pullup", [set(20, 1200)])], 30)?.bestSet).toBe("1,200 reps · 20 kg help");
    // Small figures as before.
    expect(exerciseStats(exerciseById("bench-press"), [workout("bench-press", [set(82.5, 8)])], 30)?.bestSet).toBe("82.5 kg × 8");
  });
});
