// Health Connect on Android, read only. This plugin does all of the native setup (the package's own plugin is not used,
// as it sends the privacy policy link to the home screen):
// - the read permissions 4Core asks for (HEALTH_CONNECT_READS in packages/core/src/activity-sources.ts, kept in step by
//   tests/health-connect-config.test.ts). No write permission is ever added.
// - the permission delegate in MainActivity, which react-native-health-connect needs to show Android's permission sheet.
// - the privacy policy link in Health Connect's permission screens: HealthPermissionsRationaleActivity opens 4Core's
//   privacy policy and closes. Through Android 13 it is reached by the ACTION_SHOW_PERMISSIONS_RATIONALE intent; from
//   Android 14 by the VIEW_PERMISSION_USAGE activity alias, which only the system may start. Play review checks both.
const { AndroidConfig, withAndroidManifest, withDangerousMod, withMainActivity } = require("expo/config-plugins");
const fs = require("node:fs");
const path = require("node:path");

const READS = ["EXERCISE", "DISTANCE", "TOTAL_CALORIES_BURNED", "HEART_RATE", "STEPS", "SLEEP", "RESTING_HEART_RATE", "HEART_RATE_VARIABILITY", "WEIGHT", "BODY_FAT"];
const PERMISSIONS = READS.map((r) => `android.permission.health.READ_${r}`);
/** The same as PRIVACY_URL in src/lib/support.ts (the config test checks). */
const PRIVACY_URL = "https://app.4corefuel.com/privacy";
const RATIONALE_ACTION = "androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE";
const ACTIVITY = "HealthPermissionsRationaleActivity";
const ALIAS = "ViewPermissionUsageActivity";
const IMPORT = "import dev.matinzd.healthconnect.permissions.HealthConnectPermissionDelegate";
const CALL = "HealthConnectPermissionDelegate.setPermissionDelegate(this)";

const activitySource = (pkg) => `package ${pkg}

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle

/**
 * Health Connect's privacy policy link (written by plugins/with-health-connect.js). Opens 4Core's privacy policy and
 * closes, so the member lands on the policy, not the home screen.
 */
class ${ACTIVITY} : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    try {
      startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(PRIVACY_URL)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (_: Exception) {
      // No browser on the phone: nothing to open.
    }
    finish()
  }

  companion object {
    const val PRIVACY_URL = "${PRIVACY_URL}"
  }
}
`;

function withDelegate(config) {
  return withMainActivity(config, (c) => {
    let src = c.modResults.contents;
    if (c.modResults.language !== "kt") throw new Error("with-health-connect: MainActivity must be Kotlin");
    if (!src.includes(IMPORT)) src = src.replace(/^(package [^\n]+\n)/, `$1\n${IMPORT}\n`);
    if (!src.includes(CALL)) {
      const next = src.replace(/(super\.onCreate\([^)]*\)\s*\n)/, `$1    ${CALL}\n`);
      if (next === src) throw new Error("with-health-connect: no super.onCreate in MainActivity");
      src = next;
    }
    c.modResults.contents = src;
    return c;
  });
}

function withRationaleActivityFile(config) {
  return withDangerousMod(config, ["android", (c) => {
    const pkg = c.android?.package;
    if (!pkg) throw new Error("with-health-connect: android.package is not set");
    const dir = path.join(c.modRequest.platformProjectRoot, "app/src/main/java", ...pkg.split("."));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `${ACTIVITY}.kt`), activitySource(pkg));
    return c;
  }]);
}

const hasAction = (filters, name) => (filters ?? []).some((f) => (f.action ?? []).some((a) => a.$["android:name"] === name));

function withManifest(config) {
  return withAndroidManifest(config, (c) => {
    AndroidConfig.Permissions.ensurePermissions(c.modResults, PERMISSIONS);
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults);
    const main = AndroidConfig.Manifest.getMainActivityOrThrow(c.modResults);
    // Nothing about Health Connect's link goes to the main activity.
    if (main["intent-filter"]) main["intent-filter"] = main["intent-filter"].filter((f) => !hasAction([f], RATIONALE_ACTION));
    app.activity = (app.activity ?? []).filter((a) => a.$["android:name"] !== `.${ACTIVITY}`);
    app.activity.push({
      $: { "android:name": `.${ACTIVITY}`, "android:exported": "true", "android:excludeFromRecents": "true", "android:noHistory": "true", "android:theme": "@android:style/Theme.Translucent.NoTitleBar" },
      "intent-filter": [{ action: [{ $: { "android:name": RATIONALE_ACTION } }] }],
    });
    app["activity-alias"] = (app["activity-alias"] ?? []).filter((a) => a.$["android:name"] !== ALIAS);
    app["activity-alias"].push({
      $: { "android:name": ALIAS, "android:exported": "true", "android:targetActivity": `.${ACTIVITY}`, "android:permission": "android.permission.START_VIEW_PERMISSION_USAGE" },
      "intent-filter": [{ action: [{ $: { "android:name": "android.intent.action.VIEW_PERMISSION_USAGE" } }], category: [{ $: { "android:name": "android.intent.category.HEALTH_PERMISSIONS" } }] }],
    });
    return c;
  });
}

module.exports = (config) => withRationaleActivityFile(withDelegate(withManifest(config)));
module.exports.PERMISSIONS = PERMISSIONS;
module.exports.PRIVACY_URL = PRIVACY_URL;
