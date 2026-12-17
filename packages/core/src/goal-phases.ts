// Goal plans: the timing. An event date is worked back into base, build, peak and taper weeks (Monday to Sunday).
// The taper is pinned to the event. When a week is missed the plan repeats it, and the lost week comes off the
// longest phase still ahead. Pure: dates are YYYY-MM-DD, today is passed in.
import { t, formatDate } from "./i18n.ts";

export const PHASES = ["base", "build", "peak", "taper"] as const;
export type Phase = (typeof PHASES)[number];
export const PHASE_LABELS: Record<Phase, string> = {
  get base() { return t("plan:goalPhases.phases.base"); },
  get build() { return t("plan:goalPhases.phases.build"); },
  get peak() { return t("plan:goalPhases.phases.peak"); },
  get taper() { return t("plan:goalPhases.phases.taper"); },
};

export const MIN_EVENT_DAYS = 14;
export const MAX_EVENT_DAYS = 364;
/** A week counts as missed when less than this share of its sessions was done. */
export const WEEK_DONE_SHARE = 0.5;
const MAX_BUILD_WEEKS = 8;
/** Lighter week after this many full weeks in a row, in base and build. */
const LIGHT_AFTER = 3;

// ---------------------------------------------------------------- Dates

const DAY = 86_400_000;
const toUtc = (date: string): number => {
  const [y = 1970, m = 1, d = 1] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
export function isDate(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(toUtc(date)).toISOString().slice(0, 10) === date;
}
export function addDays(date: string, n: number): string {
  return new Date(toUtc(date) + n * DAY).toISOString().slice(0, 10);
}
export function daysFrom(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY);
}
/** 1 for Monday to 7 for Sunday. */
export function weekdayOfDate(date: string): number {
  return new Date(toUtc(date)).getUTCDay() || 7;
}
export function mondayOf(date: string): string {
  return addDays(date, 1 - weekdayOfDate(date));
}
/** "8 Feb". */
export function shortDate(date: string): string {
  return formatDate(new Date(toUtc(date)), { day: "numeric", month: "short", timeZone: "UTC" });
}

/** Why an event date cannot be used, or null when it can. */
export function eventDateError(date: string, today: string): string | null {
  if (!isDate(date)) return t("plan:goalPhases.enterAFullDate");
  const days = daysFrom(today, date);
  if (days < MIN_EVENT_DAYS) return t("plan:goalPhases.pickADateAtLeast");
  if (days > MAX_EVENT_DAYS) return t("plan:goalPhases.pickADateWithinA");
  return null;
}

// ---------------------------------------------------------------- Phases

/** Weeks in each phase, for a plan of this many calendar weeks with the event in the last. */
export function splitPhases(weeks: number): Record<Phase, number> {
  const n = Math.max(1, Math.floor(weeks));
  const taper = n >= 10 ? 2 : 1;
  const peak = n >= 16 ? 3 : n >= 7 ? 2 : n >= 3 ? 1 : 0;
  const rest = n - taper - peak;
  const base = n >= 4 ? Math.max(Math.floor(rest / 2), rest - MAX_BUILD_WEEKS) : 0;
  return { base, build: rest - base, peak, taper };
}

/** Calendar weeks from the plan's first week to the event's, both counted. */
export function planWeeks(startDate: string, eventDate: string): number {
  return Math.max(1, daysFrom(mondayOf(startDate), mondayOf(eventDate)) / 7 + 1);
}

/** The Saturday that makes a plan begun today this many weeks long, counting this one. */
export function eventIn(weeks: number, today: string): string {
  return addDays(mondayOf(today), (weeks - 1) * 7 + 5);
}

/** A past week: how many sessions were planned and how many were done. */
export type WeekRecord = { planned: number; done: number };

export function weekMissed(r: WeekRecord): boolean {
  return r.planned > 0 && r.done < r.planned * WEEK_DONE_SHARE;
}

export type PlanWeek = {
  /** 1 is the plan's first week. */
  week: number;
  monday: string;
  phase: Phase;
  /** Weeks of this phase already trained. Sessions grow with it. */
  step: number;
  /** A planned lighter week. */
  light: boolean;
  /** Weeks missed in a row just before this one. */
  missedBefore: number;
  /** Share of the normal volume. */
  volume: number;
  /** Only for past weeks. */
  missed: boolean;
};

function volumeFor(phase: Phase, weeksLeft: number, light: boolean, missedBefore: number): number {
  if (phase === "taper") return weeksLeft >= 1 ? 0.7 : 0.5;
  if (missedBefore >= 2) return 0.7;
  if (missedBefore === 1) return 0.85;
  if (light) return 0.65;
  return phase === "peak" ? 0.9 : 1;
}

/**
 * Every week of the plan. `past` holds the finished weeks in order: the week after them is the current one, and the
 * weeks ahead are laid out as if none will be missed.
 */
export function layOutWeeks(startDate: string, eventDate: string, past: readonly WeekRecord[] = []): PlanWeek[] {
  const total = planWeeks(startDate, eventDate);
  const split = splitPhases(total);
  const training = total - split.taper;
  const need = { base: split.base, build: split.build, peak: split.peak };
  const done = { base: 0, build: 0, peak: 0, taper: 0 };
  const first = mondayOf(startDate);
  const out: PlanWeek[] = [];
  let missedRun = 0;
  let fullRun = 0;

  for (let week = 1; week <= total; week++) {
    const record = past[week - 1];
    const missed = record !== undefined && weekMissed(record);
    let phase: Phase = "taper";
    if (week <= training) {
      const left = training - week + 1;
      // Fewer weeks left than work left: take it off the longest phase, keeping a week of build and of peak.
      while (need.base + need.build + need.peak > left) {
        const spare = (["base", "build", "peak"] as const)
          .filter((p) => need[p] > (p === "base" || done[p] > 0 ? 0 : 1))
          .sort((a, b) => need[b] - need[a])[0];
        const drop = spare ?? (need.base > 0 ? "base" : need.build > 0 ? "build" : "peak");
        need[drop]--;
      }
      phase = need.base > 0 ? "base" : need.build > 0 ? "build" : "peak";
    }
    const light = (phase === "base" || phase === "build") && missedRun === 0 && fullRun >= LIGHT_AFTER && training >= 5;
    out.push({
      week,
      monday: addDays(first, (week - 1) * 7),
      phase,
      step: done[phase],
      light,
      missedBefore: missedRun,
      volume: volumeFor(phase, total - week, light, missedRun),
      missed,
    });
    if (missed) {
      missedRun++;
      fullRun = 0;
    } else {
      missedRun = 0;
      fullRun = light ? 0 : fullRun + 1;
      done[phase]++;
      if (phase !== "taper") need[phase]--;
    }
  }
  return out;
}

/** `left` is how many of its weeks are still to be trained, counting this one. */
export type PhaseBlock = { phase: Phase; weeks: number; left: number; from: string; to: string };

/** The weeks as blocks: "Base, 3 weeks from 14 Dec". `now` is the week the plan is in; past the last, none are left. */
export function phaseBlocks(weeks: readonly PlanWeek[], eventDate: string, now = 1): PhaseBlock[] {
  const out: PhaseBlock[] = [];
  for (const w of weeks) {
    const last = out.at(-1);
    const to = addDays(w.monday, 6) > eventDate ? eventDate : addDays(w.monday, 6);
    if (last && last.phase === w.phase) {
      last.weeks++;
      if (w.week >= now) last.left++;
      last.to = to;
    } else out.push({ phase: w.phase, weeks: 1, left: w.week >= now ? 1 : 0, from: w.monday, to });
  }
  return out;
}

export function weeksText(n: number): string {
  return t("plan:goalPhases.week", { count: n });
}

/**
 * "Build, 6 weeks to go", "Taper, event week". The weeks count this one, so they are the weeks left in the phase bar.
 */
export function phaseLine(phase: Phase, weeksToGo: number): string {
  return weeksToGo <= 1 ? t("plan:goalPhases.phaseEventWeek", { phase: PHASE_LABELS[phase] }) : t("plan:goalPhases.phaseToGo", { phase: PHASE_LABELS[phase], weeksText: weeksText(weeksToGo) });
}

/** What changed after missed weeks, in plain words. Null when last week went to plan. */
export function adjustmentText(weeks: readonly PlanWeek[], current: PlanWeek, eventDate: string): string | null {
  const missed = current.missedBefore;
  if (missed === 0) return null;
  const opener = t("plan:goalPhases.youMissedMostOfLast", { count: missed, weeksText: weeksText(missed) });
  if (current.phase === "taper") return t("plan:goalPhases.yourEventIsCloseSo", { opener });
  const now = t("plan:goalPhases.thisOnePicksUpWhere", { count: missed });
  const planned = splitPhases(weeks.length);
  const changed = (["base", "build", "peak"] as const)
    // The same counts as the phase bar, missed weeks included.
    .map((p) => ({ p, was: planned[p], is: weeks.filter((w) => w.phase === p).length }))
    .filter((x) => x.is !== x.was);
  const moved = changed.map((x) => t("plan:goalPhases.isNowNot", { value: PHASE_LABELS[x.p], weeksText: weeksText(x.is), was: x.was })).join(" ");
  const taper = weeks.find((w) => w.phase === "taper");
  return [opener, now, moved, taper ? t("plan:goalPhases.yourTaperStillStarts", { shortDate: shortDate(taper.monday) }) : t("plan:goalPhases.yourEventIsStill", { shortDate: shortDate(eventDate) })].filter(Boolean).join(" ");
}
