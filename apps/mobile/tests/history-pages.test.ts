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

  test("screens that open a workout from the list find it on any loaded page", () => {
    for (const path of ["src/app/workout/[id].tsx", "src/app/share/[id].tsx", "src/app/templates/save.tsx", "src/app/squad/new-post.tsx"]) {
      const src = read(path);
      expect(src).toContain("const history = useWorkoutHistoryList();");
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
    expect(train).toContain("!history.isFetchNextPageError");
    const end = train.slice(train.indexOf("function HistoryEnd("));
    expect(end).toContain("useTrimHistoryOnLeave();");
    expect(end).toContain("<SpokenCue cue={cue} />");
    expect(end).toContain("{still ? null : <ActivityIndicator");
  });
});
