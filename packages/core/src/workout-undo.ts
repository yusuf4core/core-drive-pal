// Undo for a workout logged from + Log (Log activity, Log a session, Describe a workout). Pure.
//
// Removing a workout runs game-sync again, so its XP and the streak day it kept go. Badges and streak milestones
// already earned stay (game-sync keeps held badges), as for any removed log.

import { t } from "./i18n.ts";

/**
 * What is said once Undo is tapped (read out by VoiceOver and TalkBack; nothing new on screen), and if the removal
 * fails (a toast). One workout is named; several are counted.
 */
export function workoutUndoLines(titles: readonly string[]): { removed: string; failed: string } {
  const count = titles.length;
  return {
    removed: t("common:workoutUndo.removed", { count, name: titles[0] ?? "" }),
    failed: t("common:workoutUndo.failed", { count }),
  };
}

/** A workout just logged, as far as Undo needs to know. */
export type LoggedWorkout = { feedback: boolean; shared: boolean; imported: boolean; together: boolean };

/** Undo only for a workout nothing else points at: no feedback, not shared, not imported, not trained together. */
export function offersWorkoutUndo(w: LoggedWorkout): boolean {
  return !w.feedback && !w.shared && !w.imported && !w.together;
}

type WithId = { id: string };

/**
 * A cached workout list without one workout, whatever its shape: a plain list, `{ workouts }`, or pages of either
 * (an infinite query). Anything else is returned as it is. Used so an undone workout leaves Today, Train and Train
 * history at once, not when the delete reaches the server.
 *
 * The server's count (`total`, on Train history's first page) goes down by one with it, as the finish put it up by
 * one (upsertIntoPages in history-pages.ts). So History never says one more workout than it shows, and the next read
 * of the most recent workouts finds the count it expects and keeps the pages the member has scrolled through.
 */
export function withoutWorkout<T>(data: T, id: string): T {
  if (Array.isArray(data)) return (data.some((w) => isWithId(w) && w.id === id) ? data.filter((w) => !(isWithId(w) && w.id === id)) : data) as T;
  if (data && typeof data === "object") {
    const o = data as Record<string, unknown>;
    if (Array.isArray(o["pages"])) {
      const old = o["pages"] as unknown[];
      const pages = old.map((p) => withoutWorkout(p, id));
      if (pages.every((p, i) => p === old[i])) return data;
      // The first page holds the count. A workout on a later page (whose count is null) brings it down too.
      const first = old[0] as Record<string, unknown> | undefined;
      if (pages[0] === first && first && typeof first === "object" && "total" in first) pages[0] = { ...first, total: countDown(first["total"]) };
      return { ...o, pages } as T;
    }
    if (Array.isArray(o["workouts"])) {
      const workouts = withoutWorkout(o["workouts"], id);
      if (workouts === o["workouts"]) return data;
      return { ...o, workouts, ...("total" in o ? { total: countDown(o["total"]) } : {}) } as T;
    }
  }
  return data;
}

/** A count one lower, never below 0. Anything but a number (null: not known) is left as it is. */
function countDown(total: unknown): unknown {
  return typeof total === "number" ? Math.max(0, total - 1) : total;
}

function isWithId(x: unknown): x is WithId {
  return !!x && typeof x === "object" && typeof (x as WithId).id === "string";
}
