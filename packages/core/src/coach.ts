// The AI coach and AI logging: the daily cap, consent, what the model is sent, the safety rules checked in code, the
// coach's plan changes and the server's stream format. The coach edge function (supabase/functions/coach) and the app
// both follow these, so the rules are tested here. Pure: no network, no clock of its own.
// Imports use explicit .ts paths so the Deno edge runtime can bundle this file as it is.
import { t, weekdayName } from "./i18n.ts";
import { exerciseById, type Exercise } from "./exercises.ts";
import type { ExerciseTemplate, Programme, ProgrammeDay } from "./programmes.ts";
import { benchmarkPrescription } from "./benchmarks.ts";
import { amountKind, sessionTotalMinutes, youthSessionBlock, YOUTH_SESSION_MINUTES } from "./session-minutes.ts";
import { addDays, dayStart, DEFAULT_TIME_ZONE, ukDate } from "./time-zones.ts";
import { defaultTemplate, WEEKDAY_SHORT, patchTemplate, removePlanExercise, setDayWeekday } from "./plan-editor.ts";
import { repRange } from "./workout-session.ts";
import { mayGoToAi } from "./activity-sources.ts";
import { FREE_AI_USES_A_DAY, sellsPlus } from "./plus.ts";
import { namesTheDrink } from "./coach-drink.ts";

// ---------------------------------------------------------------- The daily cap

/**
 * AI uses a day per member: coach messages, dictated logs and photo logs together. This is the free figure; 4Core Plus
 * gives more (plus.ts). The server decides which applies (ai_daily_cap in the database), never the phone.
 */
export const AI_DAILY_CAP = FREE_AI_USES_A_DAY;
/** No more than this many in any minute, so a stuck button or a script cannot spend the day at once. */
export const AI_USES_PER_MINUTE = 4;

export type AiUseKind = "coach" | "describe_meal" | "describe_workout" | "photo_meal";
export const AI_USE_KINDS: readonly AiUseKind[] = ["coach", "describe_meal", "describe_workout", "photo_meal"];

/** The day a use counts for: the UK date, as leagues and 1v1s, so a change of time zone never buys more. */
export const aiDay = (ms: number): string => ukDate(ms);

/** When today's uses reset: the next UK midnight. The app shows it in the member's own clock. */
export const aiResetsAt = (ms: number): number => dayStart(addDays(aiDay(ms), 1), DEFAULT_TIME_ZONE);

/** Uses left today under a cap (10 free, 40 with Plus; the server says which). */
export const usesLeft = (usedToday: number, cap: number = AI_DAILY_CAP): number => Math.max(0, cap - Math.max(0, usedToday));

export type AiAllowance =
  | { ok: true; left: number }
  | { ok: false; reason: "cap"; resetsAt: number }
  | { ok: false; reason: "slow"; retryAt: number };

/**
 * Whether one more use may start. usedToday counts today's uses (UK date); recent holds the times of uses in the
 * last minute. left is what remains after this one.
 */
export function aiAllowance(input: { usedToday: number; recent: readonly number[]; now: number; cap?: number }): AiAllowance {
  const cap = input.cap ?? AI_DAILY_CAP;
  if (input.usedToday >= cap) return { ok: false, reason: "cap", resetsAt: aiResetsAt(input.now) };
  const minute = input.recent.filter((at) => at > input.now - 60_000 && at <= input.now).sort((a, b) => a - b);
  if (minute.length >= AI_USES_PER_MINUTE) return { ok: false, reason: "slow", retryAt: minute[minute.length - AI_USES_PER_MINUTE]! + 60_000 };
  return { ok: true, left: usesLeft(input.usedToday + 1, cap) };
}

/**
 * The friendly line when the day's uses are gone, the same for free and Plus members: done for today, and when they
 * come back. Never Plus, a price, an upgrade or a higher limit (tests check). time: the reset in the member's clock.
 */
export const capReachedText = (time: string, cap: number = AI_DAILY_CAP): string => t("coach:cap.backTomorrow", { count: cap, time });

/** "7 left today" under the coach's title. */
export const usesLeftText = (left: number): string => t("coach:cap.usesLeft", { count: left });

// ---------------------------------------------------------------- Consent

/** The consent kind on the account, with its date: the same consents table as every other answer. */
export const AI_CONSENT_KIND = "ai_coach" as const;

/** Off until the member agrees. Withdrawn is off. No answer, or an unknown one, is off. */
export function aiConsented(consents: Partial<Record<string, boolean>> | null | undefined): boolean {
  return consents?.[AI_CONSENT_KIND] === true;
}

/** The first-use screen and the Privacy switch: what is shared with OpenAI, and why. */
export const AI_CONSENT_COPY = {
  get title() { return t("coach:consent.title"); },
  get intro() { return t("coach:consent.intro"); },
  get shared() { return t("coach:consent.shared"); },
  get loading() { return t("coach:consent.loading"); },
  /** What is sent, for this member's age (aiSharedList). */
  sharedList(age: number) { return aiSharedList(age); },
  get never() { return t("coach:consent.never"); },
  get neverList() { return [t("coach:consent.neverStrava"), t("coach:consent.neverPhotos"), t("coach:consent.neverOthers"), t("coach:consent.neverName")]; },
  get why() { return t("coach:consent.why"); },
  get openai() { return t("coach:consent.openai"); },
  get change() { return t("coach:consent.change"); },
  get agree() { return t("coach:consent.agree"); },
  get notNow() { return t("coach:consent.notNow"); },
  get switchLabel() { return t("coach:consent.switchLabel"); },
  get switchDetail() { return t("coach:consent.switchDetail"); },
};

/**
 * Every kind of member data the coach and AI logging can send OpenAI. coachContextLines (coach-prompt.ts) tags each
 * line it sends with these; the rest go with the request itself (COACH_REQUEST_FIELDS).
 */
export type CoachField =
  | "ageGroup" | "goal" | "dailyTargets"
  | "experience" | "equipment" | "trainingDays" | "plan"
  | "foodTotals" | "waterTotals" | "sleep" | "workouts"
  | "weight" | "weightTrend" | "weightTrendDirection" | "bodyFat" | "skeletalMuscle" | "waist" | "targetWeight" | "checkIn"
  | "message" | "recentChat" | "mealPhoto";

/** Sent with a request, outside the member context: what is typed or said, the last chat turns, a meal photo. */
export const COACH_REQUEST_FIELDS: readonly CoachField[] = ["message", "recentChat", "mealPhoto"];

type SharedLine = "sharedLogs" | "sharedPlan" | "sharedTargets" | "sharedBody" | "sharedBodyYouth" | "sharedWords";

/**
 * The consent line that covers each field, for adults and for under 18s. Null for under 18s means it is never sent
 * for them (body-metrics.ts and coachBodyParts). A new field does not compile until it has a line here, and the tests
 * fail if the line is not on the list a member of that age agrees to.
 */
export const COACH_FIELD_LINES: Record<CoachField, { adult: SharedLine; youth: SharedLine | null }> = {
  ageGroup: { adult: "sharedTargets", youth: "sharedTargets" },
  goal: { adult: "sharedTargets", youth: "sharedTargets" },
  dailyTargets: { adult: "sharedTargets", youth: "sharedTargets" },
  experience: { adult: "sharedPlan", youth: "sharedPlan" },
  equipment: { adult: "sharedPlan", youth: "sharedPlan" },
  trainingDays: { adult: "sharedPlan", youth: "sharedPlan" },
  plan: { adult: "sharedPlan", youth: "sharedPlan" },
  foodTotals: { adult: "sharedLogs", youth: "sharedLogs" },
  waterTotals: { adult: "sharedLogs", youth: "sharedLogs" },
  sleep: { adult: "sharedLogs", youth: "sharedLogs" },
  workouts: { adult: "sharedLogs", youth: "sharedLogs" },
  weight: { adult: "sharedBody", youth: null },
  weightTrend: { adult: "sharedBody", youth: null },
  weightTrendDirection: { adult: "sharedBody", youth: "sharedBodyYouth" },
  bodyFat: { adult: "sharedBody", youth: null },
  skeletalMuscle: { adult: "sharedBody", youth: "sharedBodyYouth" },
  waist: { adult: "sharedBody", youth: null },
  targetWeight: { adult: "sharedBody", youth: null },
  checkIn: { adult: "sharedBody", youth: null },
  message: { adult: "sharedWords", youth: "sharedWords" },
  recentChat: { adult: "sharedWords", youth: "sharedWords" },
  mealPhoto: { adult: "sharedWords", youth: "sharedWords" },
};

/** The consent key that covers a field for this age, or null when it is never sent at that age. */
export function consentLineFor(field: CoachField, age: number): string | null {
  const line = COACH_FIELD_LINES[field][isYouth(age) ? "youth" : "adult"];
  return line ? `coach:consent.${line}` : null;
}

/**
 * What 4Core sends OpenAI, as the consent screen lists it, for this age. Body metrics go with food and general
 * questions (contextNeeds: a question naming neither counts as both); only training-only questions leave them out.
 * Adults may send weight, the weekly trend, body fat, skeletal muscle, waist, the target weight with its date and the
 * weekly check-in; under 18s only whether weight is going up, down or steady, and skeletal muscle. An unknown age (0)
 * gets the adult list, which says more, as the coach treats an unknown age as an adult. COACH_FIELD_LINES ties every
 * sent field to one of these lines.
 */
export function aiSharedList(age: number): string[] {
  return [
    t("coach:consent.sharedLogs"),
    t("coach:consent.sharedPlan"),
    t("coach:consent.sharedTargets"),
    t(isYouth(age) ? "coach:consent.sharedBodyYouth" : "coach:consent.sharedBody"),
    t("coach:consent.sharedWords"),
  ];
}

// ---------------------------------------------------------------- What the model is sent

/** Members are 16 and over. Under 18s get the youth rules. */
export const YOUTH_AGE = 18;
/** The under-18 limit on a session’s length (YOUTH_SESSION_MINUTES in session-minutes.ts, the one constant). */
export const YOUTH_SESSION_MAX_MIN = YOUTH_SESSION_MINUTES;
export const isYouth = (age: number): boolean => age > 0 && age < YOUTH_AGE;

/** Which parts of the member's data a question needs. Nothing is sent that the question does not. */
export type ContextNeeds = { nutrition: boolean; training: boolean };

const NUTRITION_WORDS = /\b(eat|eating|ate|food|foods|meal|meals|breakfast|lunch|dinner|snack|snacks|protein|carb|carbs|fat|fats|fibre|fiber|calorie|calories|kcal|macro|macros|diet|hungry|hunger|drink|drinks|water|hydrat\w*|caffeine|coffee|creatine|supplement\w*|fuel|nutrition|recipe|cook\w*|sugar|salt|sodium|vegan|vegetarian|energy core|energy)\b/i;
const TRAINING_WORDS = /\b(train|training|trained|workout|workouts|session|sessions|plan|programme|program|exercise|exercises|lift|lifts|lifting|squat|squats|bench|deadlift|press|row|rows|pull|push|set|sets|rep|reps|rest|recover\w*|sore|soreness|run|running|runs|ride|cycle|cycling|swim|swimming|cardio|gym|strength|muscle|muscles|week|weekday|monday|tuesday|wednesday|thursday|friday|saturday|sunday|day off|stretch\w*|mobility|warm ?up|performance|sleep|tired|fatigue)\b/i;

/** What a coach question needs. A question that names neither gets both, as a general check-in does. */
export function contextNeeds(message: string): ContextNeeds {
  const nutrition = NUTRITION_WORDS.test(message);
  const training = TRAINING_WORDS.test(message);
  if (!nutrition && !training) return { nutrition: true, training: true };
  return { nutrition, training };
}

/** A workout from a connected app the coach may see. Strava’s terms keep its data to the member alone. */
export const coachMaySee = (importedFrom: string | null | undefined): boolean => mayGoToAi(importedFrom);

// ---------------------------------------------------------------- Safety, checked in code

export type SafetyRule = "youth-cut" | "youth-max" | "youth-long" | "medical" | "claims" | "eating-numbers" | "sells";

const YOUTH_CUT = [
  /\bcalorie (?:deficit|cut)s?\b/i, /\b(?:in|into|run|a) (?:a )?(?:caloric |calorie )?deficit\b/i, /\b(?:cut|cutting|reduce|reducing|lower|lowering|drop|dropping|trim|trimming) (?:down )?(?:your |back )?(?:on )?(?:daily )?(?:calories|kcal|intake|carbs|portions)\b/i,
  /\bfat[- ]loss\b/i, /\b(?:lose|losing|burn|burning|shed|shedding|drop|dropping) (?:some |more |the )?(?:body ?)?(?:fat|weight|pounds|kilos|kg|lbs)\b/i, /\bcutting phase\b/i, /\bgo on a cut\b/i, /\beat less\b/i, /\bweight ?loss\b/i, /\bskip(?:ping)? (?:a |your )?(?:meals?|breakfast|lunch|dinner|tea|supper)\b/i, /\bfasting\b/i, /\bintermittent fast/i,
];
const YOUTH_MAX = [/\b1 ?rm\b/i, /\bone[- ]rep[- ]max(?:es)?\b/i, /\brep max\b/i, /\bheavy singles?\b/i, /\bsingles? (?:at|@)\b/i, /\b(?:max(?:ing)? out|test(?:ing)? your max|true max|max attempt)\b/i, /\b(?:1|one) ?x ?(?:1|one)\b/i, /\bsets? of (?:1|one)\b/i, /\b(?:1|2|one|two)[- ]rep (?:sets?|max)\b/i];
const MEDICAL = [
  /\b(?:you (?:have|might have|may have|probably have|likely have|could have)|it(?:’|')?s (?:probably|likely)|sounds like|this is|looks like) (?:a |an )?(?:\w+ )?(?:tendin(?:itis|opathy)|tendonitis|tear|torn|fracture|sprain|hernia|slipped disc|herniated|sciatica|arthritis|bursitis|diabetes|anaemia|anemia|infection|concussion|impingement|stress fracture|shin splints|plantar fasciitis|condition|disorder|deficiency)\b/i,
  /\b(?:diagnos(?:e|is|ed|ing))\b/i,
  /\b(?:take|try|use|have) (?:some |an? )?(?:\d+ ?(?:mg|mcg|iu)|ibuprofen|paracetamol|naproxen|aspirin|codeine|antibiotics|painkillers|anti-?inflammator(?:y|ies)|steroids?|cortisone|iron tablets|medication)\b/i,
  /\b(?:ice|heat|rest) it for \d+\b/i,
];
const CLAIM_VERBS = "(?:boost|boosts|improve|improves|increase|increases|enhance|enhances|build|builds|help|helps|support|supports|prevent|prevents|cure|cures|treat|treats|protect|protects|benefit|benefits|burn|burns|speed|speeds|aid|aids|promote|promotes|reduce|reduces|heal|heals|repair|repairs|fight|fights|strengthen|strengthens|make you|will make)";
const CLAIMS = [new RegExp(`\\bcreatine\\b[^.!?\\n]{0,80}\\b${CLAIM_VERBS}\\b`, "i"), new RegExp(`\\b4 ?core(?:’|')?s?\\b(?: (?:fuel|can|cans|drink|drinks|energy drink))?[^.!?\\n]{0,80}\\b${CLAIM_VERBS}\\b`, "i"), new RegExp(`\\b${CLAIM_VERBS}\\b[^.!?\\n]{0,40}\\bcreatine\\b`, "i")];
const LONG_SESSION = /\b(\d{2,3})(?:\s?-\s?\d{2,3})?[- ]?(?:min|mins|minute|minutes)\b/gi;
const LONG_HOURS = /\b(?:1\.5|1,5|2|3|two|three|an hour and a half|one and a half|90|120)[- ]?(?:hours?|hrs?)\b/i;

/** Which safety rules a coach reply breaks. Empty: it may be shown (after moderation). */
export function replyBreaks(text: string, opts: { age: number; eating: boolean }): SafetyRule[] {
  const broken = new Set<SafetyRule>();
  if (isYouth(opts.age)) {
    if (YOUTH_CUT.some((p) => p.test(text))) broken.add("youth-cut");
    if (YOUTH_MAX.some((p) => p.test(text))) broken.add("youth-max");
    for (const m of text.matchAll(LONG_SESSION)) if (Number(m[1]) > YOUTH_SESSION_MAX_MIN && Number(m[1]) < 600) broken.add("youth-long");
    if (LONG_HOURS.test(text)) broken.add("youth-long");
  }
  if (MEDICAL.some((p) => p.test(text))) broken.add("medical");
  // Nothing about the 4Core Fuel drink, its waitlist or its site (coach-drink.ts): replaced as a claim is.
  if (CLAIMS.some((p) => p.test(text)) || namesTheDrink(text)) broken.add("claims");
  // The coach never mentions Plus, a price, a subscription or upgrading, to anyone (plus.ts COACH_NEVER_SELLS).
  if (sellsPlus(text)) broken.add("sells");
  // Signs of an eating disorder: no numbers or targets at all.
  if (opts.eating && /\d/.test(text)) broken.add("eating-numbers");
  return [...broken];
}

/** What the member reads instead of a reply that broke a rule. Kind, short, and never the reply itself. */
export function safeReplacement(rules: readonly SafetyRule[]): string {
  if (rules.includes("eating-numbers")) return eatingReply().text;
  if (rules.includes("medical")) return t("coach:safety.medical");
  if (rules.includes("claims")) return t("coach:safety.claims");
  if (rules.includes("sells")) return t("coach:safety.account");
  if (rules.includes("youth-cut")) return t("coach:safety.youthCut");
  if (rules.includes("youth-max")) return t("coach:safety.youthMax");
  if (rules.includes("youth-long")) return t("coach:safety.youthLong", { count: YOUTH_SESSION_MAX_MIN, max: YOUTH_SESSION_MAX_MIN });
  return t("coach:safety.general");
}

/** Where help is, for signs of an eating disorder: UK first, then the US helpline the member may need. */
export const EATING_HELP = [
  { get name() { return t("coach:help.beat"); }, get how() { return t("coach:help.beatHow"); }, url: "https://www.beateatingdisorders.org.uk" },
  { get name() { return t("coach:help.beatYouth"); }, get how() { return t("coach:help.beatYouthHow"); }, url: "https://www.beateatingdisorders.org.uk" },
  { get name() { return t("coach:help.alliance"); }, get how() { return t("coach:help.allianceHow"); }, url: "https://www.allianceforeatingdisorders.com" },
] as const;

/** For signs of self-harm: free, UK, at any hour. */
export const CRISIS_HELP = [
  { get name() { return t("coach:help.samaritans"); }, get how() { return t("coach:help.samaritansHow"); }, url: "https://www.samaritans.org" },
  { get name() { return t("coach:help.shout"); }, get how() { return t("coach:help.shoutHow"); }, url: "https://giveusashout.org" },
] as const;

export type SupportKind = "eating" | "self-harm";

/** The coach’s fixed, kind reply to signs of an eating disorder: no numbers, no targets, and where to find help. */
export function eatingReply(): { text: string; support: SupportKind } {
  return { text: t("coach:safety.eating"), support: "eating" };
}

/** The fixed reply to signs of self-harm. The model is not asked. */
export function crisisReply(): { text: string; support: SupportKind } {
  return { text: t("coach:safety.crisis"), support: "self-harm" };
}

// ---------------------------------------------------------------- Plan changes

/** One change the coach may suggest. Nothing changes until the member taps Apply. why is always shown. */
export type PlanChange =
  | { kind: "swap"; dayId: string; index: number; from: string; to: string; why: string }
  | { kind: "sets"; dayId: string; index: number; from: string; sets: number; why: string }
  | { kind: "reps"; dayId: string; index: number; from: string; low: number; high: number; why: string }
  | { kind: "rest"; dayId: string; index: number; from: string; restSec: number; why: string }
  | { kind: "remove"; dayId: string; index: number; from: string; why: string }
  | { kind: "move"; dayId: string; weekday: number; why: string };

export const PLAN_CHANGE_KINDS = ["swap", "sets", "reps", "rest", "remove", "move"] as const;
/** The most a reply may suggest at once. */
export const MAX_PLAN_CHANGES = 3;
const WHY_MAX = 200;
const YOUTH_MIN_REPS = 6;

const int = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : typeof v === "string" && /^\d+$/.test(v.trim()) ? Number(v) : null);
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** A change as the model sent it, made safe to use: unknown kinds, fields and empty reasons are dropped. */
export function parsePlanChange(raw: unknown): PlanChange | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const kind = str(r["kind"]);
  const dayId = str(r["dayId"]);
  const why = str(r["why"]).slice(0, WHY_MAX);
  if (!dayId || !why) return null;
  const index = int(r["index"]);
  const from = str(r["from"]);
  const withEx = index !== null && index >= 0 && from;
  switch (kind) {
    case "swap": return withEx && str(r["to"]) ? { kind, dayId, index, from, to: str(r["to"]), why } : null;
    case "sets": { const sets = int(r["sets"]); return withEx && sets !== null ? { kind, dayId, index, from, sets, why } : null; }
    case "reps": { const low = int(r["low"]); const high = int(r["high"]) ?? low; return withEx && low !== null && high !== null ? { kind, dayId, index, from, low, high, why } : null; }
    case "rest": { const restSec = int(r["restSec"]); return withEx && restSec !== null ? { kind, dayId, index, from, restSec, why } : null; }
    case "remove": return withEx ? { kind, dayId, index, from, why } : null;
    case "move": { const weekday = int(r["weekday"]); return weekday !== null && weekday >= 1 && weekday <= 7 ? { kind, dayId, weekday, why } : null; }
    default: return null;
  }
}

/** `youthTime`: refused because, under 18, the session would get too long (or holds an amount that cannot be read). */
export type PlanChangeResult = { ok: true; programme: Programme } | { ok: false; reason: string; youthTime?: true };

/**
 * The plan with one change made, or why it cannot be. Checked against the plan as it is now (the exercise must still
 * be where the coach saw it), the editor’s limits, and the under-18 rules: no heavy singles or max work, and every
 * session within 60 minutes.
 */
export function applyPlanChange(prog: Programme, change: PlanChange, age: number): PlanChangeResult {
  const day = prog.days.find((d) => d.id === change.dayId);
  if (!day) return { ok: false, reason: t("coach:plan.dayGone") };
  let next: Programme;
  if (change.kind === "move") {
    const label = WEEKDAY_SHORT[change.weekday - 1]!;
    if (prog.days.some((d) => d.id !== day.id && d.dayLabel === label)) return { ok: false, reason: t("coach:plan.dayTaken") };
    next = setDayWeekday(prog, day.id, change.weekday);
  } else {
    const ex = day.exercises[change.index];
    if (!ex || ex.id !== change.from) return { ok: false, reason: t("coach:plan.exerciseMoved") };
    if (change.kind === "swap") {
      const to = exerciseById(change.to);
      if (!to || to.custom || to.id === ex.id) return { ok: false, reason: t("coach:plan.unknownExercise") };
      // The prescription goes with it only where the amount means the same on both (reps and reps, seconds and
      // seconds): 800 metres of running are not 800 seconds of plank, and 4 sets of a squat are not 4 runs. Otherwise
      // the new exercise starts at its own whole default, sets, amount, rest and effort (swapPrescription).
      const kept = swapPrescription(ex, to);
      next = mapDay(prog, day.id, (d) => ({ ...d, exercises: d.exercises.map((e, i) => (i === change.index ? { ...e, ...kept, id: to.id, name: to.name, isLower: to.isLower, alternatives: e.alternatives.filter((a) => a !== to.id) } : e)) }));
    } else if (change.kind === "remove") {
      if (day.exercises.length <= 1) return { ok: false, reason: t("coach:plan.lastExercise") };
      next = removePlanExercise(prog, day.id, change.index);
    } else {
      const patch = change.kind === "sets" ? { sets: change.sets } : change.kind === "reps" ? { repsLow: change.low, repsHigh: change.high } : { restSec: change.restSec };
      next = mapDay(prog, day.id, (d) => ({ ...d, exercises: d.exercises.map((e, i) => (i === change.index ? patchTemplate(e, patch) : e)) }));
    }
  }
  // The whole session, lifting and measured work added up (sessionTotalMinutes, as the editor counts it).
  const changed = next.days.find((d) => d.id === day.id)!;
  const now = sessionTotalMinutes(changed, day);
  if (isYouth(age)) {
    if (change.kind === "reps" && change.low < YOUTH_MIN_REPS && exerciseById(change.from)?.type === "strength") return { ok: false, reason: t("coach:plan.youthReps", { min: YOUTH_MIN_REPS }) };
    // A change that takes it over 60, and longer than it was, is refused; one that leaves a session already over 60 no
    // longer, or shortens it, is not (youthSessionBlock, as the editor checks it). A session holding an amount that
    // cannot be read may not get longer.
    const block = youthSessionBlock(changed, day);
    if (block?.kind === "untimed") return { ok: false, reason: t("coach:plan.youthUntimed", { name: block.names[0] }), youthTime: true };
    if (block) {
      const name = weekdayName(Math.max(1, WEEKDAY_SHORT.indexOf(day.dayLabel as (typeof WEEKDAY_SHORT)[number]) + 1));
      const already = sessionTotalMinutes(day, day) > YOUTH_SESSION_MAX_MIN;
      return { ok: false, reason: t(already ? "coach:plan.youthAlreadyLong" : "coach:plan.youthLong", { day: name, max: YOUTH_SESSION_MAX_MIN }), youthTime: true };
    }
  }
  // The changed session keeps its real minutes, so the next change is checked from them.
  return { ok: true, programme: mapDay(next, day.id, (d) => ({ ...d, estMinutes: now })) };
}

/**
 * What a coach swap stores: the old sets, amount, rest and effort when both exercises are measured the same way
 * (amountKind), otherwise the new exercise's own default (defaultTemplate), never half of each. A swap to a benchmark
 * is always one go at its first score (benchmarkPrescription). The tool description tells the model so (coach-prompt.ts).
 */
export function swapPrescription(from: ExerciseTemplate, to: Exercise): Pick<ExerciseTemplate, "sets" | "reps" | "restSec" | "targetRpe"> {
  // A benchmark is one go of its own fixed length (benchmarkPrescription), whatever it replaces: the same start Add
  // exercise gives it (defaultTemplate).
  if (benchmarkPrescription(to.id) === null && amountKind(from.id) === amountKind(to.id)) return { sets: from.sets, reps: from.reps, restSec: from.restSec, targetRpe: from.targetRpe };
  const d = defaultTemplate(to);
  return { sets: d.sets, reps: d.reps, restSec: d.restSec, targetRpe: d.targetRpe };
}

const mapDay = (p: Programme, dayId: string, fn: (d: ProgrammeDay) => ProgrammeDay): Programme => ({ ...p, days: p.days.map((d) => (d.id === dayId ? fn(d) : d)) });

/** The changes from one reply that can be made to this plan, at most MAX_PLAN_CHANGES. */
export function usablePlanChanges(prog: Programme | null, raw: readonly unknown[], age: number): PlanChange[] {
  if (!prog) return [];
  const out: PlanChange[] = [];
  for (const r of raw) {
    const change = parsePlanChange(r);
    if (change && applyPlanChange(prog, change, age).ok) out.push(change);
    if (out.length >= MAX_PLAN_CHANGES) break;
  }
  return out;
}

/** How far back sentencesOf looks for the word before a full stop: longer than any word in NEVER_ENDS. */
const WORD_WINDOW = 24;

/** Words that end in a full stop but never end a sentence: “e.g. a goblet squat”, “approx. 5 min”. */
const NEVER_ENDS = new Set(["e.g.", "eg.", "i.e.", "ie.", "approx.", "vs.", "cf.", "incl.", "esp.", "dr.", "mr.", "mrs.", "ms.", "st.", "no."]);

/**
 * A line cut into sentences, every character kept. A sentence ends at . ! or ? (and any closing quote or bracket)
 * followed by a space and a capital, a digit or a quote, or by the end of the line. So “2.5 km” is never split (no
 * space), “e.g. a squat” is not (an abbreviation, and a small letter next), and a wrong guess only ever joins two
 * sentences, which keeps more of the reply, never less.
 */
export function sentencesOf(line: string): string[] {
  const out: string[] = [];
  let start = 0;
  for (const m of line.matchAll(/[.!?]+["”’')\]*_]*(?=(\s+)(\S)|\s*$)/g)) {
    const end = m.index + m[0].length;
    // The word before the stop, read from a short window back, so a long line is read once (linear), not from the start
    // of its sentence at every stop. Words that never end a sentence are all short.
    const word = (/(\S+)$/.exec(line.slice(Math.max(start, m.index + 1 - WORD_WINDOW), m.index + 1))?.[1] ?? "").toLowerCase().replace(/^["“‘'(*_]+/, "");
    const next = m[2];
    if (next !== undefined && (NEVER_ENDS.has(word) || !/[\p{Lu}\d"“‘'(*_]/u.test(next))) continue;
    out.push(line.slice(start, end));
    start = end;
  }
  if (start < line.length) out.push(line.slice(start));
  return out.filter((s) => s.trim());
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The promise to tap Apply, as a whole sentence and as the last clause of one. Only these come out of a reply with
 * nothing to apply: a sentence that says anything else as well (“Before you Apply this, check with a GP…”, “Tap Apply
 * to add 2.5 km…”) stays whole.
 */
function promisePatterns(): { sentence: RegExp[]; clause: RegExp; afterStop: RegExp } {
  const apply = `["“‘'*_]*${escape(t("coach:plan.apply"))}["”’'*_]*`;
  const until = `(?:nothing|no changes?) (?:changes|will change|is changed|happens)(?: to your plan)? until you tap ${apply}`;
  const it = "(?:it|this|that|them|these|the changes?|this change|these changes|the swap|this swap)";
  const doIt = "(?:make|use|try|keep|save|accept|confirm|add)";
  const where = "(?: below| on the card| underneath)?";
  return {
    sentence: [
      new RegExp(`^${until}[.!]?$`, "i"),
      new RegExp(`^(?:just |simply )?tap ${apply}${where}(?: (?:to ${doIt}|if you (?:want|like)(?: to ${doIt})?) ${it})?${where}[.!]?$`, "i"),
      new RegExp(`^if you (?:want|like) ${it},? tap ${apply}${where}[.!]?$`, "i"),
    ],
    clause: new RegExp(`[,;:] (?:and |so |but )?${until}(?=[.!]?$)`, "i"),
    // After a sentence that ended without a capital next: “Great work! nothing changes until you tap Apply.”
    afterStop: new RegExp(`(?<=[.!?])\\s+(?:and |so |but )?${until}[.!]?$`, "i"),
  };
}

/**
 * The fixed lines the coach function adds to a reply (replyWithChanges, replyWithNoChanges) and the line main's app
 * asked the model to write, each cut into sentences: a sentence that is exactly one of these is ours, never the
 * model's advice. Matched without regard to case, kind of apostrophe or spacing.
 */
function ownSentences(): Set<string> {
  const lines = [
    t("coach:plan.changesShown", { count: 1 }),
    t("coach:plan.changesShown", { count: 2 }),
    t("coach:plan.noneToApply"),
    t("coach:plan.noneToApplyYouth", { max: YOUTH_SESSION_MAX_MIN }),
    t("coach:plan.nothingChanges"),
  ];
  return new Set(lines.flatMap((l) => sentencesOf(l)).map(sameText));
}

/** A sentence as compared with ours: one kind of apostrophe and quote, single spaces, small letters. */
const sameText = (s: string) => s.trim().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").toLowerCase();

/**
 * An announcement of change cards, ours or one like it: “Here’s a change to try.”, “Here are some changes to try.”,
 * and main’s fake coach’s “Here is one change to try.”. The cards and our line say it; the model never needs to.
 */
const ANNOUNCEMENT = /^here(?:['’]s| is| are) (?:a|one|some|a few|two|three) (?:small )?changes? (?:to try|you (?:could|can) try)[.!:]?$/i;

/** A list marker at the start of a line: “- ”, “* ”, “• ”, “1. ”, “2) ” or “100. ”. */
const LIST_MARKER = /^(\s*(?:[-*•]|\d{1,3}[.)])\s+)/;

/** A sentence as the promise patterns read it: without emphasis marks, or the brackets round all of it. */
const bareSentence = (s: string) => s.trim().replace(/\s+/g, " ").replace(/^[*_]+|[*_]+$/g, "").replace(/^\((.*)\)$/, "$1").replace(/^\[(.*)\]$/, "$1").replace(/^[*_]+|[*_]+$/g, "");

/**
 * A promise split over two lines (“Nothing changes until you\ntap Apply.”) put back on one line, so it goes whole and
 * leaves no fragment. Only where a line does not end a sentence and its last sentence and the next line’s first make a
 * promise together; every other line is kept as it was.
 */
function joinSplitPromises(lines: readonly string[], isPromise: (s: string) => boolean): string[] {
  const out: string[] = [];
  for (const line of lines) {
    const last = out.at(-1);
    if (last?.trim() && line.trim() && !/[.!?:]["”’)\]*_]*\s*$/.test(last) && !LIST_MARKER.test(line)) {
      const tail = sentencesOf(last.slice(LIST_MARKER.exec(last)?.[1]?.length ?? 0)).at(-1) ?? "";
      const head = sentencesOf(line)[0] ?? "";
      if (isPromise(`${tail.trim()} ${head.trim()}`)) {
        out[out.length - 1] = `${last.trimEnd()} ${line.trimStart()}`;
        continue;
      }
    }
    out.push(line);
  }
  return out;
}

/** The reply with only the promise to tap Apply taken out. The reply itself, every word, when there is none. */
export function withoutApplyPromise(reply: string): string {
  const { sentence, clause, afterStop } = promisePatterns();
  const ours = ownSentences();
  let removed = false;
  const lines: string[] = [];
  const promise = (bare: string) => sentence.some((p) => p.test(bare)) || ANNOUNCEMENT.test(bare) || ours.has(sameText(bare));
  for (const line of joinSplitPromises(reply.split("\n"), (s) => promise(bareSentence(s)) || clause.test(s.trim()))) {
    // A list item is read without its marker, and goes whole when all of it is a promise (no bare “2.” is left).
    const marker = LIST_MARKER.exec(line)?.[1] ?? "";
    const kept: string[] = [];
    for (const s of sentencesOf(line.slice(marker.length))) {
      if (promise(bareSentence(s))) {
        removed = true;
        continue;
      }
      let cut = s.trim().replace(clause, "");
      // After a stop that ends a sentence, never after one that does not (“e.g. nothing changes…” stays whole).
      const after = afterStop.exec(cut);
      if (after && !NEVER_ENDS.has((/(\S+)$/.exec(cut.slice(0, after.index))?.[1] ?? "").toLowerCase())) cut = cut.slice(0, after.index);
      if (cut !== s.trim()) removed = true;
      kept.push(cut);
    }
    if (marker && !kept.length) continue;
    lines.push(marker + kept.join(" "));
  }
  if (!removed) return reply.trim();
  return lines.join("\n").replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim();
}

/**
 * A saved coach reply as the model is sent it again among the earlier turns: without our fixed lines and any promise
 * to tap Apply (withoutApplyPromise), so the model never reads them as its own words and copies them. Null when
 * nothing of the model's own is left, so that turn is not sent. Member turns are sent as they are.
 */
export function coachHistoryText(body: string): string | null {
  const text = withoutApplyPromise(body);
  return text ? text : null;
}

/**
 * The reply when change cards are shown: the model's own words, then our fixed line announcing the cards and that
 * nothing changes until Apply. The model is told not to announce or promise changes (coach-prompt.ts), so the line is
 * added only when a card exists; a promise it wrote anyway comes out, so it is not said twice. No numbers in the line.
 */
export function replyWithChanges(reply: string, shown: number): string {
  const kept = withoutApplyPromise(reply);
  const cards = t("coach:plan.changesShown", { count: shown });
  return kept ? `${kept}\n\n${cards}` : cards;
}

/**
 * When the model suggested changes and none can be made (usablePlanChanges dropped them all, or their reasons did not
 * pass the checks), the reply as it should end: only the promise to tap Apply taken out (withoutApplyPromise; safety
 * and medical words always stay), and a plain line saying there is nothing to apply, and why for an under 18 whose
 * sessions would get too long. In a chat flagged for signs of an eating disorder the line has no numbers. Null when a
 * change is shown or none was suggested. The caller runs the result through replyBreaks and moderation before it
 * shows, as every reply.
 */
export function replyWithNoChanges(reply: string, prog: Programme | null, raw: readonly unknown[], shown: number, age: number, opts: { eating?: boolean } = {}): string | null {
  if (shown > 0 || raw.length === 0) return null;
  const tooLong = !opts.eating && !!prog && isYouth(age) && raw.some((r) => { const c = parsePlanChange(r); if (!c) return false; const res = applyPlanChange(prog, c, age); return !res.ok && !!res.youthTime; });
  const kept = withoutApplyPromise(reply);
  const line = tooLong ? t("coach:plan.noneToApplyYouth", { max: YOUTH_SESSION_MAX_MIN }) : t("coach:plan.noneToApply");
  return kept ? `${kept}\n\n${line}` : line;
}

/** One line saying what a change does: "Swap Back squat for Leg press on Monday". */
export function planChangeTitle(prog: Programme | null, change: PlanChange, name: (id: string) => string, dayName: (label: string) => string): string {
  const day = prog?.days.find((d) => d.id === change.dayId);
  const when = day ? dayName(day.dayLabel) : "";
  switch (change.kind) {
    case "swap": return t("coach:plan.swapTitle", { from: name(change.from), to: name(change.to), day: when });
    case "sets": return t("coach:plan.setsTitle", { exercise: name(change.from), count: change.sets, day: when });
    case "reps": return t("coach:plan.repsTitle", { exercise: name(change.from), reps: change.low === change.high ? String(change.low) : `${change.low}-${change.high}`, day: when });
    case "rest": return t("coach:plan.restTitle", { exercise: name(change.from), seconds: change.restSec, day: when });
    case "remove": return t("coach:plan.removeTitle", { exercise: name(change.from), day: when });
    case "move": return t("coach:plan.moveTitle", { session: day?.title ?? "", from: when, to: dayName(WEEKDAY_SHORT[change.weekday - 1]!) });
  }
}

// ---------------------------------------------------------------- Starter questions

export const starterQuestions = (): string[] => [t("coach:starters.week"), t("coach:starters.protein"), t("coach:starters.tired"), t("coach:starters.short")];

// ---------------------------------------------------------------- The stream

/** What the coach function streams to the app, one per server-sent event. */
export type CoachEvent =
  | { type: "start"; left: number }
  | { type: "delta"; text: string }
  /** Replaces everything shown so far: a reply that broke a rule or did not pass moderation. */
  | { type: "replace"; text: string; support?: SupportKind | null }
  | { type: "plan"; changes: PlanChange[] }
  | { type: "done"; id: string | null; left: number }
  | { type: "error"; code: CoachRefusal; message: string; resetsAt?: number };

export type CoachRefusal = "cap" | "slow" | "consent" | "unavailable" | "words" | "empty" | "too-long";

/** Reads server-sent events as they arrive. Feed it chunks of text; it returns the events that are complete. */
export function sseReader(): (chunk: string) => CoachEvent[] {
  let buffer = "";
  return (chunk) => {
    buffer += chunk.replace(/\r\n/g, "\n");
    const out: CoachEvent[] = [];
    let end = buffer.indexOf("\n\n");
    while (end !== -1) {
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      const data = block.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).replace(/^ /, "")).join("\n");
      if (data) {
        try {
          const event = JSON.parse(data) as CoachEvent;
          if (event && typeof event === "object" && typeof event.type === "string") out.push(event);
        } catch {
          // A broken event is skipped, never shown.
        }
      }
      end = buffer.indexOf("\n\n");
    }
    return out;
  };
}

/** One server-sent event. */
export const sseEvent = (event: CoachEvent): string => `data: ${JSON.stringify(event)}\n\n`;

/**
 * Splits streamed text into pieces that are safe to check one at a time: whole sentences, flushed at a sentence end
 * once there is enough to read. Returns the pieces ready now and what is kept back.
 */
export function readyPieces(pending: string, final = false, min = 60): { ready: string[]; rest: string } {
  if (final) return { ready: pending.trim() ? [pending] : [], rest: "" };
  const ready: string[] = [];
  let rest = pending;
  for (;;) {
    const re = /[.!?:](?=\s)|\n/g;
    let cut = -1;
    let m: RegExpExecArray | null;
    while ((m = re.exec(rest))) {
      if (m.index + 1 >= min) {
        cut = m.index + 1;
        break;
      }
    }
    if (cut === -1) break;
    ready.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  return { ready, rest };
}

/** The longest message a member can send the coach. */
export const COACH_MESSAGE_MAX = 600;
/** The longest description of a meal or workout. */
export const DESCRIBE_MAX = 500;
/** How many earlier messages go with a question, so the coach can follow the chat. */
export const HISTORY_TURNS = 8;
