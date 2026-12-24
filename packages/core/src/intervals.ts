// The intervals timer: go hard, rest, repeat. Pure: the setup and its limits, where a session is at any moment, pause,
// skip and finish, the cue at each change, the summary, and the heart rate zone rules for when a watch gives a live
// heart rate. The screen (apps/mobile/src/app/intervals) only draws what these return and keeps the clock running.
//
// Built on what core already had: the quick “Intervals” cardio entry (cardio-entry.ts, 60 s hard, 30 s rest, 8 rounds)
// gives the defaults, a planned intervals session (plan-engine.ts and goal-plans.ts: sets are rounds, reps are the
// hard part in minutes, restSec the rest) fills the setup in, the session timer (session-timer.ts) gives the minutes
// to log, and spokenDuration (run-cues.ts) the words. Unlike intervalState in tracking.ts, there is no rest after the
// last round: the session ends when the last hard part does.
//
// Time comes from the clock, never from counting ticks, so the screen can sleep, the app can go to the background and
// the phone can change its clock, and the session is still right when it comes back.
import { t } from "./i18n.ts";
import { cardioEntryId, isCardioDay, quickCardioPlan } from "./cardio-entry.ts";
import { YOUTH_MAX_MINUTES } from "./plan-engine.ts";
import { spokenDuration } from "./run-cues.ts";
import { timerMinutes } from "./session-timer.ts";
import type { Programme, ProgrammeDay, WorkoutEntry } from "./programmes.ts";
import { weekSchedule } from "./week-schedule.ts";
import { MONDAY_WEEK, type WeekSetting } from "./week-start.ts";

export type IntervalSetup = { workSec: number; restSec: number; rounds: number };
export type IntervalPhase = "work" | "rest" | "done";

/** The quick Intervals entry’s numbers: a minute hard, 30 seconds easy, 8 times. 11 minutes 30 in all. */
export const INTERVAL_DEFAULTS: IntervalSetup = (() => {
  const plan = quickCardioPlan(cardioEntryId("Intervals", false))!;
  return { workSec: plan.workSec, restSec: plan.restSec, rounds: plan.rounds };
})();

/** Up to 20 minutes hard, so every hard part a plan builds (the longest is a 15 minute tempo block) runs as planned. */
export const WORK_LIMITS: readonly [number, number] = [10, 1200];
/** At least 15 seconds of rest: a round is a hard part and a rest. Every planned rest is longer. */
export const REST_LIMITS: readonly [number, number] = [15, 600];
export const ROUND_LIMITS: readonly [number, number] = [1, 30];

const adult = (age: number) => age >= 18;
const clamp = (n: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, Math.round(Number.isFinite(n) ? n : lo)));

/** Seconds of the whole session: every hard part, and a rest between each (none after the last). */
export function intervalsTotalSec(s: IntervalSetup): number {
  return s.rounds * s.workSec + Math.max(0, s.rounds - 1) * s.restSec;
}

/** The most rounds allowed: under 18 the whole session fits in 60 minutes, as every plan for them does. */
export function maxRounds(s: Pick<IntervalSetup, "workSec" | "restSec">, age: number): number {
  if (adult(age)) return ROUND_LIMITS[1];
  const fit = Math.floor((YOUTH_MAX_MINUTES * 60 + s.restSec) / Math.max(1, s.workSec + s.restSec));
  return Math.max(ROUND_LIMITS[0], Math.min(ROUND_LIMITS[1], fit));
}

/** A setup inside every limit, under 18s held to 60 minutes. */
export function clampSetup(s: IntervalSetup, age: number): IntervalSetup {
  const workSec = clamp(s.workSec, WORK_LIMITS);
  const restSec = clamp(s.restSec, REST_LIMITS);
  return { workSec, restSec, rounds: Math.min(clamp(s.rounds, ROUND_LIMITS), maxRounds({ workSec, restSec }, age)) };
}

/**
 * The step for − and +: 10 seconds up to a minute (so 20 and 40 can be picked), 15 up to 2 minutes, 30 up to 5, then
 * a minute. Going down uses the step below.
 */
export function nudgeSeconds(value: number, direction: 1 | -1, limits: readonly [number, number]): number {
  const base = direction > 0 ? value : value - 1;
  const step = base < 60 ? 10 : base < 120 ? 15 : base < 300 ? 30 : 60;
  const next = direction > 0 ? Math.floor(value / step) * step + step : Math.ceil(value / step) * step - step;
  return clamp(next, limits);
}

/** The setup after one tap of − or +. Under 18 the rounds come down if a longer part would pass 60 minutes. */
export function nudgeSetup(s: IntervalSetup, part: "work" | "rest" | "rounds", direction: 1 | -1, age: number): IntervalSetup {
  const next =
    part === "work" ? { ...s, workSec: nudgeSeconds(s.workSec, direction, WORK_LIMITS) }
    : part === "rest" ? { ...s, restSec: nudgeSeconds(s.restSec, direction, REST_LIMITS) }
    : { ...s, rounds: s.rounds + direction };
  return clampSetup(next, age);
}

/** Whether + can be tapped for a part: false at its limit, and for rounds once 60 minutes is reached under 18. */
export function canNudgeUp(s: IntervalSetup, part: "work" | "rest" | "rounds", age: number): boolean {
  const next = nudgeSetup(s, part, 1, age);
  return part === "work" ? next.workSec > s.workSec : part === "rest" ? next.restSec > s.restSec : next.rounds > s.rounds;
}

/** “4 min”, “2 min” or “45 sec”, as plans write the hard part, in seconds. Null when it is not a time. */
function partSeconds(reps: string): number | null {
  const min = /^\s*(\d+(?:[.,]\d+)?)\s*min/i.exec(reps);
  if (min) return Math.round(Number(min[1]!.replace(",", ".")) * 60);
  const sec = /^\s*(\d+)\s*(?:s|sec|secs|seconds?)\b/i.exec(reps);
  return sec ? Number(sec[1]) : null;
}

/**
 * A planned intervals session as a setup: one exercise done in rounds, with a hard part in time and a rest. Null for
 * anything else (a steady run, strength, a session of distances such as 400 m repeats), which keeps its own screen.
 */
export function intervalsForDay(day: ProgrammeDay): IntervalSetup | null {
  if (!isCardioDay(day) || day.exercises.length !== 1) return null;
  const e = day.exercises[0]!;
  const workSec = partSeconds(e.reps);
  if (workSec === null || e.sets < 2 || e.restSec <= 0) return null;
  return { workSec, restSec: e.restSec, rounds: e.sets };
}

/**
 * Today's planned intervals session, not done yet, however the timer was opened. The same rule as an own session
 * logged from Log a session (matchOwnSession in own-sessions.ts): this week's schedule, an open day that suits it.
 * The timer is stricter: only today's day, and only a session it can run (intervalsForDay). Null when there is none,
 * and then the session is logged as an extra, as before.
 */
export function todaysIntervalsDay(
  prog: Pick<Programme, "id" | "days">,
  workouts: Array<Pick<WorkoutEntry, "id" | "programmeId" | "dayId" | "date">>,
  date: Date,
  startedAt: string | null | undefined,
  week: WeekSetting = MONDAY_WEEK,
): ProgrammeDay | null {
  return weekSchedule(prog, workouts, date, startedAt, week).find((i) => i.status === "today" && intervalsForDay(i.day) !== null)?.day ?? null;
}

/**
 * What the timer hands to Log a session when it finishes (route parameters, read there by sessionPrefill in
 * own-sessions.ts). With a planned day, that day and no effort: the sheet then starts at the plan's own effort
 * (plannedEffort), so a session planned Steady is never logged as Hard by default. With none, “Something else” titled
 * Intervals (a title key, never words), starting at Hard.
 */
export function intervalsLogParams(dayId: string | null, minutes: number): Record<string, string> {
  const what: Record<string, string> = dayId ? { dayId } : { kind: "other", title: "intervals", effort: "hard" };
  return { ...what, minutes: String(minutes), from: "intervals" };
}

/**
 * Whether a planned day is today's: the schedule (weekSchedule, as Today and Train read it) puts it on today and it is
 * not done yet. Friday's session opened early on Wednesday is not, and neither is one already done.
 */
export function isTodaysPlanDay(
  prog: Pick<Programme, "id" | "days">,
  workouts: Array<Pick<WorkoutEntry, "id" | "programmeId" | "dayId" | "date">>,
  dayId: string,
  date: Date,
  startedAt: string | null | undefined,
  week: WeekSetting = MONDAY_WEEK,
): boolean {
  return weekSchedule(prog, workouts, date, startedAt, week).some((i) => i.day.id === dayId && i.status === "today");
}

/**
 * The finish screen's line under the heading. With a planned day it says the session counts for it, and calls it
 * today's only when it is (isTodaysPlanDay); with none, it says to check and log.
 */
export function finishBody(planTitle: string | null | undefined, today: boolean): string {
  if (!planTitle) return t("intervals:finish.body");
  return t(today ? "intervals:finish.bodyPlan" : "intervals:finish.bodyPlanDay", { title: planTitle });
}

/**
 * The planned session's line for a session of rounds: “About 29 min · 4 rounds · Hard session”, in place of exercises
 * and sets. Null for anything the timer does not run (intervalsForDay), which keeps its own line.
 */
export function plannedRoundsLine(day: ProgrammeDay, estMinutes: number, loadLabel: string): string | null {
  const s = intervalsForDay(day);
  return s ? t("intervals:entry.cardLine", { count: s.rounds, estMinutes, loadLabel }) : null;
}

/**
 * The line under “From your plan” when the plan’s minutes are well over the rounds’: the plan counts a warm-up and a
 * cool-down, the timer runs only the rounds. Null when they are within 2 minutes.
 */
export function planTimeLine(day: Pick<ProgrammeDay, "estMinutes">, s: IntervalSetup): string | null {
  const rounds = Math.max(1, Math.round(intervalsTotalSec(s) / 60));
  const plan = Math.round(day.estMinutes ?? 0);
  return plan - rounds > 2 ? t("intervals:setup.planTime", { plan, rounds }) : null;
}

/** Under 18: the line when a longer hard part or rest brought the rounds down on its own. Null when they did not. */
export function roundsDropLine(before: IntervalSetup, after: IntervalSetup): string | null {
  return after.rounds < before.rounds && (after.workSec !== before.workSec || after.restSec !== before.restSec) ? t("intervals:setup.roundsDown", { count: after.rounds }) : null;
}

/** The last setup the member started, read back from the phone: null for anything that is not one. */
export function readSavedSetup(raw: unknown): IntervalSetup | null {
  let v: unknown = raw;
  if (typeof raw === "string") {
    try {
      v = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  const ok = (n: unknown) => typeof n === "number" && Number.isFinite(n);
  if (!ok(r["workSec"]) || !ok(r["restSec"]) || !ok(r["rounds"])) return null;
  // Within the adult limits here; the screen holds it to the member's age (clampSetup) like any other setup.
  return clampSetup({ workSec: r["workSec"] as number, restSec: r["restSec"] as number, rounds: r["rounds"] as number }, 18);
}

// ---------------------------------------------------------------------------------------------------------------- Get ready

/** Seconds of “Get ready” between Start and the first Go. */
export const READY_SEC = 3;

/** The number to show before the first Go: 3, 2, 1, then 0 once it is time to go. */
export function countdownLeft(readyAt: number, now: number): number {
  return Math.max(0, Math.min(READY_SEC, Math.ceil((readyAt - now) / 1000)));
}

/** The line under the countdown: what the first part is. */
export function firstPartLine(s: IntervalSetup): string {
  return t("intervals:ready.first", { length: partLength(s.workSec) });
}

// ---------------------------------------------------------------------------------------------------------------- Where it is

export type IntervalMoment = {
  phase: IntervalPhase;
  /** 1 to rounds. The last round once done. */
  round: number;
  rounds: number;
  /** Whole seconds left in this part, rounded up, so it shows 1 until the change. 0 once done. */
  leftSec: number;
  /** How long this part is, and how far through it, 0 to 1. */
  partSec: number;
  share: number;
  lastRound: boolean;
  /** What comes after this part. */
  next: { phase: IntervalPhase; round: number; sec: number };
};

/** The moment `positionMs` into the session (time running, plus any parts skipped). */
export function intervalAt(s: IntervalSetup, positionMs: number): IntervalMoment {
  const at = Math.max(0, positionMs);
  const work = s.workSec * 1000;
  const rest = s.restSec * 1000;
  const cycle = work + rest;
  const done = (): IntervalMoment => ({ phase: "done", round: s.rounds, rounds: s.rounds, leftSec: 0, partSec: 0, share: 1, lastRound: true, next: { phase: "done", round: s.rounds, sec: 0 } });
  if (s.rounds < 1 || at >= intervalsTotalSec(s) * 1000) return done();
  const index = Math.min(s.rounds - 1, Math.floor(at / cycle));
  const within = at - index * cycle;
  const round = index + 1;
  const lastRound = round === s.rounds;
  if (within < work) {
    const next = lastRound ? { phase: "done" as const, round, sec: 0 } : rest > 0 ? { phase: "rest" as const, round, sec: s.restSec } : { phase: "work" as const, round: round + 1, sec: s.workSec };
    return { phase: "work", round, rounds: s.rounds, leftSec: Math.ceil((work - within) / 1000), partSec: s.workSec, share: within / work, lastRound, next };
  }
  return { phase: "rest", round, rounds: s.rounds, leftSec: Math.ceil((cycle - within) / 1000), partSec: s.restSec, share: (within - work) / rest, lastRound, next: { phase: "work", round: round + 1, sec: s.workSec } };
}

// ---------------------------------------------------------------------------------------------------------------- The clock

export type IntervalSkip = { round: number; phase: "work" | "rest"; ms: number };

export type IntervalRun = {
  startedAt: number;
  pausedMs: number;
  pausedAt: number | null;
  /** Parts skipped: their time moves the session on without being done. */
  skips: IntervalSkip[];
  /** The most running time seen so far. If the phone’s clock is set back, the session carries on from here. */
  seenMs: number;
};

export function startIntervals(now: number): IntervalRun {
  return { startedAt: now, pausedMs: 0, pausedAt: null, skips: [], seenMs: 0 };
}

/** Milliseconds actually spent going, pauses left out. */
export function runningMs(run: IntervalRun, now: number): number {
  const end = run.pausedAt ?? now;
  return Math.max(run.seenMs, end - run.startedAt - run.pausedMs);
}

const skippedMs = (run: IntervalRun) => run.skips.reduce((n, x) => n + x.ms, 0);

/** Where the session is: time going, plus the parts skipped. */
export function positionMs(run: IntervalRun, now: number): number {
  return runningMs(run, now) + skippedMs(run);
}

/**
 * Called on every look at the clock. Remembers the time seen, and when the clock has gone back (set by hand, or a
 * time zone change on a phone that changes the clock itself) moves the start back by as much, so the session neither
 * jumps back nor stalls. A clock moved forward cannot be told from time really passing, and counts.
 */
export function observeIntervals(run: IntervalRun, now: number): IntervalRun {
  const raw = (run.pausedAt ?? now) - run.startedAt - run.pausedMs;
  if (raw < run.seenMs) return run.pausedAt === null ? { ...run, startedAt: run.startedAt - (run.seenMs - raw) } : run;
  return raw === run.seenMs ? run : { ...run, seenMs: raw };
}

export function pauseIntervals(run: IntervalRun, now: number): IntervalRun {
  if (run.pausedAt !== null) return run;
  const seen = observeIntervals(run, now);
  // Paused at the time seen, so a clock set back just before still pauses where the member was.
  return { ...seen, pausedAt: seen.startedAt + seen.pausedMs + seen.seenMs };
}

export function resumeIntervals(run: IntervalRun, now: number): IntervalRun {
  if (run.pausedAt === null) return run;
  // Never less than nothing: a clock set back during the pause adds no time and takes none away.
  const resumed = { ...run, pausedMs: run.pausedMs + Math.max(0, now - run.pausedAt), pausedAt: null };
  return observeIntervals(resumed, now);
}

/** Skips the rest of this part. Skipping a hard part means that round is not counted as done. */
export function skipPart(run: IntervalRun, s: IntervalSetup, now: number): IntervalRun {
  const seen = observeIntervals(run, now);
  const at = positionMs(seen, now);
  const m = intervalAt(s, at);
  if (m.phase === "done") return seen;
  const cycle = (s.workSec + s.restSec) * 1000;
  const partEnd = (m.round - 1) * cycle + (m.phase === "work" ? s.workSec * 1000 : cycle);
  return { ...seen, skips: [...seen.skips, { round: m.round, phase: m.phase, ms: Math.max(0, partEnd - at) }] };
}

/** Skip is offered in every part but the last, so it never ends the session: that goes through Finish early. */
export function canSkip(m: IntervalMoment): boolean {
  return m.phase !== "done" && m.next.phase !== "done";
}

export type FinishQuestion = { run: IntervalRun; wasPaused: boolean };

/**
 * Finish early is tapped: the session pauses at once, so the time the question is open is never counted, and Finish
 * ends it at the tap.
 */
export function askToFinish(run: IntervalRun, now: number): FinishQuestion {
  return { run: pauseIntervals(run, now), wasPaused: run.pausedAt !== null };
}

/** Keep going: carries on from where it was asked, or stays paused if it already was. */
export function keepGoing(q: FinishQuestion, now: number): IntervalRun {
  return q.wasPaused ? q.run : resumeIntervals(q.run, now);
}

export const isRunDone =(s: IntervalSetup, run: IntervalRun, now: number) => intervalAt(s, positionMs(run, now)).phase === "done";

// ---------------------------------------------------------------------------------------------------------------- The summary

export type IntervalSummary = {
  /** Rounds whose hard part was done in full, not skipped. */
  roundsDone: number;
  rounds: number;
  /** Seconds of hard work done. */
  workSec: number;
  /** Seconds spent going, pauses left out. */
  totalSec: number;
  /** Whole minutes to log, at least 1, as the session timer logs them. */
  minutes: number;
};

export function intervalsSummary(s: IntervalSetup, run: IntervalRun, now: number): IntervalSummary {
  const at = Math.min(positionMs(run, now), intervalsTotalSec(s) * 1000);
  const cycle = (s.workSec + s.restSec) * 1000;
  const work = s.workSec * 1000;
  let workMs = 0;
  let roundsDone = 0;
  for (let i = 0; i < s.rounds; i++) {
    const from = i * cycle;
    const skipped = run.skips.filter((x) => x.round === i + 1 && x.phase === "work").reduce((n, x) => n + x.ms, 0);
    workMs += Math.max(0, Math.min(work, at - from) - skipped);
    if (at >= from + work && skipped === 0) roundsDone++;
  }
  // Never more than the session itself, less what was skipped: time in the background after the end (or a clock set
  // forward) is not logged.
  const totalSec = Math.floor(Math.min(runningMs(run, now), Math.max(0, intervalsTotalSec(s) * 1000 - skippedMs(run))) / 1000);
  return { roundsDone, rounds: s.rounds, workSec: Math.floor(workMs / 1000), totalSec, minutes: timerMinutes(totalSec) };
}

// ---------------------------------------------------------------------------------------------------------------- Words

/** “1 min 30 sec”, “45 sec”, “2 min”: how a part’s length is shown. */
export function partLength(sec: number): string {
  const m = Math.floor(sec / 60);
  const r = Math.round(sec % 60);
  if (m && r) return t("intervals:length.minSec", { min: m, sec: r });
  return m ? t("intervals:length.min", { min: m }) : t("intervals:length.sec", { sec: r });
}

/** The word on screen for each part, shown with its colour, never colour alone. */
export function phaseWord(phase: IntervalPhase): string {
  return t(`intervals:phase.${phase}`);
}

/** One line under the word: what to do now. Hard, never “all out” or “max”, for every age. */
export function phaseLine(phase: IntervalPhase): string {
  return t(`intervals:phaseLine.${phase}`);
}

/** The line under “Paused”: which part it was paused in, and nothing to do until Resume. */
export function pausedLine(phase: IntervalPhase): string {
  return t(`intervals:pausedLine.${phase === "rest" ? "rest" : "work"}`);
}

/** The last seconds of a part, counted down on screen before the switch. */
export const SOON_SEC = 3;

/**
 * “Next: rest 30 sec”, “Next: round 4, 1 min hard”, “Then you’re done.”, and in the last 3 seconds of a part “Rest in
 * 3” or “Go in 2”, so a glance shows the switch coming.
 */
export function nextLine(m: IntervalMoment): string {
  if (m.next.phase === "done") return t("intervals:next.finish");
  if (m.phase !== "done" && m.leftSec > 0 && m.leftSec <= SOON_SEC) return t("intervals:next.soon", { part: phaseWord(m.next.phase), seconds: m.leftSec });
  if (m.next.phase === "rest") return t("intervals:next.rest", { length: partLength(m.next.sec) });
  return t("intervals:next.work", { round: m.next.round, length: partLength(m.next.sec) });
}

/** “Round 3 of 8”, or “Last round”. */
export function roundLine(m: IntervalMoment): string {
  return m.lastRound && m.rounds > 1 ? t("intervals:round.last") : t("intervals:round.nOfN", { round: m.round, rounds: m.rounds });
}

/** Where a moment is as a count of parts: round 1’s hard part is 0, its rest 1, round 2’s hard part 2, and so on. */
function partIndex(m: IntervalMoment): number {
  if (m.phase === "done") return m.rounds * 2 - 1;
  return (m.round - 1) * 2 + (m.phase === "rest" ? 1 : 0);
}

/** How many parts went by between two looks: 0 or 1 on a normal tick, more after the background or a locked phone. */
export function partsPassed(before: IntervalMoment | null, after: IntervalMoment): number {
  return before ? Math.max(0, partIndex(after) - partIndex(before)) : 0;
}

/**
 * The line after coming back to more than one switch missed: where the timer is now. Null for 0 or 1 (the change
 * itself says that one), and once the session is done (the finish screen says that).
 */
export function awayLine(passed: number, now: IntervalMoment): string | null {
  if (passed < 2 || now.phase === "done") return null;
  return now.lastRound && now.rounds > 1 ? t("intervals:run.awayLast") : t("intervals:run.away", { round: now.round });
}

/** “About 12 minutes in all.” for the setup. */
export function setupLine(s: IntervalSetup): string {
  return t("intervals:setup.total", { count: Math.max(1, Math.round(intervalsTotalSec(s) / 60)) });
}

// ---------------------------------------------------------------------------------------------------------------- Cues

export type IntervalCueKind = "work" | "rest" | "done";
export type IntervalCue = { kind: IntervalCueKind; text: string };

/**
 * What to say when the part changes, once: never on a tick. Null when nothing changed. Several changes at once (the
 * app was in the background) say only where it is now. The done cue counts the rounds done in full, when given.
 */
export function intervalCue(before: IntervalMoment | null, after: IntervalMoment, roundsDone?: number): IntervalCue | null {
  if (before && before.phase === after.phase && before.round === after.round) return null;
  if (after.phase === "done") return { kind: "done", text: t("intervals:cue.done", { count: roundsDone ?? after.rounds }) };
  const length = spokenDuration(after.partSec);
  if (after.phase === "rest") return { kind: "rest", text: t("intervals:cue.rest", { length }) };
  return { kind: "work", text: after.lastRound && after.rounds > 1 ? t("intervals:cue.lastRound", { length }) : t("intervals:cue.work", { round: after.round, rounds: after.rounds, length }) };
}

/**
 * Whether the cues are spoken aloud. Nothing new makes a noise by default: the voice needs both the spoken splits
 * switch (Appearance and the run screen) and sounds (Display and sound), which is off until the member turns it on.
 * Haptics and the screen reader follow their own settings.
 */
export function intervalVoiceOn(switches: { spokenSplits: boolean; sounds: boolean }): boolean {
  return switches.spokenSplits && switches.sounds;
}

// ---------------------------------------------------------------------------------------------------------------- Heart rate

/** Zone floors as a share of maximum heart rate. Under 50% is below zone 1. */
export const ZONE_FLOORS = [0.5, 0.6, 0.7, 0.8, 0.9] as const;
export type Zone = 1 | 2 | 3 | 4 | 5;
export const ZONES: readonly Zone[] = [1, 2, 3, 4, 5];

/** A maximum the member set (from 120 to 230), or the common estimate of 220 less age. */
export function maxHeartRate(age: number, setMax?: number | null): number {
  if (setMax && setMax >= 120 && setMax <= 230) return Math.round(setMax);
  return 220 - Math.min(90, Math.max(10, Math.round(age)));
}

/** The zone a heart rate is in, 1 to 5, or 0 below zone 1 (and for no reading). */
export function zoneFor(bpm: number, maxHr: number): Zone | 0 {
  if (!(bpm > 0) || !(maxHr > 0)) return 0;
  const share = bpm / maxHr;
  for (let z = 5; z >= 1; z--) if (share >= ZONE_FLOORS[z - 1]!) return z as Zone;
  return 0;
}

/** A gap between readings longer than this is not counted: the watch lost contact. */
export const ZONE_GAP_MS = 30_000;

/** Seconds in each zone, 1 to 5, from readings in time order. Each reading counts until the next. */
export function timeInZones(samples: ReadonlyArray<{ at: number; bpm: number }>, maxHr: number): number[] {
  const out = [0, 0, 0, 0, 0];
  for (let i = 0; i + 1 < samples.length; i++) {
    const gap = samples[i + 1]!.at - samples[i]!.at;
    const z = zoneFor(samples[i]!.bpm, maxHr);
    if (z && gap > 0 && gap <= ZONE_GAP_MS) out[z - 1]! += gap / 1000;
  }
  return out.map((s) => Math.round(s));
}

/** Zones to aim for in a part, for a live heart rate. Under 18 the hard part aims below the top zone. */
export function targetZones(phase: "work" | "rest", age: number): Zone[] {
  if (phase === "rest") return [1, 2];
  return adult(age) ? [4, 5] : [3, 4];
}

/** What a live watch feed may show: heart rate and steps for everyone, energy burned only from 18. */
export function liveFields(age: number): Array<"heartRate" | "steps" | "calories"> {
  return adult(age) ? ["heartRate", "steps", "calories"] : ["heartRate", "steps"];
}

export type ZoneRow = { zone: Zone; name: string; line: string; minutes: number; share: number };

/**
 * Time in each zone, as the finish screen and a past session show it: only zones with time in them, with a plain
 * name and one line of what it feels like. Describes, never judges. Null when there is no heart rate data, so
 * nothing is shown at all.
 */
export function zoneRows(cardio: { heartRateZones: readonly number[] } | null | undefined): ZoneRow[] | null {
  const minutes = ZONES.map((z) => Math.max(0, Math.round(cardio?.heartRateZones[z - 1] ?? 0)));
  const total = minutes.reduce((n, m) => n + m, 0);
  if (!total) return null;
  return ZONES.map((zone, i) => ({ zone, name: t(`intervals:zones.name.${zone}`), line: t(`intervals:zones.line.${zone}`), minutes: minutes[i]!, share: minutes[i]! / total })).filter((r) => r.minutes > 0);
}
