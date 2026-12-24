// No screen names Health Connect on iPhone, or on any phone while FEATURES.healthConnect is off. Every line that names it
// is read only from a file that shows it on Android with the flag on (healthConnectReady), or through
// health-app-names.ts in core, which picks a line without it on any other phone.
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { bodyFromAppsLine, burnBackLine, connectedAppsSummary, stepsChallengeLine } from "@4core/core/health-app-names";
import { importNoteLines, importNotes } from "@4core/core/csv";
import { tList } from "@4core/core/i18n";
import { FEATURES } from "../src/lib/features";

const root = join(import.meta.dir, "../../..");
const languages = join(root, "packages/core/languages/en-GB");

/** Every key whose words name Health Connect, as t() reads it: "screens:body.fromApps". */
function keysNamingIt(): string[] {
  const out: string[] = [];
  const walk = (o: unknown, ns: string, path: string[]) => {
    if (typeof o === "string") {
      if (o.includes("Health Connect")) out.push(`${ns}:${path.join(".")}`);
      return;
    }
    if (Array.isArray(o)) {
      if (o.some((x) => typeof x === "string" && x.includes("Health Connect"))) out.push(`${ns}:${path.join(".")}`);
      return;
    }
    if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) walk(v, ns, [...path, k]);
  };
  for (const f of readdirSync(languages)) walk(JSON.parse(readFileSync(join(languages, f), "utf8")), f.replace(/\.json$/, ""), []);
  return out;
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return files(p);
    return /\.tsx?$/.test(name) ? [p] : [];
  });
}

/** Where a line naming Health Connect may be read, and why that is safe. */
const ALLOWED: Record<string, string> = {
  "apps/mobile/src/app/settings/health-connect.tsx": "redirects to Connected apps unless healthConnectReady()",
  "apps/mobile/src/components/HealthConnectPrimer.tsx": "shown only from settings/health-connect.tsx and its development preview",
  "apps/mobile/src/app/settings/connected.tsx": "lists Health Connect only when healthConnectReady()",
  "packages/core/src/health-app-names.ts": "names it only when namesHealthConnect()",
  "packages/core/src/csv.ts": "names it only when importNotes was told the phone can connect it",
  "packages/core/src/activity-sources.ts": "the source of a workout that came from Health Connect, shown only on that workout",
};

describe("Health Connect is never named where it cannot be connected", () => {
  it("is off", () => expect(FEATURES.healthConnect).toBe(false));

  it("each line that names it is read only where it is gated", () => {
    const keys = keysNamingIt();
    expect(keys.length).toBeGreaterThan(0);
    const offenders: string[] = [];
    for (const file of [...files(join(root, "apps/mobile/src")), ...files(join(root, "packages/core/src"))]) {
      const rel = relative(root, file);
      if (ALLOWED[rel] || rel.startsWith("apps/mobile/src/app/dev/")) continue;
      const text = readFileSync(file, "utf8");
      for (const key of keys) if (text.includes(`"${key}"`) || text.includes(`\`${key}\``)) offenders.push(`${rel}: ${key}`);
    }
    expect(offenders).toEqual([]);
  });

  it("the lines on Privacy, Nutrition, Body metrics, the steps challenge and export leave it out on iPhone and with the flag off", () => {
    const apps = [{ provider: "google_health" as const, status: "connected" as const }, { provider: "health_connect" as const, status: "connected" as const }];
    for (const phone of [{ platform: "ios", healthConnect: true }, { platform: "ios", healthConnect: false }, { platform: "android", healthConnect: FEATURES.healthConnect }]) {
      const lines = [connectedAppsSummary(phone), burnBackLine(phone, "300 kcal"), bodyFromAppsLine(phone), stepsChallengeLine(phone)];
      for (const line of lines) expect(line).not.toContain("Health Connect");
    }
    expect(importNoteLines(importNotes(apps, { healthConnect: false })).join(" ")).not.toContain("Health Connect");
  });

  it("What’s new does not promise it", () => {
    expect(tList("common:whatsNew.v1_0_0").join(" ")).not.toContain("Health Connect");
  });

  it("screens ask lib/health-connect for this phone, never Platform alone", () => {
    for (const path of ["app/settings/privacy.tsx", "app/settings/nutrition.tsx", "app/body/index.tsx", "app/squad/challenge/new.tsx"]) {
      expect(readFileSync(join(import.meta.dir, "../src", path), "utf8")).toContain("healthAppPhone()");
    }
    expect(readFileSync(join(import.meta.dir, "../src/app/settings/export.tsx"), "utf8")).toContain("importNotes(apps.data, { healthConnect: healthConnectReady() })");
  });
});
