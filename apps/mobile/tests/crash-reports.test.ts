// Crash reports run only from src/lib/monitoring.ts, and every breadcrumb and event goes through the rules in
// packages/core/src/crash-report.ts first. This test stops a tap's label or text, a route's params, the user or a
// screenshot reaching Sentry, and stops any other file adding to a report.
import { crashBreadcrumb, ROUTE_SEGMENTS, routeTemplate, scrubCrashEvent } from "@4core/core/crash-report";
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const GATE = "src/lib/monitoring.ts";
const gate = readFileSync(join(root, GATE), "utf8");

function files(path: string): string[] {
  const full = join(root, path);
  if (statSync(full).isFile()) return [path];
  return readdirSync(full).flatMap((name) => files(join(path, name)));
}
const sources = files("src").filter((f) => /\.(ts|tsx)$/.test(f));

describe("crash reports carry no member text", () => {
  test("no other file imports Sentry", () => {
    expect(sources.filter((f) => f !== GATE && /from ["']@sentry\//.test(readFileSync(join(root, f), "utf8")))).toEqual([]);
  });
  test("nothing adds a user, tag, context, extra, breadcrumb or message to a report", () => {
    for (const f of sources) {
      const text = readFileSync(join(root, f), "utf8");
      for (const call of ["setUser(", "setTag(", "setTags(", "setContext(", "setExtra(", "setExtras(", "addBreadcrumb(", "captureMessage(", "captureFeedback(", "addAttachment("]) {
        expect(`${f}: ${text.includes(`Sentry.${call}`) || text.includes(`scope.${call}`)}`).toBe(`${f}: false`);
      }
    }
  });
  test("every breadcrumb and every event goes through the core rules", () => {
    // Each hook fails closed: a throw drops the breadcrumb or the event. A throwing beforeSend would make the SDK send
    // an event of its own that skips beforeSend.
    const flat = gate.replace(/\s+/g, " ");
    expect(flat).toContain("beforeBreadcrumb: (crumb) => { try { return crashBreadcrumb(crumb); } catch { return null; } },");
    expect(flat).toContain("beforeSend: (event) => { try { return scrubCrashEvent(event); } catch { return null; } },");
    expect(gate).not.toMatch(/KEPT_BREADCRUMBS|"touch"|"ui\.click"/);
  });
  test("no personal data, screenshots, view hierarchy, replay, logs or failed requests", () => {
    for (const line of ["sendDefaultPii: false,", "attachScreenshot: false,", "attachViewHierarchy: false,"]) expect(gate).toContain(line);
    for (const option of ["replaysSessionSampleRate", "replaysOnErrorSampleRate", "mobileReplayIntegration", "integrations:", "enableLogs", "enableCaptureFailedRequests", "enableUserInteractionTracing", "profilesSampleRate", "spotlight"]) {
      expect(gate.includes(option)).toBe(false);
    }
  });
  test("the native layer records none of its own breadcrumbs", () => {
    for (const option of ["enableNetworkBreadcrumbs", "enableAutoBreadcrumbTracking", "enableNetworkEventBreadcrumbs", "enableActivityLifecycleBreadcrumbs", "enableAppLifecycleBreadcrumbs", "enableSystemEventBreadcrumbs", "enableAppComponentBreadcrumbs"]) {
      expect(gate).toContain(`${option}: false,`);
    }
  });
  test("the touch boundary reads no tapped element", () => {
    expect(gate).toContain("touchEventBoundaryProps: { maxComponentTreeSize: 0, extractTextFromChildren: false, enableRageTapDetection: false }");
  });
  test("the rules were checked against this Sentry version", () => {
    // touchevents.js, ragetap.js, tracing/reactnavigation.js, tracing/expoRouter.js, integrations/deeplink.js and
    // integrations/devicecontext.js were read for 8.28. On an upgrade, read them again, then move this pin.
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { dependencies: Record<string, string> };
    expect(pkg.dependencies["@sentry/react-native"]).toBe("~8.28.1");
  });
});

describe("the rules on what the SDK records", () => {
  test("a tap on a food row, the music bar or a message keeps nothing", () => {
    for (const label of ["Chicken tikka masala, 450 kcal", "Dancing Queen, ABBA", "Sam sent you a photo"]) {
      expect(crashBreadcrumb({ category: "touch", type: "user", message: `Touch event within element: ${label}`, data: { path: [{ name: "Pressable", label }] } })).toBeNull();
    }
  });
  test("a navigation with params keeps only the route templates", () => {
    const crumb = crashBreadcrumb({ category: "navigation", data: { from: "/(tabs)/squad", to: "/invite/[code]", params: { code: "K7Q2PX" }, href: "/invite/K7Q2PX" } });
    expect(JSON.stringify(crumb)).not.toContain("K7Q2PX");
    expect(crumb?.data).toEqual({ from: "/(tabs)/squad", to: "/invite/[code]" });
  });
  test("an error carrying an email address arrives without it", () => {
    const event = scrubCrashEvent({ exception: { values: [{ type: "Error", value: "No account for sam@example.com" }] } });
    expect(event.exception?.values?.[0]?.value).toBe("No account for [email]");
  });
  const routes = files("src/app")
    .filter((f) => f.endsWith(".tsx"))
    .map((f) => f.replace(/^src\/app/, "").replace(/\.tsx$/, ""));
  test("every static route name in the app is on the list in core", () => {
    // A new screen with a new name: add the name to ROUTE_SEGMENTS in packages/core/src/crash-report.ts.
    const statics = new Set(routes.flatMap((r) => r.split("/").filter((s) => s && !/^\[.*\]$/.test(s) && !/^\(.*\)$/.test(s))));
    expect([...statics].filter((s) => !ROUTE_SEGMENTS.has(s)).sort()).toEqual([]);
  });
  test("every screen in the app is still named in navigation breadcrumbs", () => {
    expect(routes.length).toBeGreaterThan(50);
    expect(routes.filter((r) => routeTemplate(r) === undefined)).toEqual([]);
  });
});
