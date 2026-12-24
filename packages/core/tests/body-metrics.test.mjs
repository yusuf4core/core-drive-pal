import { describe, expect, test } from "bun:test";
import { importedReading, shouldWriteBodyReading, bmi, checkEntry, checkTarget, goalAllowedFor, leanMassKg, metricsFor, MIN_TARGET_BMI, series, targetKindOf, targetKinds, trendChange, trendLine, usableBodyFat, youthTargetRefusal } from "../src/body-metrics.ts";
import { dayTargets, fatFreeMass, LEAN_PROTEIN, bmr } from "../src/plan-nutrition.ts";
import { targetsBy, userProfileFromRow } from "../src/game-replay.ts";
import { SCORING_VERSIONS } from "../src/scoring.ts";
import { JAKE_PROFILE } from "../src/goals.ts";
import { RESOURCES } from "../src/language-files.ts";
import { coachBodyLines, coachContext } from "../src/coach-prompt.ts";
import { defaultPrefs, prefsFromAccount, prefsToSettings, readPrefs } from "../src/preferences.ts";

const TODAY = "2026-12-21";
const back = (n) => new Date((Date.parse(`${TODAY}T00:00:00Z`) / 864e5 - n) * 864e5).toISOString().slice(0, 10);

describe("body metrics: what can be tracked", () => {
  test("adults track weight, body fat, skeletal muscle and waist", () => {
    expect(metricsFor(30)).toEqual(["weight", "bodyFat", "muscle", "waist"]);
  });

  test("under 18s: no body fat %, BMI or waist", () => {
    expect(metricsFor(16)).toEqual(["weight", "muscle"]);
    expect(bmi(175, 70, 17)).toBeNull();
    const r = checkEntry({ date: TODAY, weightKg: 60, bodyFatPct: 15 }, 16);
    expect(r.ok).toBe(false);
    expect(r.errors.bodyFat).toBeTruthy();
    expect(checkEntry({ date: TODAY, waistCm: 70 }, 17).ok).toBe(false);
    expect(checkEntry({ date: TODAY, weightKg: 60, musclePct: 40 }, 16).ok).toBe(true);
    expect(usableBodyFat(15, 17)).toBeNull();
  });

  test("readings must be in range, and at least one given", () => {
    expect(checkEntry({ date: TODAY, weightKg: 20 }, 30).ok).toBe(false);
    expect(checkEntry({ date: TODAY, bodyFatPct: 80 }, 30).ok).toBe(false);
    expect(checkEntry({ date: TODAY }, 30).ok).toBe(false);
    const ok = checkEntry({ date: TODAY, weightKg: 80.04, bodyFatPct: 18.26, waistCm: 84 }, 30);
    expect(ok).toEqual({ ok: true, entry: { date: TODAY, source: "manual", weightKg: 80, bodyFatPct: 18.3, waistCm: 84 } });
  });

  test("BMI is worked out, never asked, to one decimal", () => {
    expect(bmi(180, 81, 30)).toBe(25);
    expect(bmi(null, 81, 30)).toBeNull();
    expect(bmi(180, null, 30)).toBeNull();
  });

  test("lean mass from body fat", () => {
    expect(leanMassKg(80, 20)).toBe(64);
  });

  test("display can be hidden from Today and Profile, on by default, and kept on the account", () => {
    const d = defaultPrefs("GB");
    expect([d.bodyOnToday, d.bodyOnProfile]).toEqual([true, true]);
    const hidden = readPrefs({ bodyOnToday: false }, d);
    expect([hidden.bodyOnToday, hidden.bodyOnProfile]).toEqual([false, true]);
    expect(prefsToSettings(hidden)).toMatchObject({ body_on_today: false, body_on_profile: true });
    expect(prefsFromAccount({ body_on_profile: false }, null, d).bodyOnProfile).toBe(false);
  });
});

describe("trends", () => {
  test("a manual reading wins over an app’s on the same day", () => {
    const s = series([{ date: TODAY, weightKg: 80, source: "manual" }, { date: TODAY, weightKg: 81, source: "google_health" }, { date: back(1), weightKg: 79, source: "google_health" }], "weight");
    expect(s).toEqual([{ date: back(1), value: 79 }, { date: TODAY, value: 80 }]);
  });

  test("one high reading barely moves the trend", () => {
    const pts = [14, 12, 10, 8, 6, 4, 2].map((b) => ({ date: back(b), value: 80 })).concat([{ date: TODAY, value: 83 }]);
    const line = trendLine(pts);
    expect(line.at(-1).value).toBe(83);
    expect(line.at(-1).trend).toBeLessThan(81);
  });

  test("change a week needs 3 readings over at least a week", () => {
    expect(trendChange(trendLine([{ date: back(2), value: 80 }, { date: TODAY, value: 79 }]), TODAY)).toBeNull();
    const down = trendLine([28, 21, 14, 7, 0].map((b) => ({ date: back(b), value: 80 - (28 - b) / 14 })));
    const c = trendChange(down, TODAY);
    expect(c.change).toBeLessThan(0);
    expect(c.perWeek).toBeLessThan(0);
  });
});

describe("target weight and date", () => {
  const base = { goal: "lose", targetKg: 75, targetDate: null, currentKg: 80, heightCm: 180, age: 30, today: TODAY };

  test("a sensible target is fine", () => {
    expect(checkTarget(base)).toEqual({ ok: true, perWeekKg: null });
    expect(checkTarget({ ...base, targetDate: back(-70) }).ok).toBe(true);
  });

  test("very low targets are refused, with support", () => {
    const lowest = Math.ceil(MIN_TARGET_BMI * 1.8 * 1.8 * 10) / 10;
    expect(checkTarget({ ...base, targetKg: lowest }).ok).toBe(true);
    const r = checkTarget({ ...base, targetKg: 55 });
    expect(r).toMatchObject({ ok: false, reason: "too-low", support: true });
    // Without a height, an absolute floor.
    expect(checkTarget({ ...base, heightCm: null, targetKg: 38 })).toMatchObject({ ok: false, reason: "too-low", support: true });
  });

  test("no “ideal” wording anywhere in the member’s words", () => {
    for (const ns of Object.values(RESOURCES["en-GB"])) expect(JSON.stringify(ns).toLowerCase()).not.toMatch(/ideal (?:weight|body|bmi)/);
    expect(JSON.stringify(RESOURCES["en-GB"].plan.bodyMetrics)).not.toMatch(/ideal|healthy weight|overweight|obese|underweight/i);
  });

  test("under 18s: no fat-loss goal and no target below their weight", () => {
    expect(goalAllowedFor("lose", 17)).toBe(false);
    expect(goalAllowedFor("lose", 18)).toBe(true);
    expect(checkTarget({ ...base, age: 17, goal: "maintain", targetKg: 78 })).toMatchObject({ ok: false, reason: "youth-loss", support: true });
    expect(checkTarget({ ...base, age: 17, goal: "build", targetKg: 82 }).ok).toBe(true);
  });

  test("the database's refusal of an under 18's target shows the same line and support box as checkTarget", () => {
    const fromCheck = checkTarget({ ...base, age: 17, goal: "maintain", targetKg: 78 });
    expect(youthTargetRefusal()).toEqual(fromCheck);
    expect(youthTargetRefusal()).toMatchObject({ ok: false, reason: "youth-loss", support: true, message: RESOURCES["en-GB"].plan.bodyMetrics.youthNoLoss });
    expect(youthTargetRefusal().message).not.toMatch(/ideal/i);
  });

  test("under 18s are only offered gaining or keeping steady, never weight loss", () => {
    for (const age of [0, 16, 17]) expect(targetKinds(age)).toEqual(["none", "gain", "maintain"]);
    expect(targetKinds(18)).toContain("lose");
    expect(targetKindOf(null, 60)).toBe("none");
    expect(targetKindOf(60.4, 60)).toBe("maintain");
    expect(targetKindOf(64, 60)).toBe("gain");
    expect(targetKindOf(55, 60)).toBe("lose");
    // Keeping steady at the current weight passes the target check for a 16-year-old.
    expect(checkTarget({ goal: "build", targetKg: 60, targetDate: null, currentKg: 60, heightCm: 170, age: 16, today: "2026-12-21" }).ok).toBe(true);
  });

  test("loss is capped at about 1% of body weight a week, with the soonest safe date", () => {
    // 5 kg in 4 weeks from 80 kg is 1.56% a week.
    const r = checkTarget({ ...base, targetDate: back(-28) });
    expect(r).toMatchObject({ ok: false, reason: "too-fast", support: false });
    // 5 kg at 0.8 kg a week: 44 days.
    expect(r.soonest).toBe(back(-44));
    expect(checkTarget({ ...base, targetDate: r.soonest }).ok).toBe(true);
  });

  test("a date in the past or under a week away is refused", () => {
    expect(checkTarget({ ...base, targetDate: back(-3) }).reason).toBe("date-past");
  });

  test("a target the other way from the goal is refused", () => {
    expect(checkTarget({ ...base, targetKg: 85 }).reason).toBe("wrong-way");
    expect(checkTarget({ ...base, goal: "build", targetKg: 75 }).reason).toBe("wrong-way");
  });
});

describe("energy and protein use lean mass with body fat %", () => {
  const input = { goal: "build", sex: "male", age: 30, heightCm: 180, weightKg: 90, activity: "moderate", bodyResponse: null };

  test("protein per kg of lean mass", () => {
    const lean = dayTargets({ ...input, bodyFatPct: 25 }, []);
    expect(lean.protein).toBe(Math.round(90 * 0.75 * LEAN_PROTEIN.build));
    // Without body fat, per kg of body weight as before.
    expect(dayTargets(input, []).protein).toBe(180);
    expect(lean.protein).toBeLessThan(180);
  });

  test("resting energy from lean mass, and fat-free mass measured", () => {
    expect(bmr({ ...input, bodyFatPct: 20 })).toBeCloseTo(370 + 21.6 * 72, 5);
    expect(fatFreeMass({ ...input, bodyFatPct: 20 })).toBe(72);
  });

  test("under 18s: body fat is never used", () => {
    expect(dayTargets({ ...input, age: 17, bodyFatPct: 25 }, [])).toEqual(dayTargets({ ...input, age: 17 }, []));
  });

  test("scoring uses lean mass only from version 7", () => {
    const profile = { ...JAKE_PROFILE, bodyFatPct: 25 };
    const v6 = SCORING_VERSIONS.find((v) => v.version === 6);
    const v7 = SCORING_VERSIONS.find((v) => v.version === 7);
    expect(targetsBy(v6, profile, 32, false)).toEqual(targetsBy(v6, JAKE_PROFILE, 32, false));
    expect(targetsBy(v7, profile, 32, false).protein).not.toBe(targetsBy(v6, profile, 32, false).protein);
  });

  test("the profile row carries body fat to the replay", () => {
    expect(userProfileFromRow({ body_fat_pct: "21.5" }).bodyFatPct).toBe(21.5);
    expect(userProfileFromRow({ body_fat_pct: null }).bodyFatPct).toBeUndefined();
  });
});

describe("the AI coach sees metrics within its rules", () => {
  const body = { weightKg: 82.4, kgPerWeek: -0.4, bodyFatPct: 21, musclePct: 38, waistCm: 86, targetKg: 78, targetDate: "2027-03-01", checkIn: "You’re on track, so nothing needs to change." };
  const nutrition = { nutrition: true, training: false };
  const base = { age: 30, goal: "lose", experience: null, equipment: null, trainingDays: 3, targets: null, plan: null, days: [] };

  test("adults: readings, trend, target and check-in", () => {
    const text = coachContext({ ...base, body }, nutrition);
    expect(text).toMatch(/weight 82.4 kg, trend -0.4 kg a week, body fat 21%/);
    expect(text).toMatch(/target 78 kg by 2027-03-01/);
    expect(text).toMatch(/never suggest a lower target/);
    expect(text).toMatch(/check-in: You’re on track/);
  });

  test("under 18s: direction and muscle only, never a weight-loss angle", () => {
    const lines = coachBodyLines(body, 16);
    expect(lines.join(" ")).not.toMatch(/82|21%|86|78/);
    expect(lines.join(" ")).toMatch(/going down.*Skeletal muscle 38%.*Never suggest losing/);
  });

  test("Hide numbers: no figures at all", () => {
    const lines = coachBodyLines(body, 30, true);
    expect(lines.join(" ")).not.toMatch(/\d/);
  });

  test("only for food questions, and nothing without metrics", () => {
    expect(coachContext({ ...base, body }, { nutrition: false, training: true })).not.toMatch(/Body metrics/);
    expect(coachBodyLines(null, 30)).toEqual([]);
  });
});

describe("readings from other apps", () => {
  test("never written over one entered by hand", () => {
    expect(shouldWriteBodyReading("google_health", "manual")).toBe(false);
    expect(shouldWriteBodyReading("google_health", "health_connect")).toBe(true);
    expect(shouldWriteBodyReading("google_health", null)).toBe(true);
    expect(shouldWriteBodyReading("manual", "google_health")).toBe(true);
  });

  test("out-of-range values are dropped, and under 18s (or an unknown age) get no body fat", () => {
    expect(importedReading({ date: TODAY, weightKg: 80.04, bodyFatPct: 18.26 }, "google_health", 30)).toEqual({ date: TODAY, source: "google_health", weightKg: 80, bodyFatPct: 18.3 });
    expect(importedReading({ date: TODAY, weightKg: 60, bodyFatPct: 15 }, "google_health", 17)).toEqual({ date: TODAY, source: "google_health", weightKg: 60 });
    expect(importedReading({ date: TODAY, weightKg: 60, bodyFatPct: 15 }, "health_connect", 0).bodyFatPct).toBeUndefined();
    expect(importedReading({ date: TODAY, weightKg: 900, bodyFatPct: null }, "google_health", 30)).toBeNull();
  });
});
