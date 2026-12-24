// The History preview (fourcore://dev/history) draws made-up state and must leave nothing behind on a signed-in
// development build: no query client, no api, no storage, no cache writes. The parts it draws
// (components/train/HistoryStates.tsx) are presentational too, so the preview stays safe by construction.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (p: string) => readFileSync(join(import.meta.dir, "..", p), "utf8");
const imports = (source: string) => [...source.matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1]!);

/** Anything that reads or writes data, the cache or the phone’s storage. */
const DATA = [/^@tanstack\//, /^@4core\/api/, /^@\/data\//, /^@\/lib\/(supabase|query|query-client|history-refresh|auth|prefs|storage)/, /async-storage/, /secure-store/, /^expo-file-system/];
const WRITES = ["setQueryData", "setState(", "useQueryClient", "QueryClient", "invalidateQueries", "refetchQueries", "resetQueries", "cancelQueries", "AsyncStorage", "router.replace"];

describe("the History preview leaves nothing behind", () => {
  for (const file of ["src/app/dev/history.tsx", "src/components/train/HistoryStates.tsx"]) {
    test(`${file} imports no data, cache or storage code and writes nothing`, () => {
      const source = read(file);
      for (const from of imports(source)) for (const bad of DATA) expect(`${from} ${bad.test(from)}`).toBe(`${from} false`);
      for (const word of WRITES) expect(source).not.toContain(word);
    });
  }

  test("it is development only, and registered behind __DEV__", () => {
    expect(read("src/app/dev/history.tsx")).toContain('if (!__DEV__) return <Redirect href="/" />;');
    expect(read("src/app/_layout.tsx")).toContain('{__DEV__ && <Stack.Screen name="dev/history" />}');
  });

  test("Train opens on Plan, and no link switches it to History", () => {
    const train = read("src/app/(tabs)/train/index.tsx");
    expect(train).toContain('useState<Segment>("plan")');
    // The one link it reads (+ Log > Start workout, Follow-ups 18) can only bring the Plan side back.
    expect(train.match(/useLocalSearchParams/g)).toHaveLength(2);
    expect(train).toContain('const { show } = useLocalSearchParams<{ show?: string }>();');
    expect(train).toContain('takePlanAsk(show, { showPlan: () => setSegment("plan"), clear: () => router.setParams({ show: undefined }) });');
    expect(read("src/lib/train-ask.ts")).toContain('if (show !== "plan") return false;');
    expect(train).not.toMatch(/show === "history"|setSegment\(show/);
  });
});
