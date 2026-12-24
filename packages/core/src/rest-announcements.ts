// What a screen reader says about the rest timer, and when. Pure: the logger takes a snapshot of the rest each second
// (restSnapshot), compares it with the one before (restCue), and speaks the line it gets back, if any.
//
// The moments, and only these (never every second, never every minute):
// - Rest starts, when a set is ticked: “Set 2 done. Rest 1 minute 30 seconds.”
// - -15 s or +15 s: “Rest 1 minute 15 seconds left.”, said once the taps settle (scheduleCue).
// - Skip: “Rest skipped.”
// - 10 seconds left, only for rests of 30 seconds or more: “10 seconds left.”
// - Rest over: “Rest over. Next: set 3.” (with the exercise name when the next set is on another exercise), or
//   “Rest over. All sets done.” when every set is done.
// Start set and unticking say nothing here: the member pressed the button and heard it.
import { t } from "./i18n.ts";
import { spokenDuration } from "./run-cues.ts";
import { findSet, focused, nextIncompleteFocus, restRemainingSec, type LiveExercise, type LiveWorkout } from "./workout-session.ts";
import { isMinutesCardio } from "./cardio-entry.ts";

/** The 10 seconds cue is only for rests at least this long: in a short rest it would talk over the start. */
export const TEN_SECOND_CUE_MIN_REST_SEC = 30;
export const TEN_SECOND_CUE_AT_SEC = 10;
/** After -15 s or +15 s, wait this long for another tap, so only the final time is said. */
export const ADJUST_SETTLE_MS = 700;

/** A set, as it is spoken: its working-set number, or a warm-up. `key` is the exercise’s, to tell a change of exercise. */
export type SpokenSet = { setId: string; key: string; exercise: string; set: number | "warmup"; /** A block of minutes: one on its own, or one of several rounds. Never a set. */ block?: "one" | "round" };

export type RestSnapshot = {
  /** The countdown that is running, or null. */
  rest: { afterSetId: string; startedAt: number; endsAt: number; left: number; total: number; done: SpokenSet | null } | null;
  /** The last tick, once its countdown has gone: skipped or not. Null after Start set or an untick. */
  after: { setId: string; skipped: boolean } | null;
  /** The next set not done, or null only when every set is done. */
  next: SpokenSet | null;
};

export type RestCueKind = "start" | "left" | "tenSeconds" | "skipped" | "over";
export type RestCue = { kind: RestCueKind; text: string; /** The set to move screen reader focus to, when the rest bar goes. */ focusSetId: string | null };

/** “3” for the third working set; warm-ups are not counted, as the logger shows them. */
function spokenSet(e: LiveExercise, index: number): SpokenSet {
  const s = e.sets[index]!;
  const base = { setId: s.id, key: e.key, exercise: e.name };
  if (s.setType === "warmup") return { ...base, set: "warmup" };
  const set = e.sets.slice(0, index + 1).filter((x) => x.setType !== "warmup").length;
  if (!isMinutesCardio(e.exerciseId)) return { ...base, set };
  return { ...base, set, block: e.sets.filter((x) => x.setType !== "warmup").length > 1 ? "round" : "one" };
}

/**
 * The next set to do. Usually the focused one, but focus can sit on a done set during a rest (the member opened a
 * done set to check it, or a done exercise): then the next set not done after it. Null only when every set is done.
 */
function nextSet(w: LiveWorkout): SpokenSet | null {
  const f = focused(w);
  if (!f.exercise) return null;
  if (f.set && !f.set.done) return spokenSet(f.exercise, f.setIdx);
  const n = nextIncompleteFocus(w.exercises, f.exIdx, f.setIdx);
  const e = w.exercises[n.exIdx];
  const s = e?.sets[n.setIdx];
  return e && s && !s.done ? spokenSet(e, n.setIdx) : null;
}

/** The rest as it stands at `now`, for restCue. */
export function restSnapshot(w: LiveWorkout, now: number): RestSnapshot {
  let rest: RestSnapshot["rest"] = null;
  if (w.rest) {
    const found = findSet(w, w.rest.afterSetId);
    rest = {
      afterSetId: w.rest.afterSetId,
      startedAt: w.rest.startedAt,
      endsAt: w.rest.endsAt,
      left: restRemainingSec(w, now),
      total: w.rest.totalSec,
      done: found ? spokenSet(found.exercise, found.setIdx) : null,
    };
  }
  const after = w.restFrom ? { setId: w.restFrom.setId, skipped: w.restFrom.endedAt !== undefined } : null;
  return { rest, after, next: nextSet(w) };
}

/** Rest in words: “1 minute 30 seconds”, “45 seconds”. Never “1:30”, which is read as “one thirty”. */
export function restDurationWords(sec: number): string {
  return spokenDuration(sec);
}

function doneLine(done: SpokenSet | null, total: number): string {
  const duration = restDurationWords(total);
  if (done === null) return t("screens:logger.restSpoken.started", { duration });
  if (done.set === "warmup") return t("screens:logger.restSpoken.startedWarmUp", { duration });
  if (done.block === "one") return t("screens:logger.restSpoken.startedBlock", { exercise: done.exercise, duration });
  if (done.block === "round") return t("screens:logger.restSpoken.startedRound", { n: done.set, duration });
  return t("screens:logger.restSpoken.startedSet", { n: done.set, duration });
}

/** The exercise is named only when it changes: most rests are between sets of the same one. */
function overLine(done: SpokenSet | null, next: SpokenSet | null): string {
  if (next === null) return done?.block ? t("screens:logger.restSpoken.overAllDoneTime") : t("screens:logger.restSpoken.overAllDone");
  const same = done !== null && done.key === next.key;
  if (next.block === "one") return t("screens:logger.restSpoken.overNextBlock", { exercise: next.exercise });
  if (next.block === "round") return same ? t("screens:logger.restSpoken.overNextRoundSame", { n: next.set }) : t("screens:logger.restSpoken.overNextRound", { exercise: next.exercise, n: next.set });
  if (next.set === "warmup") return same ? t("screens:logger.restSpoken.overNextWarmUpSame") : t("screens:logger.restSpoken.overNextWarmUp", { exercise: next.exercise });
  return same ? t("screens:logger.restSpoken.overNextSame", { n: next.set }) : t("screens:logger.restSpoken.overNext", { exercise: next.exercise, n: next.set });
}

const cue = (kind: RestCueKind, text: string, focusSetId: string | null = null): RestCue => ({ kind, text, focusSetId });

/**
 * The one cue for the change from `prev` to `cur`, or null for nothing. `prev` null (the logger has just opened) says
 * nothing: the member did not just do anything, and a rest already running is on screen.
 */
export function restCue(prev: RestSnapshot | null, cur: RestSnapshot): RestCue | null {
  if (prev === null) return null;
  const before = prev.rest;
  const now = cur.rest;
  if (now) {
    const same = before !== null && before.afterSetId === now.afterSetId && before.startedAt === now.startedAt;
    if (!same) return cue("start", doneLine(now.done, now.total));
    if (before.endsAt !== now.endsAt) return cue("left", t("screens:logger.restSpoken.left", { duration: restDurationWords(now.left) }));
    const crossed = before.left > TEN_SECOND_CUE_AT_SEC && now.left <= TEN_SECOND_CUE_AT_SEC && now.left > 0;
    if (crossed && now.total >= TEN_SECOND_CUE_MIN_REST_SEC) return cue("tenSeconds", t("screens:logger.restSpoken.tenSeconds"));
    return null;
  }
  // The countdown has gone. Only its own end speaks: Start set and an untick clear `after`, and ticking another set
  // with auto rest off moves `after` to that set. Both say nothing.
  if (!before || !cur.after || cur.after.setId !== before.afterSetId) return null;
  const focusSetId = cur.next?.setId ?? null;
  return cur.after.skipped ? cue("skipped", t("screens:logger.restSpoken.skipped"), focusSetId) : cue("over", overLine(before.done, cur.next), focusSetId);
}

/** restCue’s words only. */
export function restAnnouncement(prev: RestSnapshot | null, cur: RestSnapshot): string | null {
  return restCue(prev, cur)?.text ?? null;
}

/** A “left” line waiting for the -15 s / +15 s taps to settle. */
export type PendingCue = { cue: RestCue; dueAt: number };
export type CueStep = { say: RestCue | null; pending: PendingCue | null };

/**
 * A new cue arrives at `now`. A “left” line waits ADJUST_SETTLE_MS and is replaced by the next tap, so quick taps say
 * only the final time. Any other cue is said at once and drops a waiting “left” line, which is out of date by then.
 */
export function scheduleCue(_pending: PendingCue | null, next: RestCue, now: number): CueStep {
  if (next.kind === "left") return { say: null, pending: { cue: next, dueAt: now + ADJUST_SETTLE_MS } };
  return { say: next, pending: null };
}

/**
 * A waiting “left” line is dropped once its rest has gone (Start set, an untick), even when that change has no cue of
 * its own, so it is never said after the rest. Check it on every change, before anything else.
 */
export function keepPending(pending: PendingCue | null, cur: RestSnapshot): PendingCue | null {
  return pending && cur.rest ? pending : null;
}

/** The waiting line, once it is due. */
export function settleCue(pending: PendingCue | null, now: number): CueStep {
  if (pending && now >= pending.dueAt) return { say: pending.cue, pending: null };
  return { say: null, pending };
}

/**
 * Where screen reader focus goes when a cue is said: the next set, when the rest bar has just gone (skipped or over),
 * so a member whose focus was on the clock or Skip is not dropped at the top of the screen. Only with a screen reader
 * on, and never while they are typing in a field.
 */
export function focusAfterCue(c: RestCue, opts: { screenReader: boolean; typing: boolean }): string | null {
  if (!opts.screenReader || opts.typing) return null;
  return c.kind === "skipped" || c.kind === "over" ? c.focusSetId : null;
}

/**
 * The rest alert’s words, for a phone in a pocket: “Next: Barbell bench press. Tap Start set when you go.” A block of
 * minutes starts with Start, never Start set.
 */
export function restAlertBody(next: { name: string; exerciseId: string } | null): string {
  if (!next) return t("screens:lib.restTimer.timeForYourNextSet");
  return isMinutesCardio(next.exerciseId) ? t("screens:lib.restTimer.nextTapStartWhen", { nextUp: next.name }) : t("screens:lib.restTimer.nextTapStartSetWhen", { nextUp: next.name });
}

/** The rest clock, read when the member moves to it: “Rest, 1 minute 5 seconds left”. */
export function restClockLabel(left: number): string {
  return t("screens:logger.restSpoken.clock", { duration: restDurationWords(left) });
}
