import { describe, expect, it } from "bun:test";
import {
  buildOnboardingResult,
  checkBirthday,
  checkBodyStats,
  defaultOnboardingAnswers,
  QUESTIONS_INTRO,
  canContinue,
  onboardingPlanPreferences,
  questionNumber,
  restoreOnboardingAnswers,
  showMarketingConsent,
} from "../src/onboarding-flow.ts";

const today = new Date(2026, 11, 9);
const answers = (over = {}) => ({ ...defaultOnboardingAnswers(), dob: { d: "14", m: "03", y: "2000" }, goal: "build", experience: "intermediate", equipment: "gym", sex: "male", heightCm: "182", weightKg: "84", ...over });

describe("checkBirthday", () => {
  it("accepts 16 and over", () => {
    expect(checkBirthday({ d: "9", m: "12", y: "2010" }, today)).toEqual({ ok: true, dateOfBirth: "2010-12-09", age: 16 });
  });
  it("blocks under 16 and says so", () => {
    const v = checkBirthday({ d: "10", m: "12", y: "2010" }, today);
    expect(v.ok).toBe(false);
    expect(v.underAge).toBe(true);
  });
  it("rejects a date that does not exist", () => {
    expect(checkBirthday({ d: "31", m: "02", y: "2000" }, today)).toEqual({ ok: false, underAge: false, error: "Enter a real date (DD MM YYYY)." });
  });
});

describe("checkBodyStats", () => {
  it("needs sex but lets height and weight be blank", () => {
    expect(checkBodyStats({ sex: null, heightCm: "", weightKg: "" })).toEqual({ ok: false, errors: { sex: "Choose one. It sets your energy target." } });
    expect(checkBodyStats({ sex: "female", heightCm: "", weightKg: "" })).toEqual({ ok: true, heightCm: null, weightKg: null });
  });
  it("keeps height and weight to the ranges the profile accepts", () => {
    const v = checkBodyStats({ sex: "male", heightCm: "99", weightKg: "301" });
    expect(v.ok).toBe(false);
    expect(Object.keys(v.errors).sort()).toEqual(["heightCm", "weightKg"]);
    expect(checkBodyStats({ sex: "male", heightCm: "182.44", weightKg: "84" })).toEqual({ ok: true, heightCm: 182.4, weightKg: 84 });
  });
});

describe("restoreOnboardingAnswers", () => {
  it("round-trips saved answers", () => {
    const a = answers({ trainingDays: 4, split: "upper-lower", step: 5, inviteCode: "sam", healthConsent: true });
    expect(restoreOnboardingAnswers(JSON.parse(JSON.stringify(a)))).toEqual(a);
  });
  it("falls back to defaults for junk", () => {
    expect(restoreOnboardingAnswers(null)).toEqual(defaultOnboardingAnswers());
    const r = restoreOnboardingAnswers({ goal: "fly", trainingDays: 9, timeSlot: "noon", dob: { d: "1a2" }, step: -1, sex: "x" });
    expect(r.goal).toBe(null);
    expect(r.trainingDays).toBe(4);
    expect(r.timeSlot).toBe("evening");
    expect(r.dob).toEqual({ d: "12", m: "", y: "" });
    expect(r.step).toBe(0);
    expect(r.sex).toBe(null);
  });
  it("drops a split that does not fit the days", () => {
    expect(restoreOnboardingAnswers({ trainingDays: 3, split: "upper-lower" }).split).toBeUndefined();
  });
});

describe("buildOnboardingResult", () => {
  it("builds the plan and targets from the answers", () => {
    const r = buildOnboardingResult(answers({ trainingDays: 4 }), today);
    expect(r.age).toBe(26);
    expect(r.intro).toBe("Built for building muscle, 4 days a week.");
    expect(r.plan.days.length).toBe(4);
    expect(r.plan.preferences.experience).toBe("intermediate");
    expect(r.week[0]).toEqual({ dayLabel: "Mon", title: r.plan.days[0].title, time: "18:30", minutes: r.plan.days[0].estMinutes });
    expect(r.targets.protein).toBe(168);
    expect(r.cores.map((c) => c.id)).toEqual(["energy", "performance", "hydration", "recovery"]);
    expect(r.cores[1].target).toBe("4 sessions a week");
    expect(r.cores[2].target).toBe(`${(r.targets.waterMl / 1000).toFixed(1)} L a day`);
  });
  it("is null without a valid 16+ birthday", () => {
    expect(buildOnboardingResult(answers({ dob: { d: "1", m: "1", y: "2015" } }), today)).toBe(null);
  });
  it("still builds targets without height and weight", () => {
    expect(buildOnboardingResult(answers({ heightCm: "", weightKg: "" }), today)?.targets.kcal).toBeGreaterThan(1200);
  });
});

describe("canContinue", () => {
  const empty = defaultOnboardingAnswers();
  it("waits for an answer on each question", () => {
    expect(canContinue("birthday", empty)).toBe(false);
    expect(canContinue("birthday", { ...empty, dob: { d: "1", m: "2", y: "200" } })).toBe(false);
    expect(canContinue("birthday", { ...empty, dob: { d: "1", m: "2", y: "2000" } })).toBe(true);
    expect(canContinue("goal", empty)).toBe(false);
    expect(canContinue("goal", { ...empty, goal: "lean" })).toBe(true);
    expect(canContinue("experience", { ...empty, experience: "beginner" })).toBe(false);
    expect(canContinue("experience", { ...empty, experience: "beginner", equipment: "gym" })).toBe(true);
    expect(canContinue("body", empty)).toBe(false);
    expect(canContinue("body", { ...empty, sex: "female" })).toBe(true);
  });
  it("starts training answered, from its defaults", () => {
    expect(canContinue("training", empty)).toBe(true);
    expect(canContinue("training", { ...empty, timeSlot: null })).toBe(false);
  });
  it("lets screens that are not questions continue", () => {
    expect(canContinue("plan", empty)).toBe(true);
  });
});

describe("small rules", () => {
  it("caps under 18 sessions at 60 minutes", () => {
    expect(onboardingPlanPreferences({ experience: null, equipment: null }, 17).minutes).toBe(60);
    expect(onboardingPlanPreferences({ experience: null, equipment: null }, 30).minutes).toBe(75);
  });
  it("counts five questions", () => {
    expect(QUESTIONS_INTRO).toBe("5 quick questions to build your plan");
    expect(questionNumber("birthday")).toBe(1);
    expect(questionNumber("body")).toBe(5);
    expect(questionNumber("plan")).toBe(null);
  });
  it("shows the marketing box from 16", () => {
    expect(showMarketingConsent(16)).toBe(true);
  });
});
