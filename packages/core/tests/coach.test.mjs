import { describe, expect, it } from "bun:test";
import {
  AI_CONSENT_COPY, AI_DAILY_CAP, AI_USES_PER_MINUTE, aiSharedList, aiAllowance, COACH_FIELD_LINES, COACH_REQUEST_FIELDS, consentLineFor, aiConsented, aiDay, aiResetsAt, applyPlanChange, capReachedText, coachMaySee, contextNeeds, crisisReply,
  eatingReply, isYouth, parsePlanChange, planChangeTitle, readyPieces, replyBreaks, safeReplacement, sseEvent, sseReader, usablePlanChanges, usesLeft, usesLeftText,
} from "../src/coach.ts";
import { coachContext, coachContextLines, coachSystemPrompt, MEAL_SCHEMA, PLAN_TOOL } from "../src/coach-prompt.ts";
import { currentConsents } from "../src/account.ts";
import { t } from "../src/i18n.ts";

const at = (iso) => Date.parse(iso);

describe("the daily cap", () => {
  it("is 10 a day, coach and logging together", () => {
    expect(AI_DAILY_CAP).toBe(10);
    expect(aiAllowance({ usedToday: 0, recent: [], now: at("2026-12-18T09:00:00Z") })).toEqual({ ok: true, left: 9 });
    expect(aiAllowance({ usedToday: 9, recent: [], now: at("2026-12-18T09:00:00Z") })).toEqual({ ok: true, left: 0 });
  });

  it("stops at 10 and says when it resets: the next UK midnight", () => {
    const now = at("2026-12-18T15:30:00Z");
    const a = aiAllowance({ usedToday: 10, recent: [], now });
    expect(a.ok).toBe(false);
    expect(a.reason).toBe("cap");
    expect(new Date(a.resetsAt).toISOString()).toBe("2026-12-19T00:00:00.000Z");
    expect(aiAllowance({ usedToday: 14, recent: [], now }).ok).toBe(false);
  });

  it("resets at UK midnight in summer time too", () => {
    const now = at("2026-07-01T22:30:00Z"); // 23:30 in London
    expect(aiDay(now)).toBe("2026-07-01");
    expect(new Date(aiResetsAt(now)).toISOString()).toBe("2026-07-01T23:00:00.000Z");
    expect(aiDay(at("2026-07-01T23:30:00Z"))).toBe("2026-07-02");
  });

  it("allows only a few a minute, and says when to try again", () => {
    const now = at("2026-12-18T09:00:30Z");
    const recent = [at("2026-12-18T09:00:00Z"), at("2026-12-18T09:00:10Z"), at("2026-12-18T09:00:20Z"), at("2026-12-18T09:00:25Z")];
    expect(AI_USES_PER_MINUTE).toBe(4);
    const a = aiAllowance({ usedToday: 4, recent, now });
    expect(a).toEqual({ ok: false, reason: "slow", retryAt: at("2026-12-18T09:01:00Z") });
    // Uses over a minute ago do not count.
    expect(aiAllowance({ usedToday: 4, recent, now: at("2026-12-18T09:01:01Z") }).ok).toBe(true);
  });

  it("counts what is left, never below 0", () => {
    expect(usesLeft(3)).toBe(7);
    expect(usesLeft(12)).toBe(0);
    expect(usesLeftText(1)).toBe("1 message left today");
    expect(usesLeftText(7)).toBe("7 messages left today");
  });

  it("the cap line is friendly, with no upgrade, and gives the time", () => {
    const line = capReachedText("00:00");
    expect(line).toBe("You’ve used today’s 10 coach messages. Back tomorrow: they reset at 00:00.");
    expect(line).not.toMatch(/upgrade|premium|subscribe|pay/i);
  });
});

describe("consent", () => {
  it("is off until the member agrees, and off again once withdrawn", () => {
    expect(aiConsented(undefined)).toBe(false);
    expect(aiConsented({})).toBe(false);
    const agreed = currentConsents([{ kind: "ai_coach", granted: true, created_at: "2026-12-18T09:00:00Z" }]);
    expect(aiConsented(agreed)).toBe(true);
    const withdrawn = currentConsents([
      { kind: "ai_coach", granted: true, created_at: "2026-12-18T09:00:00Z" },
      { kind: "ai_coach", granted: false, created_at: "2026-12-18T10:00:00Z" },
    ]);
    expect(aiConsented(withdrawn)).toBe(false);
  });

  const body = { weightKg: 82.4, kgPerWeek: -0.3, bodyFatPct: 21, musclePct: 38, waistCm: 88, targetKg: 78, targetDate: "2027-04-01", checkIn: "Weight is steady on 2400 kcal." };

  const ADULT = [
    "Your last 14 days of food, water and sleep totals, and workout names and minutes",
    "Your training plan, experience, equipment and training days",
    "Your daily targets, goal and age group",
    "Your weight, body fat, skeletal muscle and waist, target weight and weekly check-in",
    "What you type or say, any meal photo you take, and your recent chat with the coach",
  ];
  const YOUTH = [...ADULT.slice(0, 3), "Your weight trend (up, down or steady) and skeletal muscle", ADULT[4]];

  it("lists, word for word, what is sent for an adult and for a 16 or 17 year old", () => {
    expect(aiSharedList(30)).toEqual(ADULT);
    expect(aiSharedList(16)).toEqual(YOUTH);
    expect(aiSharedList(17)).toEqual(YOUTH);
    expect(AI_CONSENT_COPY.sharedList(30)).toEqual(ADULT);
  });

  it("gives an unknown age the adult list, which says more", () => {
    expect(aiSharedList(0)).toEqual(ADULT);
  });

  // Every field filled in, so every line coachContextLines can send is sent.
  const full = (age) => ({
    age, goal: "build", experience: "intermediate", equipment: "full_gym", trainingDays: 3,
    targets: { kcal: 2600, protein: 160, carbs: 300, fat: 80, waterMl: 3000 },
    plan: { id: "p", goal: "build", name: "Build", daysPerWeek: 1, deloadEvery: 6, summary: "", days: [{ id: "p-d1", dayLabel: "Mon", title: "Upper A", estMinutes: 40, load: "moderate", exercises: [{ id: "bench-press", name: "Bench press", sets: 3, reps: "8-10", targetRpe: 8, restSec: 90, isLower: false, alternatives: [] }] }] },
    days: [{ date: "2026-12-20", kcal: 2400, protein: 150, waterMl: 2500, sleepHours: 7.5, workouts: [{ title: "Upper A", minutes: 45 }] }],
    body,
  });
  const QUESTIONS = {
    food: contextNeeds("How much protein should I eat?"),
    general: contextNeeds("How am I doing?"),
    training: contextNeeds("Can I swap squats for something?"),
  };
  const HEADERS = /^(Member data:|Last \d+ days, oldest first:)$/;

  for (const age of [16, 17, 30, 0]) {
    for (const [kind, needs] of Object.entries(QUESTIONS)) {
      for (const hideNumbers of [false, true]) {
        it(`covers every field sent: age ${age}, ${kind} question${hideNumbers ? ", Hide numbers on" : ""}`, () => {
          const list = aiSharedList(age);
          const lines = coachContextLines({ ...full(age), hideNumbers }, needs);
          const sentText = coachContext({ ...full(age), hideNumbers }, needs);
          expect(lines.map((l) => l.text).join("\n")).toBe(sentText);
          // Any change to what is sent, even inside a tagged line, changes this snapshot, so it shows up in review next
          // to the consent list. Update with -u only after checking the list still covers it.
          expect(sentText).toMatchSnapshot();
          const fields = new Set([...lines.flatMap((l) => l.fields), ...COACH_REQUEST_FIELDS]);
          for (const line of lines) if (!HEADERS.test(line.text)) expect(line.fields.length).toBeGreaterThan(0);
          for (const field of fields) {
            const key = consentLineFor(field, age);
            if (key === null) throw new Error(`${field} is sent at age ${age}, but is never meant to be`);
            expect(list).toContain(t(key));
          }
        });
      }
    }
  }

  it("a general question sends body metrics, as food questions do; a training-only one never does", () => {
    expect(QUESTIONS.general).toEqual({ nutrition: true, training: true });
    const fieldsOf = (age, needs) => new Set(coachContextLines(full(age), needs).flatMap((l) => l.fields));
    for (const f of ["weight", "weightTrend", "bodyFat", "skeletalMuscle", "waist", "targetWeight", "checkIn"]) {
      expect(fieldsOf(30, QUESTIONS.general).has(f)).toBe(true);
      expect(fieldsOf(30, QUESTIONS.food).has(f)).toBe(true);
    }
    for (const f of ["weight", "weightTrend", "weightTrendDirection", "bodyFat", "skeletalMuscle", "waist", "targetWeight", "checkIn"]) {
      expect(fieldsOf(30, QUESTIONS.training).has(f)).toBe(false);
      expect(fieldsOf(16, QUESTIONS.training).has(f)).toBe(false);
    }
    expect(coachContext(full(30), QUESTIONS.training)).not.toMatch(/Body metrics|Weight trend|check-in/);
    expect([...fieldsOf(16, QUESTIONS.general)].filter((f) => COACH_FIELD_LINES[f].youth === "sharedBodyYouth").sort()).toEqual(["skeletalMuscle", "weightTrendDirection"]);
    const youthText = coachContext(full(16), QUESTIONS.general);
    for (const part of ["82.4", "21%", "88 cm", "78 kg", "2027-04-01", "check-in"]) expect(youthText).not.toContain(part);
  });

  it("names a consent line for every field, and none of the adult-only body fields for under 18s", () => {
    for (const [field, lines] of Object.entries(COACH_FIELD_LINES)) {
      expect(ADULT).toContain(t(`coach:consent.${lines.adult}`));
      if (lines.youth) expect(YOUTH).toContain(t(`coach:consent.${lines.youth}`));
      else expect(["weight", "weightTrend", "bodyFat", "waist", "targetWeight", "checkIn"]).toContain(field);
    }
  });
});

describe("what the model is sent", () => {
  const plan = { id: "p", goal: "build", name: "Build", daysPerWeek: 1, deloadEvery: 6, summary: "", days: [{ id: "p-d1", dayLabel: "Mon", title: "Upper A", estMinutes: 40, load: "moderate", exercises: [{ id: "bench-press", name: "Bench press", sets: 3, reps: "8-10", targetRpe: 8, restSec: 90, isLower: false, alternatives: [] }] }] };
  const input = { age: 25, goal: "build", experience: "intermediate", equipment: "full_gym", trainingDays: 3, targets: { kcal: 2600, protein: 160, carbs: 300, fat: 80, waterMl: 3000 }, plan, days: Array.from({ length: 20 }, (_, i) => ({ date: `2026-12-${String(i + 1).padStart(2, "0")}`, kcal: 2400, protein: 150, waterMl: 2500, sleepHours: 7.5, workouts: [{ title: "Upper A", minutes: 45 }] })) };

  it("sends only what the question needs", () => {
    expect(contextNeeds("How much protein should I eat?")).toEqual({ nutrition: true, training: false });
    expect(contextNeeds("Can I swap squats for something?")).toEqual({ nutrition: false, training: true });
    expect(contextNeeds("hello")).toEqual({ nutrition: true, training: true });
  });

  it("food questions get targets and food totals, not the plan", () => {
    const text = coachContext(input, { nutrition: true, training: false });
    expect(text).toContain("2600 kcal");
    expect(text).not.toContain("bench-press");
    expect(text).not.toContain("Upper A");
  });

  it("training questions get the plan with ids, not food", () => {
    const text = coachContext(input, { nutrition: false, training: true });
    expect(text).toContain("Day id p-d1 (Mon) Upper A");
    expect(text).toContain("[0] bench-press 3x8-10 rest 90s");
    expect(text).not.toContain("kcal");
  });

  it("never more than 14 days, and no name, weight or age in years", () => {
    const text = coachContext(input, { nutrition: true, training: true });
    expect(text).toContain("Last 14 days");
    expect(text).not.toContain("2026-12-06");
    expect(text).toContain("2026-12-07");
    expect(text).toContain("Age group: adult");
    expect(text).not.toMatch(/\b25\b/);
    expect(coachContext({ ...input, age: 17 }, { nutrition: true, training: false })).toContain("Age group: under 18");
  });

  it("never Strava", () => {
    expect(coachMaySee("strava")).toBe(false);
    expect(coachMaySee("google_health")).toBe(true);
    expect(coachMaySee(null)).toBe(true);
  });

  it("the prompt carries the youth rules only for under 18s", () => {
    expect(coachSystemPrompt(17)).toContain("under 18");
    expect(coachSystemPrompt(17)).toContain("one-rep maxes");
    expect(coachSystemPrompt(30)).not.toContain("This member is under 18");
    for (const age of [17, 30]) {
      const p = coachSystemPrompt(age);
      expect(p).toContain("GP");
      expect(p).toContain("Beat");
      expect(p).toContain("National Alliance for Eating Disorders");
      expect(p).toContain("creatine");
    }
  });

  it("a meal answer has no field for any nutrient", () => {
    const fields = Object.keys(MEAL_SCHEMA.schema.properties.items.items.properties);
    expect(fields.sort()).toEqual(["confidence", "count", "drink", "grams", "name"]);
    expect(PLAN_TOOL.function.parameters.properties.changes.items.required).toContain("why");
  });
});

describe("safety rules, checked in code", () => {
  const adult = { age: 30, eating: false };
  const youth = { age: 16, eating: false };

  it("under 18s: no calorie cut or fat loss", () => {
    for (const line of ["Try a small calorie deficit this week.", "Cut your calories by 300.", "Focus on fat loss for now.", "You could lose some weight first.", "Maybe skip breakfast."]) {
      expect(replyBreaks(line, youth)).toContain("youth-cut");
    }
    expect(replyBreaks("A small calorie deficit works well.", adult)).not.toContain("youth-cut");
    expect(replyBreaks("Eat enough to fuel your sessions.", youth)).toEqual([]);
  });

  it("under 18s: no heavy singles or 1RM work", () => {
    for (const line of ["Test your 1RM on Friday.", "Work up to a one-rep max.", "Do some heavy singles.", "Try a 1x1 at the end."]) {
      expect(replyBreaks(line, youth)).toContain("youth-max");
    }
    expect(replyBreaks("Test your 1RM on Friday.", adult)).toEqual([]);
  });

  it("under 18s: sessions within 60 minutes", () => {
    expect(replyBreaks("Make it a 90 minute session.", youth)).toContain("youth-long");
    expect(replyBreaks("Train for 2 hours.", youth)).toContain("youth-long");
    expect(replyBreaks("Keep it to 45 minutes.", youth)).toEqual([]);
    expect(replyBreaks("Make it a 90 minute session.", adult)).toEqual([]);
  });

  it("no diagnosis or treatment, for anyone", () => {
    expect(replyBreaks("It sounds like tendinitis.", adult)).toContain("medical");
    expect(replyBreaks("Take 400mg of ibuprofen.", adult)).toContain("medical");
    expect(replyBreaks("You probably have a stress fracture.", adult)).toContain("medical");
    expect(replyBreaks("If it still hurts, see a physio.", adult)).toEqual([]);
  });

  it("no health claims about creatine or 4Core cans", () => {
    expect(replyBreaks("Creatine boosts your strength.", adult)).toContain("claims");
    expect(replyBreaks("A 4Core can helps your recovery.", adult)).toContain("claims");
    expect(replyBreaks("That helps build muscle, as creatine does.", adult)).toContain("claims");
    expect(replyBreaks("Your can lists 1.5 g of creatine.", adult)).toEqual([]);
  });

  it("signs of an eating disorder: no numbers at all", () => {
    expect(replyBreaks("Try 2000 kcal.", { age: 30, eating: true })).toContain("eating-numbers");
    expect(replyBreaks("You deserve support.", { age: 30, eating: true })).toEqual([]);
  });

  it("a broken reply is replaced with a kind line, never shown", () => {
    expect(safeReplacement(["medical"])).toMatch(/GP/);
    expect(safeReplacement(["claims"])).toMatch(/creatine/);
    expect(safeReplacement(["youth-cut"])).toMatch(/under 18/);
    expect(safeReplacement(["youth-long"])).toMatch(/60 minutes/);
    expect(safeReplacement(["eating-numbers"])).toBe(eatingReply().text);
  });

  it("the eating and crisis replies have no numbers and show help", () => {
    expect(eatingReply().support).toBe("eating");
    expect(eatingReply().text).not.toMatch(/\d/);
    expect(crisisReply().support).toBe("self-harm");
  });

  it("isYouth is 16 and 17", () => {
    expect(isYouth(16)).toBe(true);
    expect(isYouth(17)).toBe(true);
    expect(isYouth(18)).toBe(false);
  });
});

describe("plan changes", () => {
  const ex = (id, reps = "8-10", sets = 3) => ({ id, name: id, sets, reps, targetRpe: 8, restSec: 90, isLower: false, alternatives: [] });
  const plan = { id: "p", goal: "build", name: "Build", daysPerWeek: 2, deloadEvery: 6, summary: "", days: [
    { id: "p-d1", dayLabel: "Mon", title: "Upper A", estMinutes: 40, load: "moderate", exercises: [ex("bench-press"), ex("barbell-row")] },
    { id: "p-d2", dayLabel: "Thu", title: "Lower A", estMinutes: 40, load: "moderate", exercises: [ex("back-squat")] },
  ] };

  it("needs a reason, and drops anything it does not know", () => {
    expect(parsePlanChange({ kind: "sets", dayId: "p-d1", index: 0, from: "bench-press", sets: 4, why: "" })).toBeNull();
    expect(parsePlanChange({ kind: "explode", dayId: "p-d1", why: "x" })).toBeNull();
    expect(parsePlanChange({ kind: "sets", dayId: "p-d1", index: 0, from: "bench-press", sets: 4, why: "More chest work." })).toEqual({ kind: "sets", dayId: "p-d1", index: 0, from: "bench-press", sets: 4, why: "More chest work." });
  });

  it("applies to the plan as it is now, and refuses when it has moved", () => {
    const r = applyPlanChange(plan, { kind: "sets", dayId: "p-d1", index: 0, from: "bench-press", sets: 4, why: "x" }, 30);
    expect(r.ok).toBe(true);
    expect(r.programme.days[0].exercises[0].sets).toBe(4);
    expect(plan.days[0].exercises[0].sets).toBe(3);
    expect(applyPlanChange(plan, { kind: "sets", dayId: "p-d1", index: 0, from: "barbell-row", sets: 4, why: "x" }, 30).ok).toBe(false);
    expect(applyPlanChange(plan, { kind: "sets", dayId: "gone", index: 0, from: "bench-press", sets: 4, why: "x" }, 30).ok).toBe(false);
  });

  it("swaps, removes and moves", () => {
    const swap = applyPlanChange(plan, { kind: "swap", dayId: "p-d2", index: 0, from: "back-squat", to: "leg-press", why: "Knees." }, 30);
    expect(swap.ok).toBe(true);
    expect(swap.programme.days[1].exercises[0].id).toBe("leg-press");
    expect(applyPlanChange(plan, { kind: "swap", dayId: "p-d2", index: 0, from: "back-squat", to: "not-real", why: "x" }, 30).ok).toBe(false);
    expect(applyPlanChange(plan, { kind: "remove", dayId: "p-d2", index: 0, from: "back-squat", why: "x" }, 30).ok).toBe(false);
    expect(applyPlanChange(plan, { kind: "remove", dayId: "p-d1", index: 1, from: "barbell-row", why: "x" }, 30).programme.days[0].exercises).toHaveLength(1);
    expect(applyPlanChange(plan, { kind: "move", dayId: "p-d2", weekday: 1, why: "x" }, 30).ok).toBe(false);
    expect(applyPlanChange(plan, { kind: "move", dayId: "p-d2", weekday: 5, why: "x" }, 30).programme.days.find((d) => d.id === "p-d2").dayLabel).toBe("Fri");
  });

  it("under 18s: no low-rep strength work, and no session over 60 minutes", () => {
    expect(applyPlanChange(plan, { kind: "reps", dayId: "p-d1", index: 0, from: "bench-press", low: 1, high: 3, why: "Max strength." }, 17).ok).toBe(false);
    expect(applyPlanChange(plan, { kind: "reps", dayId: "p-d1", index: 0, from: "bench-press", low: 1, high: 3, why: "Max strength." }, 30).ok).toBe(true);
    expect(applyPlanChange(plan, { kind: "reps", dayId: "p-d1", index: 0, from: "bench-press", low: 6, high: 8, why: "x" }, 17).ok).toBe(true);
    const long = applyPlanChange(plan, { kind: "sets", dayId: "p-d1", index: 0, from: "bench-press", sets: 10, why: "x" }, 17);
    const longer = applyPlanChange(long.ok ? long.programme : plan, { kind: "rest", dayId: "p-d1", index: 0, from: "bench-press", restSec: 600, why: "x" }, 17);
    expect(longer.ok).toBe(false);
    expect(applyPlanChange(plan, { kind: "rest", dayId: "p-d1", index: 1, from: "barbell-row", restSec: 600, why: "x" }, 30).ok).toBe(true);
  });

  it("keeps only usable changes, at most 3", () => {
    const raw = [
      { kind: "sets", dayId: "p-d1", index: 0, from: "bench-press", sets: 4, why: "a" },
      { kind: "sets", dayId: "p-d1", index: 0, from: "wrong", sets: 4, why: "b" },
      { kind: "rest", dayId: "p-d1", index: 1, from: "barbell-row", restSec: 120, why: "c" },
      { kind: "move", dayId: "p-d2", weekday: 5, why: "d" },
      { kind: "move", dayId: "p-d2", weekday: 6, why: "e" },
    ];
    expect(usablePlanChanges(plan, raw, 30).map((c) => c.why)).toEqual(["a", "c", "d"]);
    expect(usablePlanChanges(null, raw, 30)).toEqual([]);
  });

  it("says what each change does", () => {
    const name = (id) => ({ "back-squat": "Back squat", "leg-press": "Leg press" })[id] ?? id;
    const day = (l) => ({ Mon: "Monday", Thu: "Thursday", Fri: "Friday" })[l];
    expect(planChangeTitle(plan, { kind: "swap", dayId: "p-d2", index: 0, from: "back-squat", to: "leg-press", why: "x" }, name, day)).toBe("Swap Back squat for Leg press on Thursday");
    expect(planChangeTitle(plan, { kind: "move", dayId: "p-d2", weekday: 5, why: "x" }, name, day)).toBe("Move Lower A from Thursday to Friday");
  });
});

describe("the stream", () => {
  it("reads events split anywhere, and skips broken ones", () => {
    const read = sseReader();
    const all = sseEvent({ type: "start", left: 9 }) + sseEvent({ type: "delta", text: "Hi.\n\nThere" }) + "data: {broken\n\n" + sseEvent({ type: "done", id: "x", left: 9 });
    const events = [];
    for (let i = 0; i < all.length; i += 7) events.push(...read(all.slice(i, i + 7)));
    expect(events).toEqual([{ type: "start", left: 9 }, { type: "delta", text: "Hi.\n\nThere" }, { type: "done", id: "x", left: 9 }]);
  });

  it("checks whole sentences, never half a word", () => {
    const { ready, rest } = readyPieces("Good work this week. You trained three times and hit your protein most days. Next", false, 20);
    expect(ready).toEqual(["Good work this week.", " You trained three times and hit your protein most days."]);
    expect(rest).toBe(" Next");
    expect(readyPieces("Short. One", false, 60)).toEqual({ ready: [], rest: "Short. One" });
    expect(readyPieces(" Next", true)).toEqual({ ready: [" Next"], rest: "" });
  });
});
