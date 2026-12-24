// Train data on the phone: workout history, session feedback, and the workout writes. Writes go through
// packages/api, update the cache first so Today moves at once, and wait offline: paused writes are saved with the
// cache and replay in order when the phone is back online. Live saves and the finish share one queue, so a finish
// never lands before the sets it follows.
import { t } from "@/lib/i18n";
import { discardLiveWorkout, finishWorkout, getWorkoutXp, getWorkout, goalConfigOf, listSessionFeedback, listWorkoutHistoryPage, saveLiveWorkout, saveSessionFeedback, syncGame, type GameSyncResult, type HistoryCursor, type SavedPlan, type WorkoutHistoryPage } from "@4core/api";
import { firstPageOnly, historyKnown, historyPageSize, historyQueryKey, historyTotal, loadedWorkouts, upsertIntoPages } from "@4core/core/history-pages";
import { finishOnItsWay, historyListOptions, olderReadRetry, pickHistoryWorkout, recentHistoryKey, recentHistoryOptions, withTimeLimit, workoutLookupState } from "@/lib/history-refresh";
import { localDateKey } from "@4core/core/data";
import { ageOn } from "@4core/core/game-replay";
import { goalPlanState } from "@4core/core/goal-plans";
import type { ProgrammeDay, WorkoutEntry } from "@4core/core/programmes";
import type { SessionFeedback, SessionFeeling } from "@4core/core/session-feedback";
import { equipmentForPreference, planWeek } from "@4core/core/train";
import { doneSets, finishLiveWorkout, liveEntry, startWorkout, type PrefillContext } from "@4core/core/workout-session";
import { templateFromLive } from "@4core/core/workout-templates";
import { randomUUID } from "expo-crypto";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData, type QueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useAuth } from "@/lib/auth";
import { crumbSave } from "@/lib/breadcrumbs";
import { liveSaves } from "@/lib/live-saves";
import { heldWorkouts } from "@/lib/held-workouts";
import type { SignedInNow } from "@4core/core/workout-outbox";
import { confirmedFinish, forItsMember, onFinishFailed, workoutWriteRetry } from "@/lib/workout-outbox";
import { beginLive, endLive, getLive } from "@/lib/live-workout";
import { cancelRestEnd, restActivity } from "@/lib/rest-timer";
import { db } from "@/lib/supabase";
import { refreshTodayProgress, useSleep, useTodayCores, useWatchReadiness } from "./fuel";
import { lighterSession, recentMuscleSets } from "@4core/core/adaptive-training";
import { usePrefs } from "@/lib/prefs";
import { queryKeys, useActivePlan, useProfile } from "./queries";
import { track } from "@/lib/analytics";

export const trainKeys = {
  // The History list in pages (history-pages.ts in core). The rules read `recent` (lib/history-refresh.ts).
  history: historyQueryKey,
  recent: recentHistoryKey,
  feedback: (uid: string) => [uid, "train", "feedback"] as const,
};

const useUid = () => useAuth().session?.user.id ?? null;

/** The History list's cache: pages of finished workouts, the first merged from each read of the most recent 200. */
export type HistoryCache = InfiniteData<WorkoutHistoryPage, HistoryCursor | null>;

const readPage = (after: HistoryCursor | null) => listWorkoutHistoryPage(db, { after, limit: historyPageSize(after) });

// Module level, so a select runs again only when the data changes, and readers' memos hold.
const selectRecent = (d: WorkoutHistoryPage) => d.workouts;
const selectLoaded = (d: HistoryCache) => ({ workouts: loadedWorkouts(d.pages), total: historyTotal(d.pages), known: historyKnown(d.pages) });

/**
 * The most recent 200 finished workouts, newest first: what every rule reads (previous weights, PRs, the muscle map,
 * adaptive training, event plans, benchmarks). Its own query, refreshed on mount, focus and reconnect when stale, as
 * before paging, whatever the History list holds. Each read also freshens the list's first page.
 */
export function useWorkoutHistory() {
  const client = useQueryClient();
  return useQuery({ ...recentHistoryOptions(client, useUid(), readPage, notOnServerYet(client)), select: selectRecent });
}

/** A finish still on its way, or held on the phone until the server confirms it: History keeps the phone's copy. */
function notOnServerYet(client: QueryClient) {
  const onItsWay = finishOnItsWay(client, K.finish);
  return (id: string) => onItsWay(id) || heldWorkouts.isHeld(id);
}

/**
 * Every finished workout the History list has loaded, for the list and the screens it opens a workout in.
 * fetchNextPage reads the next 50. It never drops pages: mounting it also mounts the most recent 200, whose reads keep
 * its first page fresh.
 */
export function useWorkoutHistoryList() {
  useWorkoutHistory();
  return useInfiniteQuery({ ...historyListOptions(useUid(), readPage), select: selectLoaded });
}

/**
 * Train's pull to refresh: the most recent 200 again, merged into the list's first page. The pages the member has
 * scrolled through stay.
 */
export function useRefreshHistory() {
  const uid = useUid();
  const client = useQueryClient();
  return useCallback(async () => {
    if (uid) await client.refetchQueries({ queryKey: recentHistoryKey(uid), exact: true }, { throwOnError: true });
  }, [uid, client]);
}

/**
 * For a screen showing one workout from the list (the workout, its share card, Save as template, Post to Squad): the
 * list's shape, holding that workout, and where it is. A workout the list no longer holds is read on its own by id
 * (getWorkout, the member's own rows only); one already shown stays shown, whatever the list does afterwards.
 */
export function useHistoryWorkout(id: string | null | undefined) {
  const uid = useUid();
  const list = useWorkoutHistoryList();
  const shown = useRef<{ id: string; workout: WorkoutEntry } | null>(null);
  const inList = id ? (list.data?.workouts.find((w) => w.id === id) ?? null) : null;
  const listReady = list.data !== undefined;
  const before = pickHistoryWorkout({ id, inList, single: undefined, shown: shown.current, listReady });
  const single = useQuery({ queryKey: [uid ?? "-", "train", "workout", id ?? "-"], queryFn: () => withTimeLimit(getWorkout(db, id!)), ...olderReadRetry, enabled: Boolean(uid) && before.needsSingle });
  const { workout, needsSingle } = pickHistoryWorkout({ id, inList, single: single.data, shown: shown.current, listReady });
  if (id && workout) shown.current = { id, workout };
  const state = workoutLookupState({ found: workout !== null, listPending: list.isPending, listError: list.isError, needsSingle, singlePending: single.isPending, singleError: single.isError });
  const data = useMemo(() => (listReady || workout ? { workouts: workout ? [workout] : [] } : undefined), [listReady, workout]);
  const { refetch: refetchList } = list;
  const { refetch: refetchSingle } = single;
  const listFailed = list.isError;
  const retry = useCallback(() => void (listFailed ? refetchList() : refetchSingle()), [listFailed, refetchList, refetchSingle]);
  return { data, state, isPending: state === "loading", retry };
}

/**
 * Drops the later pages when the History list goes, so the list stays small in memory. They are read again if the
 * list is scrolled again.
 */
export function useTrimHistoryOnLeave() {
  const uid = useUid();
  const client = useQueryClient();
  useEffect(
    () => () => {
      if (uid) client.setQueryData<HistoryCache>(trainKeys.history(uid), (d) => firstPageOnly(d));
    },
    [uid, client],
  );
}

/** A list of workouts as the history caches hold them: one page with nothing after it. For previews. */
export function historyCacheOf(workouts: WorkoutEntry[]): { recent: WorkoutHistoryPage; list: HistoryCache } {
  const page = { workouts, next: null, total: workouts.length };
  return { recent: page, list: { pages: [page], pageParams: [null] } };
}

export function useSessionFeedback() {
  const uid = useUid();
  return useQuery({ queryKey: trainKeys.feedback(uid ?? "-"), queryFn: () => listSessionFeedback(db), enabled: uid !== null });
}

/** What the logger and session detail need to prefill a session: history, feedback, age, equipment and week. */
export function usePrefill(dayId: string | null): { ctx: PrefillContext; plan: SavedPlan | null | undefined; ready: boolean } {
  const plan = useActivePlan();
  const profile = useProfile();
  const history = useWorkoutHistory();
  const feedback = useSessionFeedback();
  const prefs2 = usePrefs();
  // Adaptive training (adaptive-training.ts): Recovery counts only with sleep or a watch reading today.
  const day = localDateKey();
  const cores = useTodayCores();
  const sleep = useSleep(day);
  const watch = useWatchReadiness(day);
  const recoveryPct = (Boolean(sleep.data) || watch.data != null) && cores.cores ? cores.cores.recovery : null;
  const ctx = useMemo<PrefillContext>(() => {
    const config = plan.data ? goalConfigOf(plan.data.plan) : null;
    const goal = config ? goalPlanState(config, history.data ?? [], localDateKey()).week : null;
    const prefs = plan.data?.plan.preferences as { equipment?: string } | null | undefined;
    return {
      history: history.data ?? [],
      feedback: (feedback.data ?? []).filter((f) => f.dayId === dayId),
      age: ageOn(profile.data?.date_of_birth, Date.now()),
      equipment: equipmentForPreference(prefs?.equipment),
      // An event plan decides its own lighter weeks.
      week: goal ? 1 : plan.data ? planWeek(plan.data.plan.created_at) : 1,
      deloadEvery: goal ? (goal.light ? 1 : 0) : (plan.data?.programme.deloadEvery ?? 0),
      defaults: { restCompoundSec: prefs2.restCompoundSec, restIsolationSec: prefs2.restIsolationSec, warmupSets: prefs2.warmupSets, autoStartRest: prefs2.autoStartRest },
      // Event plans decide their own lighter weeks.
      lighter: goal ? null : lighterSession({ today: day, feedback: feedback.data ?? [], recovery: recoveryPct === null ? [] : [{ date: day, pct: recoveryPct }], history: history.data ?? [] }),
      recentMuscles: recentMuscleSets(history.data ?? [], day),
    };
  }, [plan.data, profile.data?.date_of_birth, history.data, feedback.data, dayId, prefs2.restCompoundSec, prefs2.restIsolationSec, prefs2.warmupSets, prefs2.autoStartRest, day, recoveryPct]);
  return { ctx, plan: plan.data, ready: !plan.isPending && !profile.isPending && !history.isPending };
}

// ---------------------------------------------------------------- Writes

type Links = { planId: string | null; planSessionId: string | null };
/** seq orders full writes of one workout, so a save that a newer one replaced is skipped (see lib/live-saves). */
type LiveVars = { uid: string; entry: WorkoutEntry; seq?: number } & Links;
type DiscardVars = { uid: string; id: string };
type FeedbackVars = { uid: string; feedback: SessionFeedback };

const K = {
  live: ["train", "live"],
  finish: ["train", "finish"],
  discard: ["train", "discard"],
  feedback: ["train", "feedback"],
} as const;

/** One queue for a workout's writes, so they replay in the order they were made. */
const WORKOUT_SCOPE = { id: "workout" };

/** The finish's key, for sending held finishes again (lib/held-workouts.ts). */
export const FINISH_KEY = K.finish;

/**
 * Who is signed in on the phone (rules in core sendFor). auth-js answers an expired token whose refresh failed with no
 * session and an error: that is "unreadable", and the write keeps trying. No session and no error: nobody.
 */
export const signedIn = async (): Promise<SignedInNow> => {
  const { data, error } = await db.auth.getSession();
  return error ? "unreadable" : { uid: data.session?.user.id ?? null };
};

const upsertWorkout = (list: WorkoutEntry[] | undefined, entry: WorkoutEntry) => [entry, ...(list ?? []).filter((w) => w.id !== entry.id)];

/** Registers the Train writes by key, before the saved cache is restored, so queued writes know how to run. */
export function registerTrainMutations(client: QueryClient, onFinished?: (id: string, xpEarned: number | null) => void, onNotSaved?: (entry: WorkoutEntry) => void) {
  client.setMutationDefaults(K.live, {
    scope: WORKOUT_SCOPE,
    mutationFn: liveSaves.coalesce(
      forItsMember(signedIn, ({ entry, planId, planSessionId }: LiveVars) => saveLiveWorkout(db, entry, { planId, planSessionId })),
      ({ entry }) => entry,
    ),
    // Every workout write is tried until the server answers (rules in core workout-outbox.ts), so the queue keeps its
    // order: a later workout's live save, which closes any other open workout, never runs before an earlier finish.
    ...workoutWriteRetry,
  });
  client.setMutationDefaults(K.finish, {
    scope: WORKOUT_SCOPE,
    // The workout is held on the phone (lib/held-workouts.ts) until finishWorkout returns, and sent again on launch,
    // on coming back to the app and on reconnect. finishWorkout replaces the sets, so a second send changes nothing.
    mutationFn: forItsMember(
      signedIn,
      confirmedFinish(
        heldWorkouts,
        ({ entry, planId, planSessionId }: LiveVars) => finishWorkout(db, entry, { planId, planSessionId, sync: false }),
        async (saved, { entry }: LiveVars) => {
          // game-sync on its own, so the summary can show the XP it gave.
          const sync = await syncGame(db).catch(() => null);
          // Read from the workout's own XP, not a change in the total: a recalculation can lower the total.
          const xp = sync ? await getWorkoutXp(db, entry.id).catch(() => null) : null;
          return { saved, sync, xp };
        },
      ),
    ),
    onMutate: async ({ uid, entry }: LiveVars) => {
      // Today and Train count the workout straight away, offline too.
      await client.cancelQueries({ queryKey: [uid, "workouts"] });
      for (const [key] of client.getQueriesData<WorkoutEntry[]>({ queryKey: [uid, "workouts"] })) client.setQueryData<WorkoutEntry[]>(key, (old) => upsertWorkout(old, entry));
      await client.cancelQueries({ queryKey: trainKeys.recent(uid), exact: true });
      client.setQueryData<WorkoutHistoryPage>(trainKeys.recent(uid), (old) => (old ? { ...old, workouts: upsertWorkout(old.workouts, entry), total: old.total === null ? null : old.total + (old.workouts.some((w) => w.id === entry.id) ? 0 : 1) } : { workouts: [entry], next: null, total: null }));
      client.setQueryData<HistoryCache>(trainKeys.history(uid), (old) => ({ pages: upsertIntoPages(old?.pages, entry), pageParams: old?.pageParams ?? [null] }));
    },
    onSuccess: (result: { sync: GameSyncResult | null; xp: number | null }, { uid, entry }: LiveVars) => {
      if (result.sync) client.setQueryData(queryKeys.gameState(uid), result.sync.gameState);
      // The server has the workout: the summary says so, with its XP when game-sync gave it.
      onFinished?.(entry.id, result.xp);
    },
    onSettled: (_d, _e, { uid }: LiveVars) => {
      void Promise.allSettled([
        client.invalidateQueries({ queryKey: [uid, "workouts"] }),
        client.invalidateQueries({ queryKey: trainKeys.recent(uid), exact: true }),
        client.invalidateQueries({ queryKey: queryKeys.gameState(uid) }),
      ]).then(() => refreshTodayProgress(client, uid));
    },
    // Refused by the database: let go, and the member is told. Held for another member: kept for them.
    onError: onFinishFailed(heldWorkouts, (entry) => onNotSaved?.(entry)),
    ...workoutWriteRetry,
  });
  client.setMutationDefaults(K.discard, {
    scope: WORKOUT_SCOPE,
    mutationFn: forItsMember(signedIn, ({ id }: DiscardVars) => discardLiveWorkout(db, id)),
    ...workoutWriteRetry,
  });
  client.setMutationDefaults(K.feedback, {
    // After the finish, so the workout it points at is on the server.
    scope: WORKOUT_SCOPE,
    mutationFn: forItsMember(signedIn, ({ feedback }: FeedbackVars) => saveSessionFeedback(db, { workoutId: feedback.workoutId, dayId: feedback.dayId, date: feedback.date, feeling: feedback.feeling })),
    ...workoutWriteRetry,
    onMutate: async ({ uid, feedback }: FeedbackVars) => {
      client.setQueryData<SessionFeedback[]>(trainKeys.feedback(uid), (old) => [...(old ?? []).filter((f) => f.workoutId !== feedback.workoutId), feedback]);
    },
    onSettled: (_d, _e, { uid }: FeedbackVars) => void client.invalidateQueries({ queryKey: trainKeys.feedback(uid) }),
  });
}

/** The workout writes. Each returns at once: the phone already has the change, the server follows. */
export function useTrainActions() {
  const uid = useUid() ?? "-";
  // Only the mutate functions, which keep their identity. The mutation objects change on every state change, and a
  // callback built on them made the live-save effect queue a new save after each one, so a finish waited minutes.
  const { mutate: live } = useMutation<WorkoutEntry, Error, LiveVars>({ mutationKey: K.live });
  const { mutate: finish } = useMutation<unknown, Error, LiveVars>({ mutationKey: K.finish });
  const { mutate: discard } = useMutation<void, Error, DiscardVars>({ mutationKey: K.discard });
  const { mutate: feedback } = useMutation<unknown, Error, FeedbackVars>({ mutationKey: K.feedback });

  // A live save closes any other open workout on the server, so it is queued only once the launch resend has queued
  // every held finish ahead of it (lib/workout-outbox.ts). Stamped now, so the order of saves is kept.
  const saveLive = useCallback(
    (entry: WorkoutEntry, links: Links) => {
      const vars = { uid, entry, seq: liveSaves.stamp(entry.id), ...links };
      void heldWorkouts.afterFirstResend(() => live(vars));
    },
    [live, uid],
  );
  return {
    saveLive,
    finish: (entry: WorkoutEntry, links: Links) => {
      crumbSave(t("screens:data.train.workoutX", { exercises: entry.exercises.length }));
      // The finish writes the whole workout too, so any live save still queued for it is skipped.
      liveSaves.stamp(entry.id);
      const vars = { uid, entry, ...links };
      // Held on the phone first, so a finish the server never confirms is sent again, even after a restart.
      void heldWorkouts.hold(vars);
      finish(vars);
    },
    discard: (id: string) => {
      liveSaves.stamp(id);
      discard({ uid, id });
    },
    feel: (entry: WorkoutEntry, feeling: SessionFeeling) =>
      feedback({ uid, feedback: { id: `feedback-${entry.id}`, workoutId: entry.id, dayId: entry.dayId, date: entry.date || localDateKey(), feeling } }),
  };
}

/** Starts a planned session as the live workout: prefilled, saved on the phone and on its way to the server. */
export function useStartWorkout() {
  const { saveLive } = useTrainActions();
  return useCallback(
    (input: { day: ProgrammeDay; saved: SavedPlan | null; ctx: PrefillContext; programmeId?: string }) => {
      // A template or empty workout has no plan: it never counts as a plan session.
      const programme = input.saved && !input.programmeId ? input.saved.programme : { id: input.programmeId ?? "free", deloadEvery: input.saved?.programme.deloadEvery ?? 0 };
      const w = startWorkout({
        id: randomUUID(),
        programme,
        day: input.day,
        planId: input.programmeId ? null : (input.saved?.plan.id ?? null),
        planSessionId: null,
        date: localDateKey(),
        week: input.ctx.week,
        now: Date.now(),
        ctx: input.ctx,
      });
      beginLive(w);
      saveLive(liveEntry(w, input.ctx.history, input.ctx.age), { planId: w.planId, planSessionId: w.planSessionId });
      void track("workout_started");
      return w;
    },
    [saveLive],
  );
}

/**
 * Finishes the live workout: works out the summary on the phone, keeps it for the summary screen, and queues the
 * finish, which writes through packages/api and then runs game-sync. With auto, the workout ends at its last set.
 * A workout with no done sets is discarded instead.
 */
export function useFinishWorkout() {
  const { finish, discard } = useTrainActions();
  const history = useWorkoutHistory();
  const profile = useProfile();
  return useCallback(
    (opts: { auto?: boolean } = {}): "finished" | "discarded" | null => {
      const w = getLive();
      if (!w) return null;
      void cancelRestEnd();
      restActivity.end();
      if (doneSets(w) === 0) {
        discard(w.id);
        endLive(null);
        return "discarded";
      }
      const age = ageOn(profile.data?.date_of_birth, Date.now());
      const { entry, summary } = finishLiveWorkout(w, { history: (history.data ?? []).filter((h) => h.id !== w.id), age, now: Date.now(), auto: opts.auto === true });
      endLive({ entry, summary, feeling: null, xpEarned: null, template: templateFromLive(w) });
      finish(entry, { planId: w.planId, planSessionId: w.planSessionId });
      void track("workout_finished");
      return "finished";
    },
    [finish, discard, history.data, profile.data?.date_of_birth],
  );
}

/** Throws away the live workout and every set in it. */
export function useDiscardWorkout() {
  const { discard } = useTrainActions();
  return useCallback(() => {
    const w = getLive();
    if (!w) return;
    void cancelRestEnd();
    restActivity.end();
    discard(w.id);
    endLive(null);
  }, [discard]);
}
