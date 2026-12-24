// What a workout Undo does to the workouts held on the phone. Kept apart from data/undo-workout.ts, with no React
// Native, so tests/undo-workout-cache.test.ts can drive it with a real QueryClient (as history-refresh.test.ts does).
//
// Workouts are held in three places: Today and Train (`[uid, "workouts"]`), the most recent 200 that every rule reads
// (Recent), and Train > History in pages (lib/history-refresh.ts).
import type { QueryClient } from "@tanstack/react-query";
import { historyQueryKey } from "@4core/core/history-pages";
import { withoutWorkout } from "@4core/core/workout-undo";
import { recentHistoryKey } from "./history-refresh";

/**
 * Takes an undone workout out of all three at once, offline too, before the delete reaches the server. The History
 * list's count goes down with it (withoutWorkout in core). A read of the list on its way (the member scrolling) is
 * waited for, never cancelled, as mergeIntoList does: cancelling would drop the page, and one landing later would
 * put the workout back.
 */
export async function removeFromWorkoutCaches(client: QueryClient, uid: string, id: string): Promise<void> {
  const drop = (old: unknown) => withoutWorkout(old, id);
  await client.cancelQueries({ queryKey: [uid, "workouts"] });
  for (const [key] of client.getQueriesData({ queryKey: [uid, "workouts"] })) client.setQueryData(key, drop);
  await client.cancelQueries({ queryKey: recentHistoryKey(uid), exact: true });
  client.setQueryData(recentHistoryKey(uid), drop);
  const list = client.getQueryCache().find({ queryKey: historyQueryKey(uid), exact: true });
  if (list?.promise) await list.promise.catch(() => undefined);
  client.setQueryData(historyQueryKey(uid), drop);
}

/**
 * Once the delete has landed or failed: Today and Train, and Recent, are read again. Each read of Recent freshens the
 * History list's first page (mergeIntoList), so the list itself is never read again page by page under the member,
 * and a workout whose delete failed comes back.
 */
export function refreshAfterRemove(client: QueryClient, uid: string) {
  return Promise.allSettled([client.invalidateQueries({ queryKey: [uid, "workouts"] }), client.invalidateQueries({ queryKey: recentHistoryKey(uid), exact: true })]);
}
