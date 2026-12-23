// The polish round after the first-time-member test: injuries need a body part after Yes, a skipped experience gets
// the plain lifts screen, under 18s type a best of 6 reps or more, a unit switch never turns a typo into a real-looking
// value, the birthday says when a day needs its 0 and reads the date back in words, and VoiceOver speaks only on a drop.
// The birthday rules (what is a date, the 16+ gate) are unchanged: every way of typing a date still gives that date.
import { describe, expect, it } from "bun:test";
import {
  bestLiftMinReps,
  bodyStatsOnUnitsChange,
  canContinue,
  checkBirthday,
  checkBodyStats,
  continueHint,
  continueNote,
  defaultOnboardingAnswers,
  dobDropped,
  dobHint,
  dobReadBack,
  dobText,
  engineAnswers,
  liftsFormShown,
  stepQuestions,
  typeDob,
  YOUTH_BEST_LIFT_MIN_REPS,
} from "../src/onboarding-flow.ts";
import { knownLiftsFromForm } from "../src/muscle-map.ts";
import { ftInToCm } from "../src/units.ts";

const today = new Date(2026, 11, 9);
const EMPTY = { d: "", m: "", y: "" };
const adult = { d: "14", m: "03", y: "1990" };
const sixteen = { d: "01", m: "06", y: "2010" };
const seventeen = { d: "01", m: "06", y: "2009" };
const answers = (over = {}) => ({ ...defaultOnboardingAnswers(), dob: adult, goal: "build", experience: "intermediate", equipment: "gym", sex: "female", injuryAnswer: "no", ...over });
const typeKeys = (keys, from = EMPTY) => keys.split("").reduce((dob, k) => typeDob(dob, dobText(dob) + k), from);

describe("injuries: Yes with nowhere picked says where to pick, and that it can wait", () => {
  it("carries on as on main (Getting started asks where later), with a line by Continue", () => {
    const yes = answers({ injuryAnswer: "yes", injuries: [] });
    expect(canContinue("experience", yes)).toBe(true);
    expect(continueHint("experience", yes, { canSkip: true })).toBe(null);
    expect(continueNote("experience", yes)).toBe("Pick where it hurts, or tell us later on Today.");
    expect(continueNote("experience", { ...yes, injuries: ["knee"] })).toBe(null);
    expect(continueNote("experience", answers({ injuryAnswer: "no" }))).toBe(null);
    expect(continueNote("cardio", yes)).toBe(null);
  });
  it("still asks the question itself first", () => {
    expect(continueHint("experience", answers({ injuryAnswer: null }), { canSkip: false })).toBe("Answer “Any injuries or pain?” to carry on.");
  });
});

describe("a skipped experience gets the plain lifts screen", () => {
  it("opens the form only for some experience or more, or an event that asks for lifts", () => {
    expect(liftsFormShown({ experience: null, goal: "build", event: null })).toBe(false);
    expect(liftsFormShown({ experience: "beginner", goal: "build", event: null })).toBe(false);
    expect(liftsFormShown({ experience: "intermediate", goal: "build", event: null })).toBe(true);
    expect(liftsFormShown({ experience: "advanced", goal: "build", event: null })).toBe(true);
    expect(stepQuestions("lifts", answers({ experience: null, skipped: ["experience"] }))).toEqual(["startingWeights"]);
  });
  it("keeps the form for anyone who already typed a best", () => {
    expect(stepQuestions("lifts", answers({ experience: null, bestLifts: { squat: { weight: "60", reps: "5" } } }))).toEqual(["bestLifts"]);
  });
});

describe("under 18s type a best of 6 reps or more", () => {
  it("is 1 from 18 and 6 at 16 and 17, and 6 until the birthday is a date", () => {
    expect(bestLiftMinReps(adult, today)).toBe(1);
    expect(bestLiftMinReps(sixteen, today)).toBe(YOUTH_BEST_LIFT_MIN_REPS);
    expect(bestLiftMinReps(seventeen, today)).toBe(6);
    expect(bestLiftMinReps(EMPTY, today)).toBe(6);
    // The day of the 18th birthday.
    expect(bestLiftMinReps({ d: "09", m: "12", y: "2008" }, today)).toBe(1);
    expect(bestLiftMinReps({ d: "10", m: "12", y: "2008" }, today)).toBe(6);
  });
  it("refuses 1 to 5 reps with the range said, and takes 6 to 10", () => {
    for (let reps = 1; reps <= 12; reps++) {
      const { lifts, errors } = knownLiftsFromForm({ squat: { weight: "60", reps: String(reps) } }, { minReps: 6 });
      const ok = reps >= 6 && reps <= 10;
      expect(lifts.length).toBe(ok ? 1 : 0);
      if (!ok) expect(errors.squat).toBe("Enter 6 to 10 reps.");
    }
  });
  it("leaves everyone else as it was: 1 to 10", () => {
    expect(knownLiftsFromForm({ squat: { weight: "60", reps: "1" } }).lifts.length).toBe(1);
    expect(knownLiftsFromForm({ squat: { weight: "60", reps: "11" } }).errors.squat).toBe("Enter 1 to 10 reps.");
  });
});

describe("a unit switch never turns a typo into a real-looking value", () => {
  const ftIn = (ft, inch) => ({ height: "ft-in", weight: "kg", ftIn: { ft: String(ft), in: String(inch) } });
  it("clears 5 ft 13 in rather than making it 185 cm", () => {
    const heightCm = String(Math.round(ftInToCm(5, 13)));
    expect(heightCm).toBe("185");
    expect(bodyStatsOnUnitsChange({ heightCm, weightKg: "70" }, ftIn(5, 13))).toEqual({ heightCm: "", weightKg: "70" });
  });
  it("keeps a right height and weight, to show them converted", () => {
    const heightCm = String(Math.round(ftInToCm(5, 10)));
    expect(bodyStatsOnUnitsChange({ heightCm, weightKg: "70" }, ftIn(5, 10))).toEqual({ heightCm, weightKg: "70" });
    expect(bodyStatsOnUnitsChange({ heightCm: "178", weightKg: "70" }, { height: "cm", weight: "kg" })).toEqual({ heightCm: "178", weightKg: "70" });
    expect(bodyStatsOnUnitsChange({ heightCm: "", weightKg: "" }, { height: "cm", weight: "kg" })).toEqual({ heightCm: "", weightKg: "" });
  });
  it("clears 400 kg and 300 cm, each on its own", () => {
    expect(bodyStatsOnUnitsChange({ heightCm: "178", weightKg: "400" }, { height: "cm", weight: "kg" })).toEqual({ heightCm: "178", weightKg: "" });
    expect(bodyStatsOnUnitsChange({ heightCm: "300", weightKg: "70" }, { height: "cm", weight: "lb" })).toEqual({ heightCm: "", weightKg: "70" });
  });
  it("leaves nothing that checkBodyStats would then refuse", () => {
    for (const h of ["", "99", "100", "185", "250", "251"]) {
      for (const w of ["", "29", "30", "70", "300", "301"]) {
        const kept = bodyStatsOnUnitsChange({ heightCm: h, weightKg: w }, { height: "cm", weight: "kg" });
        expect(checkBodyStats({ sex: "male", ...kept }).ok).toBe(true);
      }
    }
  });
});

describe("how active day to day: nothing shows as picked, and the plan is the same", () => {
  it("starts empty, and an untouched answer still builds with On my feet a lot, as before", () => {
    expect(defaultOnboardingAnswers().activity).toBe(null);
    expect(engineAnswers(answers({ activity: null }), today).activity).toBe("moderate");
  });
});

describe("the birthday says when a day needs its 0", () => {
  it("asks for two digits after a lone day or month digit", () => {
    expect(dobHint(typeKeys("2"))).toBe("Use two digits for the day, such as 02.");
    expect(dobHint(typeKeys("211"))).toBe("Use two digits for the month, such as 01.");
    expect(dobHint(typeKeys("21"))).toBe("Now type the month and year.");
    expect(dobHint(typeKeys("2111"))).toBe("Now type the year.");
    expect(dobHint(EMPTY)).toBe("Type your birthday: day, month and year.");
  });
  it("is the line by Continue", () => {
    expect(continueHint("birthday", { ...defaultOnboardingAnswers(), dob: typeKeys("2") })).toBe("Use two digits for the day, such as 02.");
  });
});

describe("the birthday read back in words", () => {
  it("reads the day and month, then the whole date", () => {
    expect(dobReadBack(typeKeys("02111990"), today)).toBe("2 November 1990");
    // The tester’s 2, 1, 1, 1, 9, 9, 0: the words show 21 November before Continue can be used.
    expect(dobText(typeKeys("2111990"))).toBe("21/11/990");
    expect(dobReadBack(typeKeys("2111990"), today)).toBe("21 November");
    expect(dobReadBack(typeKeys("2902"), today)).toBe("29 February");
    expect(dobReadBack(typeKeys("7"), today)).toBe(null);
    expect(dobReadBack(typeKeys("140"), today)).toBe(null);
  });
  it("shows nothing while there is a problem", () => {
    expect(dobReadBack(typeKeys("3104"), today)).toBe(null);
    expect(dobReadBack(typeKeys("32"), today)).toBe(null);
    expect(dobReadBack(typeKeys("29021900"), today)).toBe(null);
    expect(dobReadBack(typeKeys("01012030"), today)).toBe(null);
  });
});

describe("VoiceOver speaks only when digits were dropped", () => {
  it("is quiet on ordinary typing, a 0 added, and a refused ninth digit", () => {
    expect(dobDropped(typeDob(EMPTY, "7"), "7")).toBe(false);
    const day = typeKeys("14");
    expect(dobDropped(typeDob(day, "14/7"), "14/7")).toBe(false);
    const full = typeKeys("14031990");
    expect(dobDropped(typeDob(full, "14/03/19901"), "14/03/19901")).toBe(false);
    for (let i = 1; i <= 8; i++) {
      const typed = "14031990".slice(0, i);
      expect(dobDropped(typeDob(EMPTY, typed), typed)).toBe(false);
    }
  });
  it("speaks when a delete in the middle drops the rest", () => {
    const full = typeKeys("14031990");
    // Delete the 3.
    expect(dobDropped(typeDob(full, "14/0/1990"), "14/0/1990")).toBe(true);
    // Delete the slash after 23.
    const other = typeKeys("23121985");
    expect(dobDropped(typeDob(other, "2312/1985"), "2312/1985")).toBe(true);
  });
});

describe("every way of typing a date still gives that date, and the 16+ gate is unchanged", () => {
  const pad = (n) => String(n).padStart(2, "0");
  const dates = [];
  for (const year of [1920, 1990, 2000, 2008, 2010]) {
    for (let t = Date.UTC(year, 0, 1); new Date(t).getUTCFullYear() === year; t += 86400000) {
      const d = new Date(t);
      dates.push({ d: d.getUTCDate(), m: d.getUTCMonth() + 1, y: year });
    }
  }
  const iso = ({ d, m, y }) => `${y}-${pad(m)}-${pad(d)}`;
  const words = ({ d, m, y }) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(Date.UTC(y, m - 1, d, 12));
  it(`gives the same date typed key by key, with one-digit days and months, and pasted (${dates.length} dates)`, () => {
    let bad = 0;
    for (const date of dates) {
      const eight = `${pad(date.d)}${pad(date.m)}${date.y}`;
      const ways = [
        typeKeys(eight),
        typeDob(EMPTY, eight),
        typeDob(EMPTY, `${pad(date.d)}/${pad(date.m)}/${date.y}`),
        typeDob(typeKeys("14031990"), `${pad(date.d)}/${pad(date.m)}/${date.y}`),
      ];
      // A one-digit day of 4 to 9 or month of 2 to 9 gets its 0.
      if (date.d >= 4 || date.m >= 2) ways.push(typeKeys(`${date.d >= 4 ? date.d : pad(date.d)}${date.m >= 2 ? date.m : pad(date.m)}${date.y}`));
      // 16 on or before today (9 December 2026) is let in, as before; a later 2010 birthday is turned away.
      const sixteen = iso(date) <= "2010-12-09";
      for (const dob of ways) {
        const v = checkBirthday(dob, today);
        const same = dob.d === pad(date.d) && dob.m === pad(date.m) && dob.y === String(date.y);
        const gate = sixteen ? v.ok && v.dateOfBirth === iso(date) : !v.ok && v.underAge;
        if (!same || !gate || dobReadBack(dob, today) !== words(date)) bad++;
      }
    }
    expect(bad).toBe(0);
  });
  it("accepts the 16th birthday and refuses the day after, as before", () => {
    expect(checkBirthday({ d: "09", m: "12", y: "2010" }, today)).toMatchObject({ ok: true, age: 16 });
    expect(checkBirthday({ d: "10", m: "12", y: "2010" }, today)).toMatchObject({ ok: false, underAge: true });
    expect(checkBirthday({ d: "29", m: "02", y: "1900" }, today).ok).toBe(false);
  });
});
