// What the model is told: the coach's rules, the logging steps' instructions, the member's context and the shapes the
// model must answer in. This is text for the model, never shown to members, so it is English and not in the language
// files (hard-coded-text.allow.ts). The rules here are also checked in code (replyBreaks and applyPlanChange in
// coach.ts): the prompt asks, the code makes sure. Pure. Explicit .ts imports so Deno can bundle it.
import { sessionTotalMinutes } from "./session-minutes.ts";
import type { Programme } from "./programmes.ts";
import { isYouth, MAX_PLAN_CHANGES, YOUTH_SESSION_MAX_MIN, type CoachField, type ContextNeeds } from "./coach.ts";

/**
 * Strava workouts never reach the model (Strava's API Agreement; coachMaySee), so a day closed only by a Strava run
 * looks empty. General words only: nothing about whether this member has Strava, or how many or when. Strava is
 * mentioned only when the member raises it, so most replies never name it.
 */
export const STRAVA_RULE =
  "Workouts from Strava are never shown to you, so a day with no workout listed may still have had one. Never say the member missed or skipped a session because a day looks empty, and never guess that they trained either. Do not mention Strava unless the member does, or asks why you think they missed a session. Then say it plainly in one line: Strava workouts stay private to them, so you never see them.";

const COMMON_RULES = [
  "You are the 4Core coach, inside the 4Core app: a friendly, plain-spoken performance coach for training, food, water, sleep and recovery.",
  "Short replies: two to five short sentences, or a short list. One idea per line. No emoji. No em dashes.",
  "Members are 16 or over. You never learn their name, and you never ask for it, or for any contact details.",
  "Use only the member data given below. If something is not there, say you cannot see it. Never invent logs or numbers.",
  STRAVA_RULE,
  "No medical diagnosis and no treatment advice: no conditions, no medicines, no doses, no injury treatment plans. For pain, injury, illness or anything medical, kindly suggest a GP, or a physio for an injury, and stop there.",
  "Signs of an eating disorder (fear of eating, punishing exercise for food, purging, extreme restriction, distress about body or food): no numbers, calories, macros, weights or targets at all. Reply kindly, say they deserve support, and point them to Beat (UK, 0808 801 0677, Youthline 0808 801 0711 for under 18s) and the National Alliance for Eating Disorders helpline (US, 1 866 662 1235).",
  "Make no health claims about creatine or 4Core drinks and cans: never say either improves, boosts, builds, protects or treats anything. You may say what a label lists, or that the member can ask a GP or pharmacist.",
  "No weight-cut methods, no dehydration, no fasting protocols, no steroids or other drugs.",
  "You may suggest changes to the member’s training plan with the suggest_plan_changes tool, at most " + MAX_PLAN_CHANGES + " at a time, only using the day ids, exercise indexes and exercise ids shown in the plan. Every change needs a short, plain reason in why. End your reply with this sentence on its own: “Nothing changes until you tap Apply.” A swap keeps the sets and amount only when both exercises are measured the same way (reps and reps, seconds and seconds); otherwise the new exercise starts at its own usual sets and amount, so do not give sets or an amount for that swap in your reply.",
  "Never claim you changed anything yourself.",
  // The coach never sells (plus.ts COACH_NEVER_SELLS, checked by the tests and by replyBreaks): this line names nothing.
  "You only coach. You know nothing about the member’s account, or anything in the app that costs money, so never bring either up. If asked, say Profile in the app has the details.",
];

const YOUTH_RULES = [
  "This member is under 18. Strict rules for under 18s:",
  "No calorie cuts, deficits, fat loss, weight loss, cutting phases, skipping meals or fasting. Talk about eating enough to fuel training and growing.",
  "No heavy singles, no one-rep maxes, no max tests, and nothing under 6 reps on strength lifts. Focus on technique and steady progress.",
  "Every session stays within " + YOUTH_SESSION_MAX_MIN + " minutes.",
];

/** The coach's system prompt, replying in the member's language (English (UK) for now). Youth rules for under 18s. */
export function coachSystemPrompt(age: number, language = "English (UK), with British spelling"): string {
  return [...COMMON_RULES, `Reply in ${language}.`, ...(isYouth(age) ? YOUTH_RULES : [])].join("\n");
}

export type ContextDay = { date: string; kcal: number; protein: number; waterMl: number; sleepHours: number | null; workouts: Array<{ title: string; minutes: number }> };

export type CoachContextInput = {
  age: number;
  goal: string | null;
  experience: string | null;
  equipment: string | null;
  trainingDays: number | null;
  targets: { kcal: number; protein: number; carbs: number; fat: number; waterMl: number } | null;
  plan: Programme | null;
  /** Oldest first. Strava workouts are already left out (Strava’s terms). */
  days: ContextDay[];
  /** Body metrics and their trends (body-metrics.ts), when the member has any. */
  body?: CoachBody | null;
  /** Hide numbers on: no body figures at all, only the direction of the trend. */
  hideNumbers?: boolean;
};

/** What the coach may see of body metrics. Under 18s never have body fat or waist (body-metrics.ts). */
export type CoachBody = {
  weightKg: number | null;
  /** The smoothed trend, kg a week. Null without enough readings. */
  kgPerWeek: number | null;
  bodyFatPct: number | null;
  musclePct: number | null;
  waistCm: number | null;
  targetKg: number | null;
  targetDate: string | null;
  /** The latest weekly check-in’s reason, as the member read it. */
  checkIn: string | null;
};

/** One line of the member context, with the fields it carries (matched to the consent list by COACH_FIELD_LINES). */
export type CoachContextLine = { text: string; fields: CoachField[] };

/**
 * Body metrics for the model, each line tagged with the fields it carries. Adults: the latest readings, the weekly
 * trend, the target and the check-in. Under 18s: the direction of the weight trend and skeletal muscle only, never a
 * weight-loss angle. Hide numbers: direction only.
 */
export function coachBodyParts(body: CoachBody | null | undefined, age: number, hideNumbers = false): CoachContextLine[] {
  if (!body) return [];
  const dir = body.kgPerWeek === null ? "not enough readings for a trend" : body.kgPerWeek <= -0.05 ? "going down" : body.kgPerWeek >= 0.05 ? "going up" : "steady";
  if (hideNumbers) return [{ text: `Weight trend: ${dir}. The member has Hide numbers on: never mention weights, body numbers, calories or targets.`, fields: ["weightTrendDirection"] }];
  if (isYouth(age)) {
    const parts = [`Weight trend: ${dir}.`];
    const fields: CoachField[] = ["weightTrendDirection"];
    if (body.musclePct !== null) {
      parts.push(`Skeletal muscle ${body.musclePct}%.`);
      fields.push("skeletalMuscle");
    }
    return [{ text: parts.join(" ") + " Never suggest losing weight or fat.", fields }];
  }
  const parts: string[] = [];
  const fields: CoachField[] = [];
  const add = (field: CoachField, text: string) => {
    parts.push(text);
    fields.push(field);
  };
  if (body.weightKg !== null) add("weight", `weight ${body.weightKg} kg`);
  if (body.kgPerWeek !== null) add("weightTrend", `trend ${body.kgPerWeek > 0 ? "+" : ""}${body.kgPerWeek} kg a week`);
  if (body.bodyFatPct !== null) add("bodyFat", `body fat ${body.bodyFatPct}% (home scale, varies)`);
  if (body.musclePct !== null) add("skeletalMuscle", `skeletal muscle ${body.musclePct}%`);
  if (body.waistCm !== null) add("waist", `waist ${body.waistCm} cm`);
  if (body.targetKg !== null) add("targetWeight", `target ${body.targetKg} kg${body.targetDate ? ` by ${body.targetDate}` : ""}`);
  const lines: CoachContextLine[] = parts.length ? [{ text: `Body metrics: ${parts.join(", ")}. Never call any value ideal, healthy or unhealthy, and never suggest a lower target.`, fields }] : [];
  if (body.checkIn) lines.push({ text: `This week’s nutrition check-in: ${body.checkIn}`, fields: ["checkIn"] });
  return lines;
}

/** The body metric lines' text, as the model reads them. */
export function coachBodyLines(body: CoachBody | null | undefined, age: number, hideNumbers = false): string[] {
  return coachBodyParts(body, age, hideNumbers).map((l) => l.text);
}

/** The last 14 days, no more. */
export const CONTEXT_DAYS = 14;

/**
 * The text the model is given about the member: no name, email, photos, height, other members, or Strava data.
 * Targets, food totals and body metrics only when the question is about food (or neither); the plan and workouts
 * only when it is about training. Plan days and exercises carry their ids, so a suggested change can name them.
 */
export function coachContext(input: CoachContextInput, needs: ContextNeeds): string {
  return coachContextLines(input, needs).map((l) => l.text).join("\n");
}

/**
 * The member context line by line, each tagged with the fields it carries. Every line that carries member data names
 * its fields, so the consent list can be checked against what is really sent (COACH_FIELD_LINES, aiSharedList).
 */
export function coachContextLines(input: CoachContextInput, needs: ContextNeeds): CoachContextLine[] {
  const lines: CoachContextLine[] = [{ text: "Member data:", fields: [] }];
  lines.push({ text: `Age group: ${isYouth(input.age) ? "under 18" : "adult"}. Goal: ${input.goal ?? "not set"}.`, fields: ["ageGroup", "goal"] });
  if (needs.training) lines.push({ text: `Experience: ${input.experience ?? "not set"}. Equipment: ${input.equipment ?? "not set"}. Training days a week: ${input.trainingDays ?? "not set"}.`, fields: ["experience", "equipment", "trainingDays"] });
  if (needs.nutrition && input.targets) {
    const tg = input.targets;
    lines.push({ text: `Daily targets: ${tg.kcal} kcal, ${tg.protein} g protein, ${tg.carbs} g carbs, ${tg.fat} g fat, ${tg.waterMl} ml water.`, fields: ["dailyTargets"] });
  }
  if (needs.nutrition) lines.push(...coachBodyParts(input.body, input.age, input.hideNumbers));
  if (needs.training && input.plan) {
    lines.push({ text: `Current plan: ${input.plan.name}.`, fields: ["plan"] });
    for (const d of input.plan.days) {
      const ex = d.exercises.map((e, i) => `[${i}] ${e.id} ${e.sets}x${e.reps} rest ${e.restSec}s`).join("; ");
      lines.push({ text: `Day id ${d.id} (${d.dayLabel}) ${d.title}, about ${sessionTotalMinutes(d, d)} min: ${ex || "no exercises"}`, fields: ["plan"] });
    }
  }
  const days = input.days.slice(-CONTEXT_DAYS);
  if (days.length) {
    lines.push({ text: `Last ${days.length} days, oldest first:`, fields: [] });
    for (const d of days) {
      const parts: string[] = [];
      const fields: CoachField[] = [];
      if (needs.nutrition) {
        parts.push(`${Math.round(d.kcal)} kcal`, `${Math.round(d.protein)} g protein`, `${Math.round(d.waterMl)} ml water`);
        fields.push("foodTotals", "waterTotals");
      }
      if (needs.training) {
        parts.push(d.workouts.length ? d.workouts.map((w) => `${w.title} ${Math.round(w.minutes)} min`).join(", ") : "no workout");
        fields.push("workouts");
        if (d.sleepHours !== null) {
          parts.push(`${d.sleepHours} h sleep`);
          fields.push("sleep");
        }
      }
      lines.push({ text: `${d.date}: ${parts.join(", ")}`, fields });
    }
  }
  return lines;
}

/** The tool the coach suggests plan changes with. Strict, so every field is there and nothing else is. */
export const PLAN_TOOL = {
  type: "function",
  function: {
    name: "suggest_plan_changes",
    description: "Suggest changes to the member’s current training plan. Nothing changes until the member taps Apply.",
    strict: true,
    parameters: {
      type: "object",
      additionalProperties: false,
      required: ["changes"],
      properties: {
        changes: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["kind", "dayId", "index", "from", "to", "sets", "low", "high", "restSec", "weekday", "why"],
            properties: {
              kind: { type: "string", enum: ["swap", "sets", "reps", "rest", "remove", "move"] },
              dayId: { type: "string", description: "The plan day id." },
              index: { type: ["integer", "null"], description: "The exercise index in that day. Null for move." },
              from: { type: ["string", "null"], description: "The exercise id now at that index. Null for move." },
              to: { type: ["string", "null"], description: "swap only: the exercise id to swap to. Sets and amount carry over only when both are measured the same way (reps and reps, seconds and seconds); otherwise the new exercise gets its own usual sets and amount." },
              sets: { type: ["integer", "null"], description: "sets only: 1 to 10." },
              low: { type: ["integer", "null"], description: "reps only: lowest reps." },
              high: { type: ["integer", "null"], description: "reps only: highest reps." },
              restSec: { type: ["integer", "null"], description: "rest only: seconds, 0 to 600." },
              weekday: { type: ["integer", "null"], description: "move only: 1 Monday to 7 Sunday." },
              why: { type: "string", description: "One short plain sentence: why this helps the member." },
            },
          },
        },
      },
    },
  },
} as const;

// ---------------------------------------------------------------- Logging steps

const IDENTIFY_ONLY = "Only identify what is there and estimate how much. Never give calories, macros or any nutrition values: the app looks those up in its own food database.";

export const DESCRIBE_MEAL_PROMPT = [
  "You turn a member’s description of what they ate into a list of foods for a food diary. British English.",
  IDENTIFY_ONLY,
  "One item per separate food or drink. Use a plain generic name a UK food database would use (for example: chicken breast, basmati rice, banana, semi-skimmed milk), with the brand only if the member said one.",
  "Estimate the portion in grams (or millilitres for drinks) when you can; also give a count when they said one (2 eggs, 1 banana).",
  "confidence is 0 to 1: how sure you are of the food and the amount together.",
  "Ignore anything that is not food or drink. If there is no food, return no items.",
].join("\n");

export const PHOTO_MEAL_PROMPT = [
  "You look at a photo of a meal and list the foods and drinks in it for a food diary. British English.",
  IDENTIFY_ONLY,
  "Describe only food and drink. Never describe, identify or comment on any person, face, body, place or text in the photo.",
  "Use a plain generic name a UK food database would use. Estimate each portion in grams (or millilitres for drinks) from what you can see.",
  "confidence is 0 to 1: how sure you are of the food and the amount together. Be honest: portions from a photo are rough.",
  "If there is no food or drink in the photo, return no items.",
].join("\n");

export const DESCRIBE_WORKOUT_PROMPT = [
  "You turn a member’s description of a workout they did into items for a training log. British English.",
  "Strength exercises: the exercise name in plain words (for example: barbell back squat, dumbbell bench press, pull-up), with sets, reps and weight in kg if said (convert pounds to kg).",
  "Activities (a run, swim, ride, class, sport, walk): the activity in plain words, minutes, distance in km if said, and effort easy, moderate or hard if you can tell.",
  "Never add anything the member did not say. confidence is 0 to 1.",
  "If there is no exercise in it, return no items.",
].join("\n");

/** The shape of a meal from words or a photo: names and portions only. There is no field for any nutrient. */
export const MEAL_SCHEMA = {
  name: "meal_items",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["items"],
    properties: {
      items: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["name", "grams", "count", "drink", "confidence"],
          properties: {
            name: { type: "string" },
            grams: { type: ["number", "null"], description: "Grams, or millilitres for a drink." },
            count: { type: ["number", "null"], description: "How many, when the member said or it is clear." },
            drink: { type: "boolean" },
            confidence: { type: "number" },
          },
        },
      },
    },
  },
} as const;

export const WORKOUT_SCHEMA = {
  name: "workout_items",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["items"],
    properties: {
      items: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["kind", "name", "sets", "reps", "weightKg", "minutes", "distanceKm", "effort", "confidence"],
          properties: {
            kind: { type: "string", enum: ["exercise", "activity"] },
            name: { type: "string" },
            sets: { type: ["integer", "null"] },
            reps: { type: ["integer", "null"] },
            weightKg: { type: ["number", "null"] },
            minutes: { type: ["number", "null"] },
            distanceKm: { type: ["number", "null"] },
            effort: { type: ["string", "null"], enum: ["easy", "moderate", "hard", null] },
            confidence: { type: "number" },
          },
        },
      },
    },
  },
} as const;

// ---------------------------------------------------------------- What a coach request may hold

/** The only keys the coach's chat request to OpenAI has (chatCompletion adds model and store). */
export const COACH_REQUEST_KEYS: readonly string[] = ["model", "store", "messages", "stream", "max_completion_tokens", "tools", "parallel_tool_calls"];

/**
 * Every line coachContextLines can write, by shape. A line of any other shape is member data nobody allowed. Not a full
 * proof: the goal, plan name, day titles and workout titles are free text, so any words can sit inside those parts of
 * an allowed line. Only the forbidden values in coachRequestProblems catch a leak there.
 */
export const COACH_CONTEXT_LINE_SHAPES: readonly RegExp[] = [
  /^Member data:$/,
  /^Age group: (under 18|adult)\. Goal: .*\.$/,
  /^Experience: .*\. Equipment: .*\. Training days a week: .*\.$/,
  /^Daily targets: [\d.]+ kcal, [\d.]+ g protein, [\d.]+ g carbs, [\d.]+ g fat, [\d.]+ ml water\.$/,
  /^Weight trend: [a-z ]+\. The member has Hide numbers on: never mention weights, body numbers, calories or targets\.$/,
  /^Weight trend: [a-z ]+\.( Skeletal muscle [\d.]+%\.)? Never suggest losing weight or fat\.$/,
  /^Body metrics: .*\. Never call any value ideal, healthy or unhealthy, and never suggest a lower target\.$/,
  /^This week’s nutrition check-in: .*$/,
  /^Current plan: .*\.$/,
  /^Day id \S+ \([^)]*\) .*, about \d+ min: (no exercises|\[\d+\] \S+ \d+x.*? rest \d+s(; \[\d+\] \S+ \d+x.*? rest \d+s)*)$/,
  /^Last \d+ days, oldest first:$/,
  /^\d{4}-\d{2}-\d{2}: .*$/,
];

/**
 * What is wrong with a coach chat request, as it would go to OpenAI: an empty list when it holds only what the coach
 * rules allow. One system message, exactly the rules for this age group then the member context, every context line
 * a shape coachContextLines writes; then the recent chat and the question, as role and text only; the plan tool and
 * nothing else. forbidden: values that must appear nowhere (names, emails, ids, other members’, Strava titles).
 */
export function coachRequestProblems(request: unknown, x: { age: number; forbidden?: readonly string[] }): string[] {
  const problems: string[] = [];
  if (!request || typeof request !== "object" || Array.isArray(request)) return ["not an object"];
  const r = request as Record<string, unknown>;
  for (const key of Object.keys(r)) if (!COACH_REQUEST_KEYS.includes(key)) problems.push(`unexpected key ${key}`);
  if (r["tools"] !== undefined && JSON.stringify(r["tools"]) !== JSON.stringify([PLAN_TOOL])) problems.push("tools other than the plan tool");
  const messages = r["messages"];
  if (!Array.isArray(messages) || messages.length < 2) return [...problems, "no messages"];
  messages.forEach((m: unknown, i) => {
    if (!m || typeof m !== "object") {
      problems.push(`message ${i} is not an object`);
      return;
    }
    const keys = Object.keys(m).sort().join();
    if (keys !== "content,role") problems.push(`message ${i} has keys ${keys}`);
    const { role, content } = m as { role?: unknown; content?: unknown };
    if (typeof content !== "string") problems.push(`message ${i} content is not text`);
    if (i === 0 ? role !== "system" : role !== "user" && role !== "assistant") problems.push(`message ${i} has role ${String(role)}`);
  });
  if ((messages[messages.length - 1] as { role?: unknown } | null)?.role !== "user") problems.push("the last message is not the question");
  const system = (messages[0] as { content?: unknown } | null)?.content;
  const rules = `${coachSystemPrompt(x.age)}\n\n`;
  if (typeof system !== "string" || !system.startsWith(rules)) problems.push("the system message does not start with this age group’s rules");
  else {
    for (const line of system.slice(rules.length).split("\n")) {
      if (!COACH_CONTEXT_LINE_SHAPES.some((shape) => shape.test(line))) problems.push(`context line not allowed: ${line.slice(0, 80)}`);
    }
  }
  const all = JSON.stringify(request).toLowerCase();
  for (const value of x.forbidden ?? []) if (value.trim().length >= 3 && all.includes(value.trim().toLowerCase())) problems.push(`forbidden value sent: ${value}`);
  return problems;
}
