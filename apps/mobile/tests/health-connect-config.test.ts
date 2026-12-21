// Health Connect is read only, and Android shows only what 4Core asks for. The manifest permissions the config plugin
// adds must be exactly the record types core reads (HEALTH_CONNECT_READS), read and never write.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { HEALTH_CONNECT_READS } from "../../../packages/core/src/activity-sources";

const root = join(import.meta.dir, "..");
const { PERMISSIONS, PRIVACY_URL } = require("../plugins/with-health-connect.js") as { PERMISSIONS: string[]; PRIVACY_URL: string };

const PERMISSION_OF: Record<(typeof HEALTH_CONNECT_READS)[number]["id"], string> = {
  ExerciseSession: "EXERCISE",
  Distance: "DISTANCE",
  TotalCaloriesBurned: "TOTAL_CALORIES_BURNED",
  HeartRate: "HEART_RATE",
  Steps: "STEPS",
  SleepSession: "SLEEP",
  RestingHeartRate: "RESTING_HEART_RATE",
  HeartRateVariabilityRmssd: "HEART_RATE_VARIABILITY",
  Weight: "WEIGHT",
  BodyFat: "BODY_FAT",
};

describe("Health Connect config", () => {
  test("the manifest asks to read exactly what core reads", () => {
    expect([...PERMISSIONS].sort()).toEqual(HEALTH_CONNECT_READS.map((r) => `android.permission.health.READ_${PERMISSION_OF[r.id]}`).sort());
  });

  test("never a write permission", () => {
    expect(PERMISSIONS.some((p) => p.includes("WRITE"))).toBe(false);
    expect(readFileSync(join(root, "plugins/with-health-connect.js"), "utf8")).not.toMatch(/health\.WRITE_/);
  });

  test("the app config loads our plugin, not the package's, and Android 8 or later", () => {
    const config = readFileSync(join(root, "app.config.ts"), "utf8");
    expect(config).toContain('"./plugins/with-health-connect"');
    // The package's plugin sends Health Connect's privacy policy link to the home screen.
    expect(config).not.toMatch(/^\s*"react-native-health-connect",?$/m);
    expect(config).toMatch(/minSdkVersion: 26/);
  });

  test("Health Connect's privacy policy link opens the same privacy policy as the app", () => {
    const support = readFileSync(join(root, "src/lib/support.ts"), "utf8");
    expect(support).toContain(`PRIVACY_URL = "${PRIVACY_URL}"`);
    const plugin = readFileSync(join(root, "plugins/with-health-connect.js"), "utf8");
    expect(plugin).toContain("androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE");
    expect(plugin).toContain("android.intent.action.VIEW_PERMISSION_USAGE");
    expect(plugin).toContain("android.intent.category.HEALTH_PERMISSIONS");
    expect(plugin).toContain("android.permission.START_VIEW_PERMISSION_USAGE");
  });
});
