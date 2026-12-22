// A fixed, seeded sample of onboarding answers over every question as it was asked before “Onboarding in plain
// words”, and a fingerprint of the plan each one builds. onboarding-same-plan.test.mjs checks the fingerprints against
// onboarding-plans.json, written from main before the change, so the same answers keep giving the same plan.
// To write the file again (only after a deliberate plan change): WRITE_ONBOARDING_PLANS=1 bun test tests/onboarding-same-plan.test.mjs
import { buildOnboardingResult, defaultOnboardingAnswers, skipStep, SKIPPABLE_STEPS } from "../src/onboarding-flow.ts";
import { availableSplits } from "../src/training-plan.ts";
import { CARDIO_CHOICES, INJURIES, RUNNING_LEVELS, SESSION_LENGTHS } from "../src/plan-engine.ts";
import { TRAINING_TIME_SLOTS } from "../src/onboarding.ts";
import { BODY_RESPONSES } from "../src/body-response.ts";

export const GRID_TODAY = new Date(2026, 11, 9);
export const GRID_START = "2026-12-14";
export const GRID_SIZE = 1260;

/** A small seeded generator (an LCG), so the sample is the same on every machine. */
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const GOALS = [null, "build", "perform", "maintain", "lean", "lose", "event"];
const EVENTS = ["5k", "half-marathon", "powerlifting", "hybrid-race", "sportive", "combat"];

/**
 * The sampled answers, in order. With a birth year, every set has that year instead (2010 makes them all 16 on
 * GRID_TODAY), and the rest of the sample is unchanged.
 */
export function gridAnswers(year = null) {
  const r = seeded(20261222);
  const one = (list) => list[Math.floor(r() * list.length)];
  const out = [];
  for (let i = 0; i < GRID_SIZE; i++) {
    const goal = GOALS[i % GOALS.length];
    const cardio = CARDIO_CHOICES[Math.floor(i / GOALS.length) % CARDIO_CHOICES.length];
    const trainingDays = one([2, 3, 4, 5, 6]);
    const injuryAnswer = one([null, "no", "yes"]);
    const chosen = r() < 0.25;
    let a = {
      ...defaultOnboardingAnswers(),
      dob: { d: "14", m: "03", y: ((sampled) => year ?? sampled)(one(["2000", "1985", "2009"])) },
      goal,
      event: goal === "event" ? { id: one(EVENTS), date: { d: "10", m: "04", y: "2027" }, level: {} } : null,
      cardio,
      runningLevel: one([null, ...RUNNING_LEVELS]),
      trainingDays,
      split: one(availableSplits(trainingDays).map((s) => s.id)),
      timeSlot: one(TRAINING_TIME_SLOTS.map((s) => s.id)),
      experience: one([null, "beginner", "intermediate", "advanced"]),
      equipment: one([null, "gym", "dumbbells", "bodyweight"]),
      injuryAnswer,
      injuries: injuryAnswer === "yes" ? INJURIES.filter(() => r() < 0.3) : [],
      sex: one([null, "female", "male"]),
      activity: one([null, "sedentary", "light", "moderate", "active"]),
      heightCm: one(["", "158", "176", "191"]),
      weightKg: one(["", "54", "78", "104"]),
      bodyResponse: one([null, ...BODY_RESPONSES.map((b) => b.id)]),
      bestLifts: r() < 0.2 ? { squat: { weight: "100", reps: "5" }, bench: { weight: "70", reps: "8" } } : {},
      sessionMinutes: chosen ? one(SESSION_LENGTHS) : 60,
      sessionMinutesChosen: chosen,
      healthConsent: true,
    };
    // Skipped questions, as Skip leaves them.
    for (const step of SKIPPABLE_STEPS) if (r() < 0.08) a = { ...a, ...skipStep(step, a) };
    out.push(a);
  }
  return out;
}

/** The plan a set of answers builds, without the member-facing words around it: one short fingerprint. */
export function planFingerprint(a) {
  const r = buildOnboardingResult(a, GRID_TODAY, { startDate: GRID_START });
  if (!r) return "none";
  const { goal, age, starter, plan, preferences, answers, engine, targets, week } = r;
  return Bun.hash(JSON.stringify({ goal, age, starter, plan, preferences, answers, engine, targets, week })).toString(16);
}

/** Fingerprints grouped by goal and cardio, one hash per group, so a failure says where to look. */
export function gridFingerprints(year = null) {
  const groups = {};
  for (const a of gridAnswers(year)) {
    const key = `${a.goal ?? "skipped"}/${a.cardio}`;
    (groups[key] ??= []).push(planFingerprint(a));
  }
  return Object.fromEntries(Object.entries(groups).sort(([x], [y]) => x.localeCompare(y)).map(([k, list]) => [k, { count: list.length, hash: Bun.hash(list.join(",")).toString(16) }]));
}
