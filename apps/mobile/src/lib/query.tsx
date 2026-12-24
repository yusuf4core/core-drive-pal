import NetInfo from "@react-native-community/netinfo";
import { focusManager, onlineManager } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import type { ReactNode } from "react";
import { useEffect } from "react";
import { Alert, AppState, Platform } from "react-native";
import { registerFuelMutations } from "@/data/fuel";
import { FINISH_KEY, registerTrainMutations, signedIn } from "@/data/train";
import { registerUndoWorkoutMutations, resyncAfterUndo } from "@/data/undo-workout";
import { heldWorkouts } from "@/lib/held-workouts";
import { REMOVE_KEY } from "@/lib/undo-workout-write";
import { t } from "@/lib/i18n";
import { watchWorkoutWrites } from "@/lib/breadcrumbs";
import { getRunFinished, updateRunFinished } from "@/lib/gps-recorder";
import { getFinished, updateFinished } from "@/lib/live-workout";
import { DAY, dehydrateOptions, persister, queryClient } from "./query-client";

export { clearQueryCache, queryClient } from "./query-client";

registerFuelMutations(queryClient);
registerUndoWorkoutMutations(queryClient);
// When a finish lands, the summary on screen learns it is saved, and the XP it earned when game-sync gave it.
registerTrainMutations(
  queryClient,
  (id, xp) => {
    if (getFinished()?.entry.id === id) updateFinished((f) => ({ ...f, saved: true, xpEarned: xp ?? f.xpEarned }));
    if (getRunFinished()?.entry.id === id) updateRunFinished((f) => ({ ...f, saved: true, xpEarned: xp ?? f.xpEarned }));
  },
  // The database refused the workout for good: the summary says so, and so does an alert wherever the member is.
  (entry) => {
    if (getFinished()?.entry.id === entry.id) updateFinished((f) => ({ ...f, notSaved: true }));
    if (getRunFinished()?.entry.id === entry.id) updateRunFinished((f) => ({ ...f, notSaved: true }));
    Alert.alert(t("errors:member.workoutNotSavedTitle"), t("errors:member.workoutNotSaved", { title: entry.title }));
  },
);

/**
 * Queues again the finished workouts the server has not confirmed, for the member signed in. Another member's stay on
 * the phone untouched. While the session cannot be read, it reads again on the growing wait first. Then the same for
 * the deletes of workouts the member undid, so an undone workout never comes back, and any game-sync still owed after
 * one landed, so the game rows never keep counting it.
 */
const resyncUndone = resyncAfterUndo(queryClient);
async function resendHeldWorkouts() {
  await heldWorkouts.resend(queryClient, FINISH_KEY, signedIn);
  await heldWorkouts.resendUndone(queryClient, REMOVE_KEY, signedIn);
  await heldWorkouts.resyncOwed(signedIn, resyncUndone);
}
// At launch, straight away: live saves are queued only after this (afterFirstResend), so a workout restored on the
// phone never closes a held one on the server first.
void resendHeldWorkouts();
/** After the saved cache is restored: its reads may be from before a finish, so the held workouts are laid in. */
async function showHeldWorkouts() {
  await heldWorkouts.showHeld(queryClient, signedIn);
}
/**
 * Once the saved cache is restored: paused writes resume, held finishes are queued again and laid into the restored
 * reads, then everything is read again. The resend is not waited for: while the session cannot be read it waits, and
 * the reads must not wait with it.
 */
function afterRestore() {
  return queryClient
    .resumePausedMutations()
    .then(() => {
      void resendHeldWorkouts();
      return showHeldWorkouts();
    })
    .then(() => queryClient.invalidateQueries());
}
onlineManager.subscribe((online) => {
  if (online) void resendHeldWorkouts();
});

// Writes made offline wait, are saved with the cache, and replay when the phone is back online, even after a restart.
// Their functions are registered by mutationKey in data/fuel.ts, so a restored write knows how to run.
// Online means connected. The reachability ping is not trusted: it can fail while the app is in the background and
// then hold every queued write for up to a minute after the app returns. A real failure times out and retries instead.
onlineManager.setEventListener((setOnline) => NetInfo.addEventListener((state) => setOnline(state.isConnected !== false)));

// Each workout write in the Metro log in development, with how long it took, to spot a slow finish.
watchWorkoutWrites(queryClient);

/** Bump when cached shapes change, so old caches are dropped instead of read. */
const CACHE_VERSION = "2";

export function QueryProvider({ children }: { children: ReactNode }) {
  // React Query only knows about window focus on the web. On native, app foreground counts as focus.
  useEffect(() => {
    if (Platform.OS === "web") return;
    const sub = AppState.addEventListener("change", (s) => {
      focusManager.setFocused(s === "active");
      // Back in the foreground: send anything that waited while the app was away, straight away.
      if (s === "active") void queryClient.resumePausedMutations().then(resendHeldWorkouts);
    });
    return () => sub.remove();
  }, []);

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{ persister, maxAge: DAY, buster: CACHE_VERSION, dehydrateOptions }}
      onSuccess={() => void afterRestore()}
    >
      {children}
    </PersistQueryClientProvider>
  );
}
