import { describe, expect, it } from "bun:test";
import {
  buildOnboardingResult,
  weekdayLetter,
  checkBirthday,
  checkBodyStats,
  defaultOnboardingAnswers,
  FREE_LINE,
  defaultSessionMinutes,
  fineTune,
  fineTuneSessionLengths,
  questionTotal,
  stepLabel,
  stepShown,
  answersFromProfile,
  nextSignedInStep,
  canContinue,
  onboardingPlanPreferences,
  questionNumber,
  restoreOnboardingAnswers,
  showMarketingConsent,
  nextStep,
  previousStep,
  ONBOARDING_STEPS,
  engineAnswers,
  profileGoalOf,
  checkEventDate,
  engineAnswersToSave,
  savedEngineAnswers,
  chosenSessionMinutes,
} from "../src/onboarding-flow.ts";
import { goalsForAge } from "../src/plan-engine.ts";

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
    const a = answers({ trainingDays: 4, split: "upper-lower", step: 5, inviteCode: "sam", healthConsent: true, bodyResponse: "hard-gain" });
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
    expect(r.preferences.experience).toBe("intermediate");
    expect(r.answers.experience).toBe("intermediate");
    expect(r.week[0]).toEqual({ dayLabel: "Mon", title: r.plan.days[0].title, time: "18:30", minutes: r.plan.days[0].estMinutes, target: null });
    // The engine's numbers: training-day targets, the same plan.
    expect(r.targets).toEqual(r.engine.targets.training);
    expect(r.plan).toBe(r.engine.programme);
    expect(r.targets.protein).toBe(168); // 2.0 g/kg at 84 kg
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
    expect(canContinue("experience", { ...empty, experience: "beginner", equipment: "gym" })).toBe(false);
    expect(canContinue("experience", { ...empty, experience: "beginner", equipment: "gym", injuryAnswer: "no" })).toBe(true);
    // Yes is enough to go on: where it hurts can wait for Fine-tune your plan.
    expect(canContinue("experience", { ...empty, experience: "beginner", equipment: "gym", injuryAnswer: "yes" })).toBe(true);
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
  it("counts seven question screens, eight with an event, and shows the step", () => {
    expect(questionNumber("birthday")).toBe(1);
    expect(questionNumber("event")).toBe(null);
    expect(questionNumber("body")).toBe(6);
    expect(questionNumber("lifts")).toBe(7);
    expect(questionNumber("lifts", { goal: "event" })).toBe(8);
    expect(questionNumber("event", { goal: "event" })).toBe(3);
    expect(questionNumber("plan")).toBe(null);
    expect(questionNumber("sessions")).toBe(null);
    expect(questionTotal()).toBe(7);
    expect(questionTotal({ goal: "event" })).toBe(8);
    expect(stepLabel("training", { goal: "build" })).toBe("Step 3 of 7");
    expect(stepLabel("training", { goal: "event" })).toBe("Step 4 of 8");
    expect(stepLabel("plan", { goal: "build" })).toBe(null);
  });
  it("no longer asks for session length", () => {
    expect(stepShown("sessions", { goal: "build" })).toBe(false);
    expect(ONBOARDING_STEPS[nextStep(ONBOARDING_STEPS.indexOf("experience"), { goal: "build" })]).toBe("cardio");
    expect(ONBOARDING_STEPS[previousStep(ONBOARDING_STEPS.indexOf("cardio"), { goal: "build" })]).toBe("experience");
  });
  it("says it is free to use, and never that it stays free", () => {
    expect(FREE_LINE).toBe("Free to use. No card needed.");
    expect(FREE_LINE).not.toMatch(/forever|always/i);
  });
  it("shows the marketing box from 16", () => {
    expect(showMarketingConsent(16)).toBe(true);
  });
});

describe("resuming after sign-in", () => {
  const steps = { recovering: false, hasProfile: true, hasPlan: true, hasUsername: true, pendingInvite: false };
  it("goes to the first unfinished step", () => {
    expect(nextSignedInStep({ ...steps, recovering: true, hasPlan: false })).toBe("reset-password");
    // A new Google or Apple account finishes its profile in onboarding before anything else.
    expect(nextSignedInStep({ ...steps, hasProfile: false, hasPlan: false, hasUsername: false })).toBe("profile");
    expect(nextSignedInStep({ ...steps, recovering: true, hasProfile: false })).toBe("reset-password");
    expect(nextSignedInStep({ ...steps, hasPlan: false, hasUsername: false })).toBe("plan");
    expect(nextSignedInStep({ ...steps, hasUsername: false, pendingInvite: true })).toBe("username");
    expect(nextSignedInStep({ ...steps, pendingInvite: true })).toBe("join");
    expect(nextSignedInStep(steps)).toBe("home");
  });
  const profile = { date_of_birth: "2000-03-14", goal: "build", experience: "intermediate", equipment: "gym", training_days: 3, sex: "male", activity: null, height_cm: 182, weight_kg: null };
  it("rebuilds answers from a saved profile", () => {
    const a = answersFromProfile(profile, "morning");
    expect(a.dob).toEqual({ d: "14", m: "03", y: "2000" });
    expect(a.trainingDays).toBe(3);
    expect(a.timeSlot).toBe("morning");
    expect(a.heightCm).toBe("182");
    expect(a.weightKg).toBe("");
    expect(buildOnboardingResult(a, today)?.plan.days.length).toBe(3);
  });
  it("falls back to defaults and refuses an unreadable birthday", () => {
    expect(answersFromProfile({ ...profile, training_days: null }, null)?.trainingDays).toBe(4);
    expect(answersFromProfile({ ...profile, date_of_birth: "14/03/2000" }, null)).toBe(null);
  });
});

describe("weekdayLetter", () => {
  it("gives the week as M T W T F S S", () => {
    expect(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(weekdayLetter).join(" ")).toBe("M T W T F S S");
  });
  it("takes full names and any case", () => {
    expect(weekdayLetter("Wednesday")).toBe("W");
    expect(weekdayLetter("sat")).toBe("S");
  });
  it("leaves anything else alone", () => {
    expect(weekdayLetter("Day 1")).toBe("Day 1");
    expect(weekdayLetter("")).toBe("");
  });
  it("covers every label the onboarding week shows", () => {
    const r = buildOnboardingResult(answers({ trainingDays: 6 }), today);
    expect(r?.week.length).toBeGreaterThan(0);
    for (const row of r.week) expect(weekdayLetter(row.dayLabel)).toMatch(/^[MTWFS]$/);
  });
});

describe("the plan engine questions", () => {
  const event = (over = {}) => ({ id: "marathon", date: { d: "18", m: "04", y: "2027" }, level: {}, ...over });
  it("asks about the event only after Train for an event", () => {
    const goal = ONBOARDING_STEPS.indexOf("goal");
    expect(ONBOARDING_STEPS[nextStep(goal, { goal: "build" })]).toBe("training");
    expect(ONBOARDING_STEPS[nextStep(goal, { goal: "event" })]).toBe("event");
    expect(ONBOARDING_STEPS[previousStep(ONBOARDING_STEPS.indexOf("training"), { goal: "build" })]).toBe("goal");
    expect(ONBOARDING_STEPS[previousStep(ONBOARDING_STEPS.indexOf("training"), { goal: "event" })]).toBe("event");
  });
  it("waits for an event and its date, and a running level", () => {
    const empty = defaultOnboardingAnswers();
    expect(canContinue("event", empty)).toBe(false);
    expect(canContinue("event", { ...empty, event: event({ date: { d: "18", m: "4", y: "" } }) })).toBe(false);
    expect(canContinue("event", { ...empty, event: event() })).toBe(true);
    expect(canContinue("cardio", empty)).toBe(false);
    expect(canContinue("cardio", { ...empty, runningLevel: "none" })).toBe(true);
  });
  it("checks the event date: 2 weeks to a year away", () => {
    expect(checkEventDate(event(), today)).toEqual({ ok: true, date: "2027-04-18" });
    expect(checkEventDate(event({ date: { d: "15", m: "12", y: "2026" } }), today).ok).toBe(false);
    expect(checkEventDate(event({ date: { d: "1", m: "1", y: "2028" } }), today).ok).toBe(false);
    expect(checkEventDate(null, today).ok).toBe(false);
  });
  it("passes every answer to the engine", () => {
    const a = answers({ goal: "event", event: event({ level: { raceTime: { km: 21.1, seconds: 6300 } } }), sessionMinutes: 45, sessionMinutesChosen: true, injuryAnswer: "yes", injuries: ["knee"], cardio: "cycle", runningLevel: "25-40", activity: "light", bestLifts: { squat: { weight: "100", reps: "5" } } });
    const e = engineAnswers(a, today);
    expect(e).toMatchObject({ goal: "event", event: { id: "marathon", date: "2027-04-18", level: { raceTime: { km: 21.1, seconds: 6300 } } }, sessionMinutes: 45, injuries: ["knee"], cardio: "cycle", runningLevel: "25-40", age: 26, weightKg: 84, activity: "light", bestLifts: { squat: { kg: 100, reps: 5 } } });
    expect(engineAnswers({ ...a, event: event({ date: { d: "1", m: "1", y: "2020" } }) }, today)).toBe(null);
  });
  it("builds an event week and scores it as Get fitter for sport", () => {
    const r = buildOnboardingResult(answers({ goal: "event", event: event(), runningLevel: "10-25" }), today);
    expect(r.goal).toBe("perform");
    expect(r.intro).toBe("Built for your marathon, 4 days a week.");
    expect(r.week.some((w) => w.target)).toBe(true);
  });
  it("never cuts under 18: Lose fat is not offered, and is More energy if it gets through", () => {
    expect(goalsForAge(17)).not.toContain("lose");
    expect(goalsForAge(18)).toContain("lose");
    const young = answers({ dob: { d: "1", m: "1", y: "2009" }, goal: "lose" });
    expect(engineAnswers(young, today).goal).toBe("maintain");
    expect(buildOnboardingResult(young, today).goal).toBe("maintain");
    expect(profileGoalOf({ goal: "lose", age: 30 })).toBe("lose");
  });
  it("round-trips the new answers, and drops junk", () => {
    const a = answers({ goal: "event", event: event({ level: { swim: "400-1500", size: "mid" } }), sessionMinutes: 90, sessionMinutesChosen: true, injuryAnswer: "yes", liftsSkipped: true, injuries: ["hip", "knee"], cardio: "swim", runningLevel: "none", bestLifts: { bench: { weight: "80", reps: "5", exerciseId: "db-bench" } } });
    expect(restoreOnboardingAnswers(JSON.parse(JSON.stringify(a)))).toEqual(a);
    const junk = restoreOnboardingAnswers({ goal: "event", event: { id: "moon-run" }, sessionMinutes: 50, injuries: ["neck", "knee"], cardio: "fly", runningLevel: "lots" });
    expect(junk).toMatchObject({ goal: "event", event: null, sessionMinutes: 60, injuries: ["knee"], cardio: "run", runningLevel: null });
  });
  it("keeps what the profile does not, with the plan, and rebuilds from it", () => {
    const a = answers({ goal: "lose", sessionMinutes: 45, sessionMinutesChosen: true, injuryAnswer: "yes", injuries: ["shoulder"], cardio: "walk", runningLevel: "none" });
    const saved = JSON.parse(JSON.stringify(engineAnswersToSave(a)));
    const profile = { date_of_birth: "2000-03-14", goal: "lose", experience: "intermediate", equipment: "gym", training_days: 4, sex: "male", activity: null, height_cm: 182, weight_kg: 84 };
    const back = answersFromProfile(profile, "evening", saved);
    expect(back).toMatchObject({ goal: "lose", sessionMinutes: 45, sessionMinutesChosen: true, injuryAnswer: "yes", injuries: ["shoulder"], cardio: "walk", runningLevel: "none" });
    expect(savedEngineAnswers(null)).toEqual({});
    expect(savedEngineAnswers({ cardio: "row" })).toEqual({ cardio: "row" });
  });
});

describe("the new questions’ choices", () => {
  it("hides Lose fat under 18, and until the birthday is real", async () => {
    const { goalOptionsFor, GOAL_OPTIONS } = await import("../src/onboarding-flow.ts");
    expect(GOAL_OPTIONS.map((g) => g.id)).toEqual(["build", "perform", "maintain", "lean", "lose", "event"]);
    expect(goalOptionsFor({ d: "14", m: "03", y: "2000" }, today).map((g) => g.id)).toContain("lose");
    expect(goalOptionsFor({ d: "14", m: "03", y: "2009" }, today).map((g) => g.id)).not.toContain("lose");
    expect(goalOptionsFor({ d: "", m: "", y: "" }, today).map((g) => g.id)).not.toContain("lose");
  });
  it("finds events by name and by the words people use", async () => {
    const { searchEvents } = await import("../src/onboarding-flow.ts");
    expect(searchEvents("")).toHaveLength(19);
    expect(searchEvents("marathon")).toEqual(["half-marathon", "marathon", "ultra"]);
    expect(searchEvents("triathlon distance")).toEqual(["tri-70-3", "tri-full"]);
    expect(searchEvents("boxing")).toEqual(["combat"]);
    expect(searchEvents("park")).toEqual(["5k"]);
    expect(searchEvents("rugby")).toEqual(["team-season"]);
    expect(searchEvents("zzz")).toEqual([]);
  });
  it("asks each event only its own level questions", async () => {
    const { eventLevelQuestions } = await import("../src/onboarding-flow.ts");
    expect(eventLevelQuestions("marathon")).toEqual(["race-time"]);
    expect(eventLevelQuestions("tri-olympic")).toEqual(["race-time", "swim", "ride"]);
    expect(eventLevelQuestions("sportive")).toEqual(["ride", "size"]);
    expect(eventLevelQuestions("hiking-trek")).toEqual(["hike"]);
    expect(eventLevelQuestions("powerlifting")).toEqual([]);
  });
  it("reads race times as people type them", async () => {
    const { parseRaceTime, formatRaceTime } = await import("../src/onboarding-flow.ts");
    expect(parseRaceTime("25:30")).toBe(1530);
    expect(parseRaceTime("1:52:10")).toBe(6730);
    expect(parseRaceTime("25")).toBe(null);
    expect(parseRaceTime("25:75")).toBe(null);
    expect(parseRaceTime("0:00")).toBe(null);
    expect(formatRaceTime(1530)).toBe("25:30");
    expect(formatRaceTime(6730)).toBe("1:52:10");
  });
});

describe("session length under 18", () => {
  it("offers up to 60 minutes, and caps an answer from before the birthday", async () => {
    const { sessionLengthsFor } = await import("../src/onboarding-flow.ts");
    expect(sessionLengthsFor({ d: "14", m: "03", y: "2000" }, today).map((o) => o.id)).toEqual([30, 45, 60, 75, 90]);
    expect(sessionLengthsFor({ d: "14", m: "03", y: "2009" }, today).map((o) => o.id)).toEqual([30, 45, 60]);
    const young = answers({ dob: { d: "14", m: "03", y: "2009" }, sessionMinutes: 90, sessionMinutesChosen: true });
    expect(engineAnswers(young, today).sessionMinutes).toBe(60);
    expect(buildOnboardingResult(young, today).week.every((w) => w.minutes <= 60)).toBe(true);
  });
});

describe("session length from the goal", () => {
  it("is 45 to 60 minutes by goal, and never over 60 under 18", () => {
    expect(defaultSessionMinutes("build", 30)).toBe(60);
    expect(defaultSessionMinutes("perform", 30)).toBe(60);
    expect(defaultSessionMinutes("event", 30)).toBe(60);
    expect(defaultSessionMinutes("lose", 30)).toBe(45);
    expect(defaultSessionMinutes("maintain", 30)).toBe(45);
    expect(defaultSessionMinutes("lean", 30)).toBe(45);
    for (const g of ["build", "perform", "maintain", "lean", "lose", "event", null]) {
      for (const age of [16, 17, 18, 40]) {
        const m = defaultSessionMinutes(g, age);
        expect(m).toBeGreaterThanOrEqual(45);
        expect(m).toBeLessThanOrEqual(60);
      }
    }
  });
  it("builds the plan with the goal's length until one is chosen", () => {
    const plain = answers({ goal: "lean" });
    expect(engineAnswers(plain, today).sessionMinutes).toBe(45);
    expect(engineAnswers({ ...plain, sessionMinutes: 90, sessionMinutesChosen: true }, today).sessionMinutes).toBe(90);
    expect(onboardingPlanPreferences({ ...plain }, 26).minutes).toBe(45);
  });
});

describe("injuries: one question", () => {
  it("drops any ticked places after No, and keeps them after Yes", () => {
    expect(engineAnswers(answers({ injuryAnswer: "no", injuries: ["knee"] }), today).injuries).toEqual([]);
    expect(engineAnswers(answers({ injuryAnswer: "yes", injuries: ["knee"] }), today).injuries).toEqual(["knee"]);
  });
});

describe("Fine-tune your plan", () => {
  const saved = (over = {}) => JSON.parse(JSON.stringify(engineAnswersToSave(answers(over))));
  it("lists session length, best lifts and injuries, open while any is left to do", () => {
    const t = fineTune(savedEngineAnswers(saved({ goal: "build", injuryAnswer: "yes", liftsSkipped: true })), 26);
    expect(t.open).toBe(true);
    expect(t.items).toEqual([
      { id: "session-length", label: "Session length", value: "60 min, set from your goal", open: true },
      { id: "best-lifts", label: "Best lifts", value: "Working it out from your first sessions", open: true },
      { id: "injuries", label: "Injuries or pain", value: "Tell us where", open: true },
    ]);
  });
  it("closes each item once answered", () => {
    const t = fineTune(savedEngineAnswers(saved({ sessionMinutes: 75, sessionMinutesChosen: true, injuryAnswer: "yes", injuries: ["knee", "hip"], bestLifts: { squat: { weight: "100", reps: "5" } } })), 26);
    expect(t.open).toBe(false);
    expect(t.items.map((i) => i.value)).toEqual(["75 min", "1 added", "Hip, Knee"]);
    expect(fineTune(savedEngineAnswers(saved({ injuryAnswer: "no", sessionMinutesChosen: true })), 26).open).toBe(false);
  });
  it("caps the length under 18, even a choice made before", () => {
    expect(fineTune(savedEngineAnswers(saved({ sessionMinutes: 90, sessionMinutesChosen: true, injuryAnswer: "no" })), 17).items[0].value).toBe("60 min");
    expect(fineTuneSessionLengths(26)).toEqual([30, 45, 60, 75, 90]);
    expect(fineTuneSessionLengths(17)).toEqual([30, 45, 60]);
  });
  it("has nothing to do for a plan saved before it existed", () => {
    const old = { goal: "build", sessionMinutes: 45, injuries: [], cardio: "run", runningLevel: "none", bestLifts: {} };
    const back = savedEngineAnswers(old);
    expect(back).toMatchObject({ sessionMinutesChosen: true, injuryAnswer: "no" });
    expect(fineTune(back, 30).open).toBe(false);
    expect(fineTune(null, 30).open).toBe(false);
  });
});

describe("the length note when the length was set from the goal", () => {
  it("chosenSessionMinutes is null unless the member picked a length", () => {
    expect(chosenSessionMinutes({ sessionMinutes: 60, sessionMinutesChosen: false })).toBeNull();
    expect(chosenSessionMinutes({ sessionMinutes: 60, sessionMinutesChosen: true })).toBe(60);
    expect(chosenSessionMinutes({ sessionMinutes: 75 })).toBe(75);
    expect(chosenSessionMinutes(null)).toBeNull();
  });

  it("engineAnswers carries whether the length was picked", () => {
    expect(engineAnswers(answers(), today).sessionMinutesChosen).toBe(false);
    expect(engineAnswers(answers({ sessionMinutesChosen: true }), today).sessionMinutesChosen).toBe(true);
  });
});
