// Follow-ups from the first-time member runs of 25 December: the Removed water message keeps clear of the entries,
// Describe and best lifts keep the member's work, true badge lines, the Feed's empty line and Today's steady figures.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chipsAfterRemoval, clearOfFromParams, clearOfParams, clearOfRows, TOAST_HEIGHT, toastBottomClearOf } from "../src/display.ts";
import { describeAsksBeforeLeaving, describeSubtitle } from "../src/ai-logging.ts";
import { knownLiftsFromForm, LIFT_SWAPS, liftChipSwap, liftFormChanged, liftFormHasSomething } from "../src/muscle-map.ts";
import { badgeDoneLine, badgeSections } from "../src/badge-list.ts";
import { celebrationText } from "../src/celebrations.ts";
import { BADGES } from "../src/game.ts";
import { liveCoresLoading } from "../src/fuel.ts";
import { feedEmpty } from "../src/squad.ts";

const lang = (ns) => JSON.parse(readFileSync(join(import.meta.dir, "..", "languages", "en-GB", `${ns}.json`), "utf8"));
const rows = (sections) => sections.flatMap((s) => s.rows);
const badge = (id) => BADGES.find((b) => b.id === id);

describe("1 and 2. the water messages keep clear of what was tapped", () => {
  // An iPhone 17, 874 pt tall, with the toast's usual place 130 pt up: it covers 692 to 744.
  const H = 874;
  const usual = 34 + 96;
  const at = (clearOf) => toastBottomClearOf({ containerBottom: H, bottom: usual, toastHeight: TOAST_HEIGHT, clearOf, topLimit: 62, gap: 8 });

  // The toast's span for a distance from the bottom: [top, bottom] in the window.
  const span = (bottom) => [H - bottom - TOAST_HEIGHT, H - bottom];
  const covers = (bottom, e) => { const [t, b] = span(bottom); return e.bottom > t && e.top < b; };
  const removed = (rows, keep, under = 116) => at(clearOfRows(rows, { keep, under }));

  it("clearOfRows keeps each row, the total and the bar's edge; rows not measured are left out", () => {
    expect(clearOfRows([{ top: 600, bottom: 644 }, { top: 680, bottom: 760 }], { keep: { top: 480, bottom: 580 }, under: 116 }))
      .toEqual({ top: 600, bottom: 760, rows: [{ top: 600, bottom: 644 }, { top: 680, bottom: 760 }], keep: { top: 480, bottom: 580 }, under: 116 });
    expect(clearOfRows([undefined, { top: 680, bottom: 760 }])).toEqual({ top: 680, bottom: 760, rows: [{ top: 680, bottom: 760 }] });
    expect(clearOfRows([undefined, null])).toBeUndefined();
    expect(clearOfRows([{ top: 700, bottom: 700 }])).toBeUndefined();
  });

  it("few chips, clear of the usual place: the usual place", () => {
    expect(removed([{ top: 560, bottom: 604 }, { top: 640, bottom: 684 }], { top: 420, bottom: 520 })).toBe(usual);
  });

  it("seven chips reaching the usual place: the nearest place clear of every chip and the total, never over the total", () => {
    const glass = { top: 420, bottom: 464 };
    const entries = { top: 500, bottom: 760 };
    const total = { top: 300, bottom: 400 };
    const bottom = removed([glass, entries], total);
    for (const e of [glass, entries, total]) expect(covers(bottom, e)).toBe(false);
    expect(H - bottom).toBe(300 - 8);
    // The same layout gives the same place, every time.
    expect(removed([glass, entries], total)).toBe(bottom);
  });

  it("a gap below the chips, above the usual place, is used before going higher", () => {
    const bottom = removed([{ top: 300, bottom: 344 }, { top: 380, bottom: 620 }], { top: 200, bottom: 280 }, 116);
    // Usual covers 692 to 744; the chips end at 620, so this layout keeps the usual place.
    expect(bottom).toBe(usual);
    const lower = removed([{ top: 300, bottom: 344 }, { top: 380, bottom: 700 }], { top: 200, bottom: 280 }, 116);
    expect(lower).not.toBe(usual);
    for (const e of [{ top: 300, bottom: 344 }, { top: 380, bottom: 700 }, { top: 200, bottom: 280 }]) expect(covers(lower, e)).toBe(false);
  });

  it("at the largest text, rows taller than the screen: only what is on screen counts, and with no gap it sits at the top under the bar", () => {
    // Glass and Bottle partly under the bar, the entries running off the bottom, the total scrolled away.
    const bottom = removed([{ top: 50, bottom: 200 }, { top: 220, bottom: 1400 }], { top: -200, bottom: 40 }, 116);
    expect(span(bottom)[0]).toBe(116 + 8);
  });

  it("chipsAfterRemoval leaves the tapped chip out, keeps the row's top, and is undefined with none left", () => {
    const chips = [
      { key: "a", edges: { top: 300, bottom: 344 } },
      { key: "b", edges: { top: 300, bottom: 344 } },
      { key: "c", edges: { top: 360, bottom: 404 } },
    ];
    // The last chip alone on its line: the line goes with it.
    expect(chipsAfterRemoval(chips, "c")).toEqual({ top: 300, bottom: 344 });
    // The first chip: the next one moves into its place, so the top stays.
    expect(chipsAfterRemoval(chips, "a")).toEqual({ top: 300, bottom: 404 });
    // Order does not matter, and chips not measured are left out.
    expect(chipsAfterRemoval([chips[2], { key: "x", edges: undefined }, chips[0]], "c")).toEqual({ top: 300, bottom: 344 });
    expect(chipsAfterRemoval([chips[0]], "a")).toBeUndefined();
    expect(chipsAfterRemoval([], "a")).toBeUndefined();
  });

  it("largest text, chips ending just above the usual place: removing the last chip, then the next, both use the usual place", () => {
    // The toast's usual place covers 692 to 744. Glass and Bottle and the total are scrolled away; each entry has its
    // own line, the last one reaching into the usual place.
    const line = (i) => ({ key: `w${i}`, edges: { top: 130 + i * 80, bottom: 130 + i * 80 + 68 } });
    const chips = [0, 1, 2, 3, 4, 5, 6, 7].map(line); // the last line is 690 to 758
    const glass = { top: -400, bottom: -330 };
    const total = { top: -600, bottom: -450 };
    // Counting the chip being removed (round 2) sent the message to the top under the bar.
    const whole = { top: 130, bottom: 758 };
    expect(span(removed([glass, whole], total))[0]).toBe(116 + 8);
    // Without it, the usual place is clear.
    const first = removed([glass, chipsAfterRemoval(chips, "w7")], total);
    expect(first).toBe(usual);
    // The next removal at the same scroll lands in the same place.
    const second = removed([glass, chipsAfterRemoval(chips.slice(0, 7), "w6")], total);
    expect(second).toBe(first);
    // Removing a chip higher up leaves the last line in place (the chips after it only move up), so with no gap on
    // screen it still goes to the top under the bar.
    expect(span(removed([glass, chipsAfterRemoval(chips, "w2")], total))[0]).toBe(116 + 8);
  });

  it("with no bar edge given it keeps under the top limit", () => {
    const bottom = at(clearOfRows([{ top: 0, bottom: 2000 }]));
    expect(span(bottom)[0]).toBe(62 + 8);
  });

  it("plain edges (Glass and Bottle, Custom) keep their own rule", () => {
    expect(H - at({ top: 700, bottom: 744 })).toBe(700 - 8);
    expect(at({ top: 300, bottom: 344 })).toBe(usual);
  });

  it("Custom carries Glass and Bottle's edges to the water sheet, and only real numbers come back", () => {
    expect(clearOfParams({ top: 600.4, bottom: 644.6 })).toEqual({ clearTop: "600", clearBottom: "645" });
    expect(clearOfFromParams("600", "645")).toEqual({ top: 600, bottom: 645 });
    expect(clearOfParams(undefined)).toEqual({});
    expect(clearOfFromParams(undefined, undefined)).toBeUndefined();
    expect(clearOfFromParams("", "645")).toBeUndefined();
    expect(clearOfFromParams("abc", "645")).toBeUndefined();
    expect(clearOfFromParams("645", "600")).toBeUndefined();
    // Round trip: the sheet's toast keeps clear of the same row Glass and Bottle's own toast does.
    const row = { top: 700, bottom: 744 };
    expect(at(clearOfFromParams(...Object.values(clearOfParams(row))))).toBe(at(row));
  });
});

describe("3. a support reply on Describe has no meal-logging line", () => {
  it("the subtitle goes while support shows, and comes back as it was without it", () => {
    expect(describeSubtitle("meal", null, true)).toBe("");
    expect(describeSubtitle("meal", 7, true)).toBe("");
    expect(describeSubtitle("meal", null)).toBe(describeSubtitle("meal", null, false));
    expect(describeSubtitle("meal", null)).toContain("Type or say what you ate");
  });
});

describe("6. leaving Describe's results asks first only when foods would be lost", () => {
  it("asks with found foods while the results are on show", () => {
    expect(describeAsksBeforeLeaving({ found: 2, onTop: true })).toBe(true);
  });
  it("never with nothing found, nor while the confirm sheet above is saving them", () => {
    expect(describeAsksBeforeLeaving({ found: 0, onTop: true })).toBe(false);
    expect(describeAsksBeforeLeaving({ found: 2, onTop: false })).toBe(false);
  });
  it("the question and its buttons are plain, in the fuel namespace", () => {
    const words = lang("fuel").describeLeave;
    expect(words).toEqual({ title: "Leave without logging these foods?", stay: "Stay", leave: "Leave" });
  });
});

describe("5. Quick add's energy example reads as an example", () => {
  it("says For example, as the app's other examples do", () => {
    expect(lang("fuel").quickAdd.energyExample).toBe("For example, {{value}}");
  });
});

describe("7. best lifts: each chip remembers its own numbers", () => {
  const dumbbell = LIFT_SWAPS.bench[1].exerciseId;
  const barbell = LIFT_SWAPS.bench[0].exerciseId;
  // Chip taps in a row, as the form makes them: returns the form row and the memory after each.
  const tap = (state, exerciseId) => {
    const next = liftChipSwap(state.memory, "bench", state.row, exerciseId);
    return { memory: next.memory, row: next.row };
  };

  it("Save has something to save only when a selected chip has a number typed", () => {
    expect(liftFormHasSomething({})).toBe(false);
    expect(liftFormHasSomething({ bench: { weight: " ", reps: "" } })).toBe(false);
    // Numbers typed on another chip are kept aside, not in the form row: switching to an empty chip leaves nothing.
    const away = liftChipSwap({}, "squat", { weight: "200", reps: "5", exerciseId: LIFT_SWAPS.squat[2].exerciseId }, LIFT_SWAPS.squat[0].exerciseId);
    expect(liftFormHasSomething({ squat: away.row })).toBe(false);
    expect(knownLiftsFromForm({ squat: away.row }).lifts).toEqual([]);
    expect(liftFormHasSomething({ squat: { weight: "100", reps: "" } })).toBe(true);
    expect(liftFormHasSomething({ deadlift: { weight: "", reps: "5" } })).toBe(true);
  });

  it("nothing typed for one chip is carried to another, and going back restores it", () => {
    let s = { memory: {}, row: { weight: "80", reps: "5" } };
    s = tap(s, dumbbell);
    // Bench 80 x 5 never becomes a dumbbell weight: the dumbbell boxes start empty.
    expect(s.row).toEqual({ weight: "", reps: "", exerciseId: dumbbell });
    s = { ...s, row: { ...s.row, weight: "30", reps: "8" } };
    s = tap(s, barbell);
    expect(s.row).toEqual({ weight: "80", reps: "5", exerciseId: barbell });
    s = tap(s, dumbbell);
    expect(s.row).toEqual({ weight: "30", reps: "8", exerciseId: dumbbell });
  });

  it("Save takes only the chosen chip's numbers", () => {
    let s = { memory: {}, row: { weight: "80", reps: "5" } };
    s = tap(s, dumbbell);
    s = { ...s, row: { ...s.row, weight: "30", reps: "8" } };
    const { lifts, errors } = knownLiftsFromForm({ bench: s.row });
    expect(errors).toEqual({});
    expect(lifts).toEqual([{ lift: "bench", weightKg: 30, reps: 8, exerciseId: dumbbell }]);
    s = tap(s, barbell);
    expect(knownLiftsFromForm({ bench: s.row }).lifts).toEqual([{ lift: "bench", weightKg: 80, reps: 5 }]);
  });

  it("a saved lift, a chip tapped to look, then Save: nothing wrong is stored, the saved lift is kept", () => {
    const s = tap({ memory: {}, row: { weight: "80", reps: "5" } }, dumbbell);
    // The empty chosen row is left out, as on main, and saveKnownLifts keeps lifts left out.
    expect(knownLiftsFromForm({ bench: s.row })).toEqual({ lifts: [], errors: {} });
  });

  it("each lift has its own memory", () => {
    const squat = LIFT_SWAPS.squat[1].exerciseId;
    const a = liftChipSwap({}, "bench", { weight: "80", reps: "5" }, dumbbell);
    const b = liftChipSwap(a.memory, "squat", { weight: "", reps: "" }, squat);
    expect(b.row).toEqual({ weight: "", reps: "", exerciseId: squat });
    expect(liftChipSwap(b.memory, "bench", a.row, barbell).row).toEqual({ weight: "80", reps: "5", exerciseId: barbell });
  });

  it("knows when there are changes to lose", () => {
    const saved = { bench: { weight: "80", reps: "5" } };
    expect(liftFormChanged(saved, saved)).toBe(false);
    expect(liftFormChanged({}, {})).toBe(false);
    expect(liftFormChanged(saved, { bench: { weight: "82.5", reps: "5" } })).toBe(true);
    expect(liftFormChanged({}, { squat: { weight: "100", reps: "" } })).toBe(true);
    expect(liftFormChanged(saved, { bench: { weight: "80", reps: "5", exerciseId: dumbbell } })).toBe(true);
    // An empty row is no row, and the main lift chosen is no choice: neither is a change.
    expect(liftFormChanged({}, { squat: { weight: "", reps: "" } })).toBe(false);
    expect(liftFormChanged(saved, { bench: { weight: "80", reps: "5", exerciseId: barbell } })).toBe(false);
    // A chip tried and put back is no change either.
    const there = liftChipSwap({}, "bench", saved.bench, dumbbell);
    const tried = { bench: liftChipSwap(there.memory, "bench", there.row, barbell).row };
    expect(liftFormChanged(saved, tried)).toBe(false);
  });

  it("asks before closing in the train namespace, not a namespace another branch owns", () => {
    expect(lang("train").bestLiftsLeave).toEqual({ title: "Leave without saving your lifts?", stay: "Stay", leave: "Leave" });
  });
});

describe("8. every badge line is true to how the badge is earned", () => {
  it("Gold and Diamond come with a move up at a week's end (close_league), not for being placed there", () => {
    expect(badge("league-gold").how).toBe("Move up to the Gold league at the end of a week");
    expect(badge("league-diamond").how).toBe("Move up to the Diamond league at the end of a week");
    expect(badge("league-gold").done).toBe("You moved up to the Gold league");
    // The close gives 'league-' || the tier moved into, only when promoted.
    const close = readFileSync(join(import.meta.dir, "..", "..", "..", "supabase", "migrations", "20261217110000_leagues.sql"), "utf8");
    expect(close).toMatch(/if v_outcome = 'promoted' then\s+insert into public\.user_badges[^;]*'league-' \|\| lower\(v_to::text\)/);
  });

  it("Group streak no longer carries a league line, and no badge says “Reach Gold league or higher”", () => {
    expect(badge("social-crew").name).toBe("Group streak");
    expect(badge("social-crew").how).not.toMatch(/league/i);
    expect(badge("social-crew").how).toBe("Keep a group streak: half your group shows up each day");
    for (const b of BADGES) expect(b.how).not.toBe("Reach Gold league or higher");
    expect(JSON.stringify(lang("game"))).not.toContain("Reach Gold league or higher");
  });

  it("no two badges share a line", () => {
    const lines = BADGES.map((b) => b.how);
    expect(new Set(lines).size).toBe(lines.length);
  });

  it("the first-week badges say what was done once earned; a locked row keeps the instruction", () => {
    const earned = [{ code: "social-friend", count: 1, firstEarnedAt: null }, { code: "strength-first", count: 1, firstEarnedAt: null }, { code: "consistency-7", count: 2, firstEarnedAt: null }, { code: "fuel-protein-3", count: 1, firstEarnedAt: null }];
    const all = rows(badgeSections(earned));
    const row = (id) => all.find((r) => r.id === id);
    expect(row("social-friend").how).toBe("You added your first friend");
    expect(row("social-friend").accessibilityLabel).toBe("First friend: earned. You added your first friend.");
    expect(row("strength-first").how).toBe("You finished your first logged workout");
    expect(row("consistency-7").how).toBe("You reached a 7-day streak");
    expect(row("fuel-protein-3").how).toBe("You hit your protein target on 3 days");
    const locked = rows(badgeSections([]));
    expect(locked.find((r) => r.id === "social-friend").how).toBe("Add your first friend");
    expect(locked.find((r) => r.id === "social-friend").accessibilityLabel).toBe("First friend: not earned yet. Add your first friend to earn it.");
  });

  it("every badge in the catalogue has its own done line, and earned rows all use it", () => {
    for (const b of BADGES) {
      expect(typeof b.done).toBe("string");
      expect(b.done).not.toBe(b.how);
    }
    const dones = BADGES.map((b) => b.done);
    expect(new Set(dones).size).toBe(dones.length);
    const earned = BADGES.map((b) => ({ code: b.id, count: 1, firstEarnedAt: null }));
    for (const r of rows(badgeSections(earned))) expect(r.how).toBe(badge(r.id).done);
    for (const r of rows(badgeSections([]))) expect(r.how).toBe(badge(r.id).how);
    expect(badgeDoneLine(badge("strength-10"))).toBe("You finished 10 workouts");
    expect(badgeDoneLine(badge("strength-pr"))).toBe("You set 3 personal records");
  });

  it("the volume badge's done line is in the member's unit", () => {
    expect(badgeDoneLine(badge("strength-volume"))).toBe("You lifted 25,000 kg in total");
    expect(badgeDoneLine(badge("strength-volume"), "lb")).toMatch(/^You lifted [\d,]+ lb in total$/);
  });

  it("the celebration uses the done line", () => {
    const look = celebrationText({ id: "badges-social-friend", kind: "badges", codes: ["social-friend"] }, badge);
    expect(look.body).toBe("You added your first friend.");
    for (const b of BADGES) {
      const one = celebrationText({ id: `badges-${b.id}`, kind: "badges", codes: [b.id] }, badge);
      expect(one.body).toBe(`${b.done}.`);
    }
  });

  it("done lines are plain copy: no em dash, straight quote or emoji", () => {
    for (const b of BADGES) {
      expect(b.done).not.toMatch(/[—'"]|\p{Extended_Pictographic}/u);
      expect(b.done.startsWith("You ")).toBe(true);
    }
  });
});

describe("9. the Feed's empty line says a past workout can be posted", () => {
  it("names History, in one short line", () => {
    const body = lang("squad").feedEmpty.friendsHaveNotPosted;
    expect(body).toContain("History");
    expect(body).toContain("Post to Squad");
    expect(body.split(". ").length).toBe(2);
    expect(feedEmpty(2)).toMatchObject({ kind: "friendsQuiet", body });
  });
});

describe("10. Today's figures wait for what sets today's targets", () => {
  const ready = { profile: false, food: false, water: false, plan: false, workouts: false };
  it("loading until the plan and the week's workouts are read, as well as profile, food and water", () => {
    expect(liveCoresLoading(ready)).toBe(false);
    for (const k of Object.keys(ready)) expect(liveCoresLoading({ ...ready, [k]: true })).toBe(true);
  });
});
