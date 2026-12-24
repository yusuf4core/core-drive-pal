// Health Connect lands switched off (FEATURES.healthConnect); the owner switches it on. While it is off nothing of it
// shows or runs: every way in goes through healthConnectReady(), which is false. The development preview still opens.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { FEATURES } from "../src/lib/features";

const read = (path: string) => readFileSync(join(import.meta.dir, "../src", path), "utf8");

describe("Health Connect is off until the owner switches it on", () => {
  test("the flag is off", () => expect(FEATURES.healthConnect).toBe(false));

  test("ready only on Android with the flag on", () => {
    expect(read("lib/health-connect.ts")).toContain('export const healthConnectReady = () => Platform.OS === "android" && FEATURES.healthConnect;');
  });

  test("the native module, and so the permission ask and every read, are reached only when ready", () => {
    const lib = read("lib/health-connect.ts");
    expect(lib).toContain("if (!healthConnectReady()) return null;");
    expect(lib).toContain("export async function requestHealthConnect(age: number): Promise<boolean> {\n  const m = hc();\n  if (!m");
  });

  test("Connected apps hides its row, and the import runs only when ready", () => {
    expect(read("app/settings/connected.tsx")).toContain('a.provider === "health_connect" ? healthConnectReady()');
    const sync = read("data/connections.ts").match(/importFromHealthConnect\(hc\.lastSyncedAt/g) ?? [];
    expect(sync).toHaveLength(2);
    expect(read("data/connections.ts").match(/healthConnectReady\(\)\) await importFromHealthConnect/g)).toHaveLength(2);
  });

  test("its settings screen sends a link back to Connected apps", () => {
    expect(read("app/settings/health-connect.tsx")).toContain('if (!healthConnectReady()) return <Redirect href="/settings/connected" />;');
  });

  test("an old link does not open the steps challenge, and Body names only Google Health", () => {
    expect(read("data/one-on-ones.ts")).toContain('(a.provider === "health_connect" && healthConnectReady())');
    expect(read("data/metrics.ts")).toContain("healthConnect: healthConnectReady()");
  });

  test("the development preview does not depend on the flag", () => {
    const preview = read("app/dev/health-connect.tsx");
    expect(preview).not.toContain("FEATURES");
    expect(preview).not.toContain("healthConnectReady");
  });
});
