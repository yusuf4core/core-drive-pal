// Usage analytics runs only with consent. Everything about it lives in src/lib/analytics.ts, which does nothing
// until the member turns Usage analytics on. This test stops any other file from sending analytics or touching its ID.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const GATE = "src/lib/analytics.ts";

function files(path: string): string[] {
  const full = join(root, path);
  if (statSync(full).isFile()) return [path];
  return readdirSync(full).flatMap((name) => files(join(path, name)));
}
const sources = files("src").filter((f) => /\.(ts|tsx)$/.test(f));
const ANALYTICS_SDK = /from ["'](posthog[^"']*|@?amplitude[^"']*|mixpanel[^"']*|@segment[^"']*|@react-native-firebase\/analytics)["']/;

describe("analytics only behind consent", () => {
  test("no other file imports an analytics service", () => {
    expect(sources.filter((f) => f !== GATE && ANALYTICS_SDK.test(readFileSync(join(root, f), "utf8")))).toEqual([]);
  });
  test("no other file touches the analytics ID", () => {
    expect(sources.filter((f) => f !== GATE && readFileSync(join(root, f), "utf8").includes("4core.analytics.id"))).toEqual([]);
  });
  test("the gate starts off, and turning it off deletes the ID", () => {
    const gate = readFileSync(join(root, GATE), "utf8");
    expect(gate).toMatch(/let allowed = false;/);
    expect(gate).toMatch(/if \(!on\) await AsyncStorage\.removeItem\(ID_KEY\)/);
    expect(gate).toMatch(/if \(!allowed\) return/);
  });
  test("PostHog is built from analyticsClientOptions in core, with nothing that could put device data back", () => {
    const gate = readFileSync(join(root, GATE), "utf8");
    const constructed = gate.match(/new PostHog\(KEY, \{([\s\S]*?)\}\);/);
    expect(constructed).not.toBeNull();
    const body = constructed![1]!;
    // The core options come last, so nothing in this file can override them; only the host and the random ID sit before.
    expect(body.trim().endsWith("...analyticsClientOptions(Constants.expoConfig?.version ?? null),")).toBe(true);
    const own = body.replace(/\.\.\.analyticsClientOptions\([^)]*\)\),?/, "").match(/^\s*([A-Za-z_$]+)\s*:/gm)?.map((k) => k.replace(/[\s:]/g, "")) ?? [];
    expect(own.sort()).toEqual(["bootstrap", "host"]);
    // No other call that adds device, person or session data.
    for (const call of ["register(", "identify(", "alias(", "group(", "captureException(", "setPersonProperties", "setAppLanguage", "screen(", "$screen", "startSessionRecording", "PostHogProvider"]) {
      expect(gate.includes(call)).toBe(false);
    }
  });
  test("an analytics package in package.json is only used through the gate", () => {
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { dependencies?: Record<string, string> };
    const sdks = Object.keys(pkg.dependencies ?? {}).filter((d) => ANALYTICS_SDK.test(`from "${d}"`));
    const users = sources.filter((f) => sdks.some((d) => readFileSync(join(root, f), "utf8").includes(`"${d}"`)));
    expect(users.every((f) => f === GATE)).toBe(true);
  });
});
