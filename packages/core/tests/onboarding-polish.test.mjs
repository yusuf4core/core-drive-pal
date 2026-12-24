// The polish round after the first-time-member test: injuries need a body part after Yes, a skipped experience gets
// the plain lifts screen, under 18s type a best of 6 reps or more, a unit switch never turns a typo into a real-looking
// value, the birthday says when a day needs its 0 and reads the date back in words, and VoiceOver speaks only on a drop.
// The birthday rules (what is a date, the 16+ gate) are unchanged: every way of typing a date still gives that date.
import { describe, expect, it } from "bun:test";
import {
  activityNote,
  bestLiftMinReps,
  bodyStatsOnUnitsChange,
  canContinue as canContinueCore,
  checkBirthday,
  checkBodyStats as checkBodyStatsCore,
  continueHint,
  continueNote,
  defaultOnboardingAnswers,
  dobDropped,
  dobFromEvent,
  dobHint,
  dobKeyIgnored,
  dobOldText,
  DOB_OLD_TEXT_MS,
  dobProblem,
  dobReadBack,
  dobText,
  engineAnswers,
  liftsFormShown,
  stepQuestions,
  typeDob,
  UNPICKED_ACTIVITY,
  YOUTH_BEST_LIFT_MIN_REPS,
} from "../src/onboarding-flow.ts";
import { knownLiftsFromForm } from "../src/muscle-map.ts";
import { ftInToCm } from "../src/units.ts";

// The plain path (FEATURES.onboardingPlainWords on): main's own path is in onboarding-flow.test.mjs.
const canContinue = (step, a, opts = {}) => canContinueCore(step, a, { ...opts, plain: true });
const checkBodyStats = (a, units = {}) => checkBodyStatsCore(a, units, { plain: true });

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

describe("a fast second key on the box’s old text never moves digits (dobFromEvent)", () => {
  const pad = (n) => String(n).padStart(2, "0");
  const del = (text, cursor) => text.slice(0, cursor - 1) + text.slice(cursor);
  const valid = (dob) => dob.d.length === 2 && dob.m.length === 2 && dob.y.length === 4 && dobProblem(dob, today) === null;
  // Every 5th day from 1925 to 2012.
  const dates = [];
  for (let t = Date.UTC(1925, 0, 1); t < Date.UTC(2013, 0, 1); t += 5 * 86400000) {
    const d = new Date(t);
    dates.push({ d: pad(d.getUTCDate()), m: pad(d.getUTCMonth() + 1), y: String(d.getUTCFullYear()) });
  }
  /** Two Deletes from `cursor` in a full box: slow (the second on the redrawn box) and fast (on the old text). */
  const doubleDelete = (dob0, cursor, read) => {
    const s0 = dobText(dob0);
    const i1 = del(s0, cursor);
    const dob1 = read(dob0, null, i1);
    const s1 = dobText(dob1);
    const c1 = s1 !== i1 ? s1.length : cursor - 1;
    const slow = c1 > 0 ? read(dob1, i1, del(s1, c1)) : dob1;
    const fast = cursor - 1 > 0 ? read(dob1, i1, del(i1, cursor - 1)) : dob1;
    return { slow, fast };
  };
  const newRule = (before, last, incoming) => dobFromEvent(before, last, incoming);
  const oldRule = (before, _last, incoming) => typeDob(before, incoming);
  const differentValid = (read) => {
    let bad = 0;
    for (const dob of dates) {
      for (let cursor = 1; cursor <= 10; cursor++) {
        const { slow, fast } = doubleDelete(dob, cursor, read);
        if (valid(fast) && dobText(fast) !== dobText(slow)) bad++;
      }
    }
    return bad;
  };

  it(`never ends on a different valid date than deleting slowly would (${dates.length} dates x 10 positions)`, () => {
    expect(differentValid(newRule)).toBe(0);
  });
  it("did on the old reading, which is what the reviewer saw (15/02/1990 became 10/02/1990)", () => {
    expect(dobText(doubleDelete({ d: "15", m: "02", y: "1990" }, 3, oldRule).fast)).toBe("10/02/1990");
    expect(differentValid(oldRule)).toBeGreaterThan(0);
    expect(valid(doubleDelete({ d: "15", m: "02", y: "1990" }, 3, newRule).fast)).toBe(false);
  });
  it("still types a whole date when every key lands on the old text (a box never redrawn)", () => {
    let bad = 0;
    for (const dob of dates.filter((_, i) => i % 3 === 0)) {
      const ways = [`${dob.d}${dob.m}${dob.y}`];
      if (Number(dob.d) >= 4 && Number(dob.m) >= 2) ways.push(`${Number(dob.d)}${Number(dob.m)}${dob.y}`);
      for (const keys of ways) {
        let native = "";
        let last = null;
        let got = { d: "", m: "", y: "" };
        for (const k of keys) {
          native += k;
          got = dobFromEvent(got, last, native);
          last = native;
        }
        if (dobText(got) !== `${dob.d}/${dob.m}/${dob.y}`) bad++;
      }
    }
    expect(bad).toBe(0);
  });
  it("reads a key on the redrawn box as usual, and a paste as usual", () => {
    const full = typeKeys("14031990");
    expect(dobFromEvent(full, "14/03/1990", "14/03/199")).toEqual(typeDob(full, "14/03/199"));
    expect(dobFromEvent(full, null, "01/01/2000")).toEqual(typeDob(full, "01/01/2000"));
    const part = typeDob(full, "14/0/1990");
    expect(dobText(part)).toBe("14/0");
    // After the redraw the member deletes again, on the text shown.
    expect(dobText(dobFromEvent(part, "14/0/1990", "14/"))).toBe("14");
  });
  it("reads a slow key on the redrawn box as a key, never as one on the old text (14/0, then 9)", () => {
    const full = typeKeys("14031990");
    // 03/1 selected in 14/03/1990 and 0 typed: the box keeps 14/0.
    const typed = "14/0990";
    const part = dobFromEvent(full, "14/03/1990", typed);
    expect(dobText(part)).toBe("14/0");
    // Then 9 at the end, after the redraw: 14/09 is one key on the text shown, not a Delete on the old text.
    expect(dobText(dobFromEvent(part, typed, "14/09"))).toBe("14/09");
    expect(dobText(dobFromEvent(part, "14/090", "14/09"))).toBe("14/09");
  });
  it("applies a fast Delete at the end of a rewritten box to the text shown", () => {
    const full = typeKeys("14031990");
    const typed = "14/0990";
    const part = dobFromEvent(full, "14/03/1990", typed);
    // The Delete lands on the old text 14/0990 before the redraw: it takes the last character of 14/0, as a slow one would.
    const fast = dobFromEvent(part, typed, "14/099");
    expect(fast).toEqual(typeDob(part, "14/"));
    expect(dobText(fast)).not.toBe("14/0");
    expect(dobKeyIgnored(part, typed, "14/099")).toBe(false);
  });
  it("says when a key was ignored, so the cursor can go back to the end, and only then", () => {
    const start = { d: "15", m: "04", y: "1994" };
    // First Delete after 04: the box keeps 15/0. The second, fast, lands in the middle of the old text 15/0/1994.
    const first = "15/0/1994";
    const part = dobFromEvent(start, "15/04/1994", first);
    expect(dobText(part)).toBe("15/0");
    expect(dobKeyIgnored(part, first, "15//1994")).toBe(true);
    expect(dobFromEvent(part, first, "15//1994")).toBe(part);
    // A key on the box as shown (a deliberate edit in the middle, or typing on) is never ignored.
    expect(dobKeyIgnored(part, first, "1/0")).toBe(false);
    expect(dobKeyIgnored(part, first, "15/05")).toBe(false);
    expect(dobKeyIgnored(part, null, "15/")).toBe(false);
    expect(dobKeyIgnored(part, "15/0", "1/0")).toBe(false);
  });

  it("keeps the old text only briefly, so a later selection or paste is read on the text shown", () => {
    const last = { text: "14/0990", at: 1000 };
    expect(dobOldText(null, 1000)).toBe(null);
    expect(dobOldText(last, 1000)).toBe("14/0990");
    expect(dobOldText(last, 1000 + DOB_OLD_TEXT_MS - 1)).toBe("14/0990");
    expect(dobOldText(last, 1000 + DOB_OLD_TEXT_MS)).toBe(null);
    // A clock that went back is not trusted.
    expect(dobOldText(last, 999)).toBe(null);
    // 04 (4 typed) selected and cleared, slowly: an empty box, as typeDob gives, not 0.
    const four = typeDob({ d: "", m: "", y: "" }, "4");
    expect(dobText(four)).toBe("04");
    expect(dobFromEvent(four, dobOldText({ text: "4", at: 0 }, 2000), "")).toEqual(typeDob(four, ""));
    expect(dobText(dobFromEvent(four, dobOldText({ text: "4", at: 0 }, 2000), ""))).toBe("");
  });

  it("with slow keys, gives exactly what typeDob gives, over 30,000 edit sequences", () => {
    // A fixed pseudo-random run: select and replace, paste, edits in the middle, then ordinary keys at the end. Single
    // keys keep the old text (the worst case: as if each came within DOB_OLD_TEXT_MS); a selection replaced or cleared,
    // or a paste, comes later than that (dobOldText gives null).
    let seed = 20261223;
    const rnd = (n) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % n;
    };
    const digit = () => String(rnd(10));
    /** [one key, the new text] */
    const edit = (s) => {
      const kind = rnd(7);
      const i = rnd(s.length + 1);
      const j = i + rnd(s.length - i + 1);
      if (kind === 0) return [true, s + digit()];
      if (kind === 1) return [true, s.slice(0, -1)];
      if (kind === 2) return [true, i > 0 ? s.slice(0, i - 1) + s.slice(i) : s + digit()];
      if (kind === 3) return [true, s.slice(0, i) + digit() + s.slice(i)];
      if (kind === 4) {
        const typed = Array.from({ length: rnd(4) }, digit).join("");
        return [j - i <= 1 && typed.length <= 1, s.slice(0, i) + typed + s.slice(j)];
      }
      if (kind === 5) return [false, rnd(2) ? Array.from({ length: 8 }, digit).join("") : `${pad(1 + rnd(28))}/${pad(1 + rnd(12))}/${1930 + rnd(80)}`];
      return [j - i <= 1, s.slice(0, i) + s.slice(j)];
    };
    let differ = 0;
    for (let run = 0; run < 30000; run++) {
      let plain = rnd(3) ? dates[rnd(dates.length)] : { d: "", m: "", y: "" };
      let read = plain;
      let last = null;
      for (let step = 0; step < 8; step++) {
        const [oneKey, incoming] = edit(dobText(read));
        plain = typeDob(plain, incoming);
        read = dobFromEvent(read, oneKey ? last : null, incoming);
        last = incoming;
        if (dobText(read) !== dobText(plain)) {
          differ++;
          break;
        }
      }
    }
    expect(differ).toBe(0);
  });
});

describe("the activity line names what an untouched answer builds with", () => {
  it("is the label of the level the plan uses, and goes once one is picked", () => {
    expect(UNPICKED_ACTIVITY).toBe("moderate");
    expect(engineAnswers(answers({ activity: null }), today).activity).toBe(UNPICKED_ACTIVITY);
    expect(activityNote({ activity: null })).toBe("Not sure? Leave it, and we’ll use “On my feet a lot”.");
    for (const level of ["sedentary", "light", "moderate", "active"]) expect(activityNote({ activity: level })).toBe(null);
  });
});
