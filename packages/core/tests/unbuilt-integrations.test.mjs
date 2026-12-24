import { describe, expect, it } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { CHALLENGES } from "../src/challenges.ts";
import { BADGES } from "../src/game.ts";
import { comparisonRows, laterComparisonRows } from "../src/plus-offers.ts";
import { buildGettingStartedItems } from "../src/onboarding.ts";

// Member copy names only apps 4Core connects to today (Strava, Google Health, Health Connect). Apple can reject an app
// that mentions Apple Health or HealthKit without using it. When Apple Health or Garmin is built, take its name off
// this list in the same change that adds the wording.
const NOT_CONNECTED = [/Apple Health/i, /HealthKit/i, /Garmin/i, /Apple Watch/i, /Whoop/i, /Oura/i];
// One exception, asked for by the owner (24 December 2026): the 4Core Plus paywall's Whoop and Oura row, which is
// always tagged “Coming later” (laterComparisonRows in plus-offers.ts, checked below) and has no entry point anywhere.
const LATER_ROW = /^[a-zA-Z-]+\/plus\.json\.compare\.wearables\./;

describe("Apps 4Core does not connect to yet", () => {
  it("are not named in any language file", () => {
    const dir = new URL("../languages/", import.meta.url);
    const found = [];
    const walk = (node, path) => {
      if (typeof node === "string") {
        if (NOT_CONNECTED.some((re) => re.test(node)) && !LATER_ROW.test(path)) found.push(`${path}: ${node}`);
      } else if (node && typeof node === "object") {
        for (const [k, v] of Object.entries(node)) walk(v, `${path}.${k}`);
      }
    };
    for (const lang of readdirSync(dir)) {
      for (const file of readdirSync(new URL(`${lang}/`, dir)).filter((f) => f.endsWith(".json"))) {
        walk(JSON.parse(readFileSync(new URL(`${lang}/${file}`, dir), "utf8")), `${lang}/${file}`);
      }
    }
    expect(found).toEqual([]);
  });

  it("the one exception is the paywall's Whoop and Oura row, and only while it is tagged Coming later", () => {
    expect(laterComparisonRows()).toContain("wearables");
    const row = comparisonRows().find((r) => r.id === "wearables");
    expect(row?.tag).toBe("Coming later");
    expect(row?.built).toBe(false);
  });

  it("Metrics names no watch and no fixed app: the apps to connect come from metricsAppNames, so Health Connect shows only once it is live", () => {
    const metrics = readFileSync(new URL("../languages/en-GB/metrics.json", import.meta.url), "utf8");
    expect(metrics).not.toMatch(/watch/i);
    expect(metrics).not.toMatch(/Health Connect|Google Health|Strava/);
  });

  it("the Synced up badge, the steps challenge and the getting started item ask for any connected app", () => {
    expect(BADGES.find((b) => b.id === "explorer-wearable")?.how).toBe("Connect a watch or app");
    expect(CHALLENGES.find((c) => c.id === "steps-10k")?.how).toBe("Steps come from your health app.");
    const items = buildGettingStartedItems({ age: 30, waterMlToday: 0, hasConnectedApp: false, remindersEnabled: false, hasFriendsOrCrew: false, profilePersonalised: false, hasAskedCoach: false });
    expect(items.find((i) => i.id === "connect-health")?.label).toBe("Connect a watch or app");
  });
});
