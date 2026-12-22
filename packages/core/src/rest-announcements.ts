// What a screen reader says about the rest timer, and when. Pure: the logger takes a snapshot of the rest each second
// (restSnapshot), compares it with the one before (restAnnouncement), and speaks the line it gets back, if any.
//
// The moments, and only these (never every second, never every minute):
// - Rest starts, when a set is ticked: “Set 2 done. Rest 1 minute 30 seconds.”
// - -15 s or +15 s: “Rest 1 minute 15 seconds left.”
// - Skip: “Rest skipped.”
// - 10 seconds left, only for rests of 30 seconds or more: “10 seconds.”
// - Rest over: “Rest over. Next: Bench press, set 3.”
// Start set and unticking say nothing here: the member pressed the button and heard it.
import { t } from "./i18n.ts";
import { spokenDuration } from "./run-cues.ts";
import { findSet, focused, restRemainingSec, type LiveExercise, type LiveWorkout } from "./workout-session.ts";

/** The 10 seconds cue is only for rests at least this long: in a short rest it would talk over the start. */
export const TEN_SECOND_CUE_MIN_REST_SEC = 30;
export const TEN_SECOND_CUE_AT_SEC = 10;

/** A set, as it is spoken: its working-set number, or a warm-up. */
export type SpokenSet = { exercise: string; set: number | "warmup" };

export type RestSnapshot = {
  /** The countdown that is running, or null. */
  rest: { afterSetId: string; startedAt: number; endsAt: number; left: number; total: number; done: SpokenSet | null } | null;
  /** The last tick, once its countdown has gone: skipped or not. Null after Start set or an untick. */
  after: { setId: string; skipped: boolean } | null;
  /** The next set not done, or null when every set is done. */
  next: SpokenSet | null;
};

/** “3” for the third working set; warm-ups are not counted, as the logger shows them. */
function spokenSet(e: LiveExercise, index: number): SpokenSet {
  const s = e.sets[index]!;
  if (s.setType === "warmup") return { exercise: e.name, set: "warmup" };
  return { exercise: e.name, set: e.sets.slice(0, index + 1).filter((x) => x.setType !== "warmup").length };
}

/** The rest as it stands at `now`, for restAnnouncement. */
export function restSnapshot(w: LiveWorkout, now: number): RestSnapshot {
  const f = focused(w);
  const next = f.exercise && f.set && !f.set.done ? spokenSet(f.exercise, f.setIdx) : null;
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
  return { rest, after, next };
}

/** Rest in words: “1 minute 30 seconds”, “45 seconds”. Never “1:30”, which is read as “one thirty”. */
export function restDurationWords(sec: number): string {
  return spokenDuration(sec);
}

function doneLine(done: SpokenSet | null, total: number): string {
  const duration = restDurationWords(total);
  if (done === null) return t("screens:logger.restSpoken.started", { duration });
  if (done.set === "warmup") return t("screens:logger.restSpoken.startedWarmUp", { duration });
  return t("screens:logger.restSpoken.startedSet", { n: done.set, duration });
}

function overLine(next: SpokenSet | null): string {
  if (next === null) return t("screens:logger.restSpoken.overNoSetsLeft");
  if (next.set === "warmup") return t("screens:logger.restSpoken.overNextWarmUp", { exercise: next.exercise });
  return t("screens:logger.restSpoken.overNext", { exercise: next.exercise, n: next.set });
}

/**
 * The one line to speak for the change from `prev` to `cur`, or null for nothing. `prev` null (the logger has just
 * opened) says nothing: the member did not just do anything, and a rest already running is on screen.
 */
export function restAnnouncement(prev: RestSnapshot | null, cur: RestSnapshot): string | null {
  if (prev === null) return null;
  const before = prev.rest;
  const now = cur.rest;
  if (now) {
    const same = before !== null && before.afterSetId === now.afterSetId && before.startedAt === now.startedAt;
    if (!same) return doneLine(now.done, now.total);
    if (before.endsAt !== now.endsAt) return t("screens:logger.restSpoken.left", { duration: restDurationWords(now.left) });
    const crossed = before.left > TEN_SECOND_CUE_AT_SEC && now.left <= TEN_SECOND_CUE_AT_SEC && now.left > 0;
    if (crossed && now.total >= TEN_SECOND_CUE_MIN_REST_SEC) return t("screens:logger.restSpoken.tenSeconds");
    return null;
  }
  // The countdown has gone. Only its own end speaks: Start set and an untick clear `after`, and say nothing.
  if (!before || !cur.after || cur.after.setId !== before.afterSetId) return null;
  return cur.after.skipped ? t("screens:logger.restSpoken.skipped") : overLine(cur.next);
}

/** The rest clock, read when the member moves to it: “Rest, 1 minute 5 seconds left”. */
export function restClockLabel(left: number): string {
  return t("screens:logger.restSpoken.clock", { duration: restDurationWords(left) });
}
