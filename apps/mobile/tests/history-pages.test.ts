// Train > History reads every workout in pages. The rules keep reading the most recent 200 (the first page), and only
// the list and the screens it opens a workout in read the later pages.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (path: string) => readFileSync(join(import.meta.dir, "..", path), "utf8");
const data = read("src/data/train.ts");

describe("history readers", () => {
  test("useWorkoutHistory is its own query of the most recent 200; the list hook is the pages", () => {
    expect(data).toContain("const selectRecent = (d: WorkoutHistoryPage) => d.workouts;");
    expect(data).toMatch(/export function useWorkoutHistory\(\) \{\n\s+const client = useQueryClient\(\);\n\s+const uid = useUid\(\);\n\s+return useQuery\(\{ \.\.\.recentHistoryOptions\(client, uid, readPage, /);
    expect(data).toMatch(/export function useWorkoutHistoryList\(\) \{\n\s+useWorkoutHistory\(\);\n\s+const uid = useUid\(\);\n\s+return useInfiniteQuery\(\{ \.\.\.historyListOptions\(uid, readPage, undefined, heldFor\(uid\)\), select: selectLoaded \}\);/);
    // The first page is the 200 the rules always read.
    expect(data).toContain("listWorkoutHistoryPage(db, { after, limit: historyPageSize(after) })");
    // Refreshed the normal way: no refetch options of its own.
    const recent = read("src/lib/history-refresh.ts");
    const options = recent.slice(recent.indexOf("export function recentHistoryOptions"), recent.indexOf("export function historyListOptions"));
    expect(options).not.toMatch(/refetchOn|staleTime/);
  });

  test("screens that open a workout from the list find it on any loaded page, or read it by id, and show loading or a failed read", () => {
    expect(data).toContain("queryFn: () => withTimeLimit(getWorkout(db, id!)), ...olderReadRetry, enabled: Boolean(uid) && before.needsSingle");
    for (const path of ["src/app/workout/[id].tsx", "src/app/share/[id].tsx", "src/app/templates/save.tsx", "src/app/squad/new-post.tsx"]) {
      const src = read(path);
      expect(src).toMatch(/const history = useHistoryWorkout\((id|workoutId)\);/);
      expect(src).toContain("history.data?.workouts.find(");
      expect(src).toContain("<WorkoutLookup state=");
      expect(src).toContain("onRetry={history.retry}");
      expect(src).not.toContain("history.isPending ? null");
    }
  });

  test("the rules' readers stay on the most recent 200", () => {
    for (const path of ["src/app/library/[id].tsx", "src/app/plan/benchmarks.tsx", "src/app/plan/event.tsx", "src/components/LiveWorkoutSync.tsx", "src/data/progress.ts", "src/data/goal-plan.ts", "src/data/body.ts"]) {
      const src = read(path);
      expect(src).toContain("useWorkoutHistory()");
      expect(src).not.toContain("useWorkoutHistoryList");
    }
  });

  test("the list loads more near its end, shows a quiet row under it and drops later pages when it goes", () => {
    const train = read("src/app/(tabs)/train/index.tsx");
    // The near-end rule lives in the History screen (nearEndAsk in core), not in the shared Screen.
    expect(train).toContain("const r = nearEndAsk(askedAt.current, { ...view.current, contentHeight }, cause);");
    expect(train).toContain('onScroll={({ nativeEvent: e }) => {');
    expect(train).toContain('look(e.contentSize.height, "scroll");');
    expect(train).toContain('onContentSizeChange={(_w, h) => look(h, "content")}');
    expect(read("src/ui/Screen.tsx")).not.toContain("onNearEnd");
    // The list scrolls as Screen's own scroll view did: the same room under the + button and pull to refresh.
    expect(train).toContain("paddingBottom: logButtonContentPadding(room, tabInsets.bottom, space.xxl)");
    expect(train).toContain('contentInsetAdjustmentBehavior="automatic"');
    expect(train).toContain("initialNumToRender={HISTORY_FIRST_PAGE}");
    // One page at a time.
    expect(train).toContain("canLoadMoreHistory({ open: segment === \"history\", hasNextPage: history.hasNextPage, isFetching: history.isFetching, isFetchNextPageError: history.isFetchNextPageError })");
    expect(train).toContain("onRetry={() => (history.isFetching ? undefined : void history.fetchNextPage())}");
    expect(train).toContain("known: history.data?.known ?? false, isFetching: history.isFetching");
    expect(train).not.toContain("history.refetch()");
    // Before any rows: the first read's state from core. Offline counts as paused, so Try again keeps the failure.
    expect(train).toContain("const readState = { count: rows.length, known: history.data?.known ?? false, isFetching: history.isFetching || retrying, isError: history.isError, isPaused: history.isPaused || !online };");
    // A first read that never finishes ends in the failure with Try again (HISTORY_FIRST_READ_WAIT_MS).
    expect(train).toContain("const firstRead = historyFirstRead({ ...readState, waitedTooLong });");
    // The quiet loading row only while loading, never under “No workouts yet” or the failure.
    expect(train).toContain('const firstLoading = segment === "history" && firstRead === "loading";');
    expect(train).toContain('<HistoryStatusRow key="first" first state="loading" onRetry={() => undefined} />');
    // “No workouts yet” and the failure, each from firstRead.
    expect(train).toContain('firstRead === "empty" ? (\n        <HistoryNoWorkouts onViewPlan={() => setSegment("plan")} />');
    expect(train).toContain('firstRead === "error" ? (\n        <HistoryCouldNotLoad reason={historyFirstReadError({ ...readState, waitedTooLong })} onRetry={() => { setAttempt((n) => n + 1); void retryFirst(); }} />');
    // Try again reads the most recent 200, one read at a time.
    expect(train).toContain("singleFlight(async () => {");
    expect(train).toContain("await refreshHistory().catch(() => undefined);");
    // Rows in the member's weight unit.
    expect(train).toContain("historyRows(history.data?.workouts ?? [], new Date(), weightUnit)");
    expect(train).toContain("const weightUnit = useUnits().weight;");
    const end = train.slice(train.indexOf("function HistoryEnd("));
    expect(end).toContain("useTrimHistoryOnLeave();");
    const states = read("src/components/train/HistoryStates.tsx");
    expect(states).toContain("<SpokenCue cue={cue} />");
    expect(states).toContain("{still ? null : <ActivityIndicator");
    expect(states).toContain('title={t("train:historyList.couldNotLoadFirst")} body={body} action={{ label: t("train:historyList.tryAgain"), onPress: onRetry }}');
    expect(states).toContain('const body = reason === "slow" ? t("train:historyList.takingLonger") : t("train:historyList.checkConnection");');
  });

  test("refreshes read the most recent 200 again, never the list's pages, and the saved list keeps its first page", () => {
    expect(data).toContain("history: historyQueryKey,");
    expect(data).toContain("recent: recentHistoryKey,");
    // After a finish and a body check-in: the most recent 200 again, merged into the list.
    expect(data).toContain("        client.invalidateQueries({ queryKey: trainKeys.recent(uid), exact: true }),");
    expect(data).not.toContain("queryKey: trainKeys.history(uid) })");
    expect(read("src/data/body.ts")).toContain("trainKeys.recent(uid)].map((queryKey) => client.invalidateQueries({ queryKey }))");
    // Pull to refresh, too.
    expect(data).toContain("client.refetchQueries({ queryKey: recentHistoryKey(uid), exact: true }, { throwOnError: true })");
    // The list itself never reads on mount, focus or reconnect.
    const lib = read("src/lib/history-refresh.ts");
    const list = lib.slice(lib.indexOf("export function historyListOptions"), lib.indexOf("export function pickHistoryWorkout"));
    for (const line of ["staleTime: Infinity,", "refetchOnMount: false,", "refetchOnWindowFocus: false,", "refetchOnReconnect: false,"]) expect(list).toContain(line);
    // The saved copy's serializer lives in offline-reads.ts; query-client.ts's persister uses it (offline-reads.test.ts).
    expect(read("src/lib/offline-reads.ts")).toContain("savedWithFirstPageOnly(client.clientState.queries, isHistoryQueryKey)");
    expect(read("src/lib/query-client.ts")).toContain("serialize: serializeSavedCache,");
  });

  test("trained-with captions stay while a longer list of ids is read", () => {
    const together = read("src/data/together.ts");
    const labels = together.slice(together.indexOf("export function useTogetherLabels("), together.indexOf("export function usePostTogetherLabels("));
    expect(labels).toContain("placeholderData: keepPreviousData,");
  });
});
