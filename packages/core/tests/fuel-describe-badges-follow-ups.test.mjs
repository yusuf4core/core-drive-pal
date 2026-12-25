// Follow-ups from the first-time member runs of 25 December: the Removed water message keeps clear of the entries,
// Describe and best lifts keep the member's work, true badge lines, the Feed's empty line and Today's steady figures.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { clearOfFromParams, clearOfParams, clearOfRows, TOAST_HEIGHT, toastBottomClearOf } from "../src/display.ts";
import { describeAsksBeforeLeaving, describeSubtitle } from "../src/ai-logging.ts";
import { LIFT_SWAPS, liftFormChanged, liftRowAfterSwap } from "../src/muscle-map.ts";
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

  it("one clearOf spans Glass and Bottle and the entries under them", () => {
    expect(clearOfRows({ top: 600, bottom: 644 }, { top: 680, bottom: 760 })).toEqual({ top: 600, bottom: 760 });
    // Rows not measured are left out; with none, the toast shows in its usual place.
    expect(clearOfRows(undefined, { top: 680, bottom: 760 })).toEqual({ top: 680, bottom: 760 });
    expect(clearOfRows(undefined, null)).toBeUndefined();
    expect(clearOfRows({ top: 700, bottom: 700 })).toBeUndefined();
  });

  it("the Removed message sits above every entry and Glass and Bottle, so no chip is under it or under Undo", () => {
    const span = clearOfRows({ top: 600, bottom: 644 }, { top: 680, bottom: 760 });
    const bottom = at(span);
    const toastBottomEdge = H - bottom;
    // Its bottom edge is above the highest row it keeps clear of: no chip is under the message or its Undo.
    expect(toastBottomEdge).toBeLessThanOrEqual(600);
    expect(toastBottomEdge).toBe(600 - 8);
    // Clear of the entries only, it would sit over Glass and Bottle: why both rows are passed.
    expect(H - at({ top: 680, bottom: 760 })).toBeGreaterThan(600);
  });

  it("entries well above the toast leave it where it is", () => {
    expect(at(clearOfRows({ top: 300, bottom: 344 }, { top: 360, bottom: 420 }))).toBe(usual);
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
  it("says e.g. before the figure", () => {
    expect(lang("fuel").quickAdd.energyExample).toBe("e.g. {{value}}");
  });
});

describe("7. best lifts keep what was typed", () => {
  const dumbbell = LIFT_SWAPS.bench[1].exerciseId;
  const barbell = LIFT_SWAPS.bench[0].exerciseId;

  it("Progress and Train settings keep the weight and reps when the chip changes", () => {
    expect(liftRowAfterSwap({ weight: "80", reps: "5" }, dumbbell, true)).toEqual({ weight: "80", reps: "5", exerciseId: dumbbell });
    // And going back keeps them too.
    expect(liftRowAfterSwap({ weight: "80", reps: "5", exerciseId: dumbbell }, barbell, true)).toEqual({ weight: "80", reps: "5", exerciseId: barbell });
  });

  it("onboarding clears them, exactly as on main", () => {
    expect(liftRowAfterSwap({ weight: "80", reps: "5" }, dumbbell, false)).toEqual({ weight: "", reps: "", exerciseId: dumbbell });
    expect(liftRowAfterSwap(undefined, dumbbell, false)).toEqual({ weight: "", reps: "", exerciseId: dumbbell });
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
    const tried = { bench: liftRowAfterSwap(liftRowAfterSwap(saved.bench, dumbbell, true), barbell, true) };
    expect(liftFormChanged(saved, tried)).toBe(false);
  });

  it("asks before closing in the train namespace, not a namespace another branch owns", () => {
    expect(lang("train").bestLiftsLeave).toEqual({ title: "Leave without saving your lifts?", stay: "Stay", leave: "Leave" });
  });
});

describe("8. every badge line is true to how the badge is earned", () => {
  it("Gold and Diamond come with a move up at a week's end (close_league), not for being placed there", () => {
    expect(badge("league-gold").how).toBe("Move up to Gold league at the end of a week");
    expect(badge("league-diamond").how).toBe("Move up to Diamond league at the end of a week");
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
    expect(row("social-friend").accessibilityLabel).toBe("First friend, earned. You added your first friend.");
    expect(row("strength-first").how).toBe("You finished your first logged workout");
    expect(row("consistency-7").how).toBe("You reached a 7-day streak");
    expect(row("fuel-protein-3").how).toBe("You hit your protein target on 3 days");
    const locked = rows(badgeSections([]));
    expect(locked.find((r) => r.id === "social-friend").how).toBe("Add your first friend");
    expect(locked.find((r) => r.id === "social-friend").accessibilityLabel).toBe("First friend, locked. Add your first friend to earn it.");
  });

  it("an earned badge with no done line keeps how it was earned, in the member's units", () => {
    expect(badgeDoneLine(badge("league-winner"))).toBe("Finish first in your weekly league");
    expect(badgeDoneLine(badge("strength-volume"), "lb")).toContain("lb");
  });

  it("the celebration uses the done line", () => {
    const look = celebrationText({ id: "badges-social-friend", kind: "badges", codes: ["social-friend"] }, badge);
    expect(look.body).toBe("You added your first friend.");
    const other = celebrationText({ id: "badges-league-winner", kind: "badges", codes: ["league-winner"] }, badge);
    expect(other.body).toBe("Finish first in your weekly league.");
  });

  it("done lines are plain copy: no em dash, straight quote or emoji", () => {
    for (const b of BADGES) {
      if (!b.done) continue;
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
