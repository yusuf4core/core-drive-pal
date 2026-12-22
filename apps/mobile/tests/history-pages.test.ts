// Train > History reads every workout in pages. The rules keep reading the most recent 200 (the first page), and only
// the list and the screens it opens a workout in read the later pages.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (path: string) => readFileSync(join(import.meta.dir, "..", path), "utf8");
const data = read("src/data/train.ts");

describe("history readers", () => {
  test("useWorkoutHistory is the first page alone, and the list hook every loaded page", () => {
    expect(data).toContain("const selectRecent = (d: HistoryCache) => recentWorkouts(d.pages);");
    expect(data).toMatch(/export function useWorkoutHistory\(\) \{\n\s+return useInfiniteQuery\(\{ \.\.\.historyQuery\(useUid\(\)\), select: selectRecent \}\);/);
    expect(data).toMatch(/export function useWorkoutHistoryList\(\) \{\n\s+return useInfiniteQuery\(\{ \.\.\.historyQuery\(useUid\(\)\), select: selectLoaded \}\);/);
    // The first page is the 200 the rules always read.
    expect(data).toContain("listWorkoutHistoryPage(db, { after: pageParam, limit: historyPageSize(pageParam) })");
  });

  test("screens that open a workout from the list find it on any loaded page, or read it by id once the list drops back", () => {
    expect(data).toContain("queryFn: () => getWorkout(db, id!), enabled: missing");
    for (const path of ["src/app/workout/[id].tsx", "src/app/share/[id].tsx", "src/app/templates/save.tsx", "src/app/squad/new-post.tsx"]) {
      const src = read(path);
      expect(src).toMatch(/const history = useHistoryWorkout\((id|workoutId)\);/);
      expect(src).toContain("history.data?.workouts.find(");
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
    expect(train).toContain("onNearEnd={loadMore}");
    // Never while a refresh runs: a next-page read would cancel it.
    expect(train).toContain("canLoadMoreHistory({ open: segment === \"history\", hasNextPage: history.hasNextPage, isFetching: history.isFetching, isFetchNextPageError: history.isFetchNextPageError })");
    expect(train).toContain("onRetry={() => (history.isFetching ? undefined : void history.fetchNextPage())}");
    expect(train).toContain("known: history.data?.known ?? false, isFetching: history.isFetching");
    expect(train).not.toContain("history.refetch()");
    const end = train.slice(train.indexOf("function HistoryEnd("));
    expect(end).toContain("useTrimHistoryOnLeave();");
    expect(end).toContain("<SpokenCue cue={cue} />");
    expect(end).toContain("{still ? null : <ActivityIndicator");
  });

  test("refreshes read the first page only, and the saved copy keeps the first page only", () => {
    expect(data).toContain("return refreshFirstPage(client, historyQuery(uid));");
    expect(data).toContain("history: historyQueryKey,");
    // After a finish and a body check-in: the first page again, not every loaded page.
    expect(data).toContain("        refreshHistory(client, uid),");
    expect(data).not.toContain("invalidateQueries({ queryKey: trainKeys.history(uid) })");
    expect(read("src/data/body.ts")).toContain("refreshHistory(client, uid).catch(() => undefined)");
    // Focus and reconnect wait while the list is long.
    expect(data).toContain("refetchOnWindowFocus: onHistoryEvent,");
    expect(data).toContain("refetchOnMount: onHistoryEvent,");
    expect(data).toContain("refetchOnReconnect: onHistoryEvent,");
    expect(data).toContain("historyEventRefetch((uid) => refreshHistory(queryClient, uid), STALE_TIME)");
    expect(read("src/lib/query-client.ts")).toContain("savedWithFirstPageOnly(client.clientState.queries, isHistoryQueryKey)");
  });

  test("trained-with captions stay while a longer list of ids is read", () => {
    const together = read("src/data/together.ts");
    const labels = together.slice(together.indexOf("export function useTogetherLabels("), together.indexOf("export function usePostTogetherLabels("));
    expect(labels).toContain("placeholderData: keepPreviousData,");
  });
});
