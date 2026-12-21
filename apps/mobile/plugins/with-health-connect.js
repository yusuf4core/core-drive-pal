// Health Connect on Android, read only. Adds the read permissions 4Core asks for (HEALTH_CONNECT_READS in
// packages/core/src/activity-sources.ts, kept in step by tests/health-connect-config.test.ts) and sets the permission
// delegate in MainActivity, which react-native-health-connect needs to show Android's permission sheet. Its own plugin
// adds the privacy policy link Health Connect shows; this adds what that plugin leaves out. No write permission is
// ever added.
const { AndroidConfig, withAndroidManifest, withMainActivity } = require("expo/config-plugins");

const READS = ["EXERCISE", "DISTANCE", "TOTAL_CALORIES_BURNED", "HEART_RATE", "STEPS", "SLEEP", "RESTING_HEART_RATE", "HEART_RATE_VARIABILITY", "WEIGHT", "BODY_FAT"];
const PERMISSIONS = READS.map((r) => `android.permission.health.READ_${r}`);
const IMPORT = "import dev.matinzd.healthconnect.permissions.HealthConnectPermissionDelegate";
const CALL = "HealthConnectPermissionDelegate.setPermissionDelegate(this)";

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

function withReadPermissions(config) {
  return withAndroidManifest(config, (c) => {
    AndroidConfig.Permissions.ensurePermissions(c.modResults, PERMISSIONS);
    return c;
  });
}

module.exports = (config) => withDelegate(withReadPermissions(config));
module.exports.PERMISSIONS = PERMISSIONS;
