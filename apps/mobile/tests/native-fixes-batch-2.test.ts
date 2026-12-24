// The second native batch: Rest over on time on Android, the Android widget redrawn without the app, the run
// notification's actions, the notification icon, dialog colours, no native touch breadcrumbs, and the leftovers from
// the reviews of the first batch. The rules are tested in packages/core; this pins where they are wired, including in
// the Kotlin and the config plugin, which no test here can run.
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { REST_ALERT_CHANNEL, REST_ALERT_ID, REST_SERVICE_LIMIT_MS, REST_SERVICE_MAX_MS } from "@4core/core/outside-app";

const root = join(import.meta.dir, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const src = (path: string) => read(join("src", path));
const KT = "modules/session-notification/android/src/main/java/com/fourcorenutrition/sessionnotification";
const WIDGET_KT = "modules/widget-refresh/android/src/main/java/com/fourcorenutrition/widgetrefresh";

function files(dir: string): string[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const path = join(dir, name);
    return statSync(join(root, path)).isDirectory() ? files(path) : [path];
  });
}

describe("the Rest over fix from the first batch stays in place", () => {
  it("runs schedules and cancels one after another, so a late cancel never takes the next rest's alert", () => {
    expect(src("lib/rest-timer.ts")).toContain("const inTurn = (step: () => Promise<void>): Promise<void> => (queue = queue.then(step, step));");
  });

  it("cancels the alert to come when a rest ends only while the app is active", () => {
    expect(src("components/LiveWorkoutSync.tsx")).toContain("if (restEndsInApp(AppState.currentState)) void cancelRestEnd();");
  });

  it("cancels a late alert on return only when no rest is running", () => {
    expect(src("components/LiveWorkoutSync.tsx")).toContain("if (restEndsInApp(state) && !getLive()?.rest) void cancelRestEnd();");
  });
});

describe("Rest over on time on Android", () => {
  const service = read(`${KT}/RestTimerService.kt`);
  const module = read(`${KT}/SessionNotificationModule.kt`);
  const manifest = read("modules/session-notification/android/src/main/AndroidManifest.xml");

  it("asks the core rule whether the service carries the rest, and passes the alert's identifier and channel", () => {
    const lib = src("lib/outside-app.ts");
    expect(lib).toContain("restOverDelivery({ platform: Platform.OS, endsAt: o.endsAt, now: Date.now() })");
    expect(lib).toContain("overId: REST_ALERT_ID,");
    expect(lib).toContain("overChannelId: REST_ALERT_CHANNEL,");
    expect(REST_ALERT_ID).toBe("rest-end");
    expect(REST_ALERT_CHANNEL).toBe("rest-over");
  });

  it("keeps the Kotlin limits in step with core", () => {
    expect(service).toContain(`const val LIMIT_MS = ${REST_SERVICE_LIMIT_MS / 60_000} * 60_000L`);
    expect(service).toContain(`const val MAX_MS = LIMIT_MS - ${(REST_SERVICE_LIMIT_MS - REST_SERVICE_MAX_MS).toLocaleString("en-GB").replace(",", "_")}L`);
  });

  it("is a short foreground service: no exact alarm, no special use, no new permission screen", () => {
    expect(manifest).toContain('android:foregroundServiceType="shortService"');
    expect(manifest).toContain('android:exported="false"');
    expect(service).toContain("ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE");
    for (const file of [...files("modules"), ...files("plugins"), "app.config.ts"]) {
      if (!/\.(kt|xml|ts|js|gradle)$/.test(file)) continue;
      const text = read(file);
      expect({ file, specialUse: /specialUse|SPECIAL_USE/.test(text) }).toEqual({ file, specialUse: false });
      expect({ file, exact: /SCHEDULE_EXACT_ALARM|USE_EXACT_ALARM|setExact|setAlarmClock/.test(text) }).toEqual({ file, exact: false });
    }
  });

  it("at zero takes the scheduled alert away and posts Rest over only with the app away, so it is told once", () => {
    const atZero = service.slice(service.indexOf("private fun restOver()"), service.indexOf("private fun appInFront()"));
    expect(atZero).toContain("NotificationsService.removeScheduledNotification(applicationContext, s.overId)");
    expect(atZero).toContain("if (!appInFront()) SessionNotifications.postRestOver(applicationContext, s)");
    // Posted with the scheduled alert's tag and id, so it can only ever replace it, and lib/rest-timer.ts clears it.
    expect(read(`${KT}/SessionNotifications.kt`)).toContain("return post(context, spec.overId, REST_OVER_NOTIFY_ID, builder.build())");
    expect(src("lib/rest-timer.ts")).toContain("const ids = new Set([REST_ALERT_ID, ...shown.filter");
  });

  it("stops on Android's timeout and leaves the alert as the backup", () => {
    expect(service).toContain("override fun onTimeout(startId: Int) {");
    expect(service).toContain("override fun onTimeout(startId: Int, fgsType: Int) {");
  });

  it("is stopped by everything that ends a rest: skip, a changed length, Finish, auto-finish and sign-out", () => {
    // All of them reach clearRest through restActivity.end() or hideOutside() (lib/outside-app.ts).
    expect(module).toContain('Function("clearRest") { clearRest() }');
    expect(module.slice(module.indexOf("private fun clearRest()"))).toMatch(/^private fun clearRest\(\) \{\n\s+RestTimerService\.stop\(context\)/);
    // A rest made longer than the service may carry hands the countdown over and stops it.
    expect(module).toContain("RestTimerService.stop(context, keepNotification = true)");
    expect(src("components/LiveWorkoutSync.tsx")).toContain("restActivity.end();");
    const train = src("data/train.ts");
    expect(train.match(/restActivity\.end\(\);/g)?.length).toBe(2);
  });

  it("keeps the processor awake no longer than the service may run", () => {
    expect(service).toContain("lock.acquire(ms.coerceAtMost(LIMIT_MS))");
  });
});

describe("the run notification's actions", () => {
  it("posts the core's actions: Pause in place, Resume and Finish through the run screen", () => {
    expect(src("lib/outside-app.ts")).toContain("actions: o.actions,");
    const module = read(`${KT}/SessionNotificationModule.kt`);
    expect(module).toContain("builder.addAction(0, action.label, it)");
    expect(module).toContain("RunActionReceiver.ACTION_PAUSE");
    expect(read("modules/session-notification/android/src/main/AndroidManifest.xml")).toContain("RunActionReceiver");
  });

  it("pauses with the recorder's own pause", () => {
    const sync = src("components/GpsSessionSync.tsx");
    expect(sync).toContain("onRunNotificationPause(() => {");
    expect(sync).toContain('if (r && r.status !== "paused") void pauseGpsSession();');
  });

  it("resumes and finishes on the run screen, with the same Finish and its question", () => {
    const run = src("app/run/index.tsx");
    expect(run).toContain("const fromNotification = runActionFromLink(action);");
    expect(run).toContain('if (fromNotification === "resume" && run.status === "paused") void resumeGpsSession();');
    expect(run).toContain('if (fromNotification === "finish") finish();');
    // The same finish the run screen's button calls.
    expect(run).toContain('onPress={finish} wide />');
  });
});

describe("the Android widget without the app", () => {
  it("says Today, and shows the Cores at 0 when drawn on a later day than its figures", () => {
    const widget = src("widgets/TodayCoresAndroid.tsx");
    expect(widget).not.toContain("dayTitle");
    expect(widget).not.toContain("dayShort");
    expect(widget).toContain("{`${props.title}   `}");
    expect(widget.match(/const cores = props\.day === today \? props\.cores : props\.newDayCores;/g)?.length).toBe(2);
    expect(widget).not.toContain("props.cores.map(");
  });

  it("sets the midnight redraw whenever the app gives it new figures", () => {
    expect(src("lib/home-widget.ts")).toContain("WidgetRefresh?.armMidnight();");
  });

  it("redraws natively: at midnight without the exact alarm permission, on time and language changes, and on a light or dark switch", () => {
    const refresh = read(`${WIDGET_KT}/WidgetRefresh.kt`);
    expect(refresh).toContain("alarms.setWindow(AlarmManager.RTC, next.timeInMillis, WINDOW_MS, midnight(app))");
    expect(refresh).toContain("AppWidgetManager.ACTION_APPWIDGET_UPDATE");
    const manifest = read("modules/widget-refresh/android/src/main/AndroidManifest.xml");
    for (const action of ["TIME_SET", "TIMEZONE_CHANGED", "LOCALE_CHANGED", "BOOT_COMPLETED", "MY_PACKAGE_REPLACED"]) expect(manifest).toContain(`android.intent.action.${action}`);
    expect(read(`${WIDGET_KT}/WidgetRefreshModule.kt`)).toContain("Intent.ACTION_CONFIGURATION_CHANGED");
  });
});

describe("the config plugin", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const plugin = require("../plugins/with-native-fixes.js");

  it("gives every notification the 4Core mark and the brand purple", () => {
    expect(plugin.META["expo.modules.notifications.default_notification_icon"]).toBe("@drawable/fourcore_session_icon");
    expect(plugin.META["com.google.firebase.messaging.default_notification_icon"]).toBe("@drawable/fourcore_session_icon");
    expect(plugin.META["expo.modules.notifications.default_notification_color"]).toBe("@color/fourcore_notification_colour");
    // The mark already in the module, drawn from the site's favicon: no new logo.
    expect(read("modules/session-notification/android/src/main/res/drawable/fourcore_session_icon.xml")).toContain("The 4Core mark");
  });

  it("turns off the Sentry Android SDK's own touch breadcrumbs", () => {
    expect(plugin.SENTRY_TOUCH).toBe("io.sentry.breadcrumbs.user-interaction");
    expect(read("plugins/with-native-fixes.js")).toContain('addMetaDataItemToMainApplication(app, SENTRY_TOUCH, "false")');
  });

  it("adds the picker preview and the 30-minute update to the widget info expo-widgets writes", () => {
    const info = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
  android:minWidth="250dp"
  android:updatePeriodMillis="0"
  android:widgetCategory="home_screen" />
`;
    const out = plugin.patchWidgetInfo(info, "fourcore_widget_preview");
    expect(out).toContain('xmlns:android="http://schemas.android.com/apk/res/android"\n  android:previewLayout="@layout/fourcore_widget_preview"');
    expect(out).toContain('android:updatePeriodMillis="1800000"');
    // Run twice (a second prebuild), still one preview.
    expect(plugin.patchWidgetInfo(out, "fourcore_widget_preview").match(/previewLayout/g)).toHaveLength(1);
  });

  it("takes every colour from the tokens, and runs after expo-widgets", () => {
    expect(read("plugins/with-native-fixes.js")).not.toMatch(/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})(?![0-9a-z_])/i);
    const config = read("app.config.ts");
    expect(config).toContain('import { coreColours, coreTextColours, palette } from "./src/ui/tokens.ts";');
    expect(config.indexOf('"./plugins/with-native-fixes"')).toBeGreaterThan(config.indexOf('"expo-widgets",'));
  });

  it("makes dialogs follow light and dark, with purple buttons", () => {
    const text = read("plugins/with-native-fixes.js");
    expect(text).toContain('parent: "Theme.AppCompat.DayNight.Dialog.Alert"');
    expect(text).toContain('name: "colorAccent", value: "@color/fourcore_alert_accent"');
    expect(read("app.config.ts")).toContain("alertAccent: palette[mode].accentText,");
  });
});

describe("leftovers from the first batch's reviews", () => {
  it("counts the friends and switch prompts as this phone's one ask, so Android never asks twice", () => {
    const push = src("lib/push.ts");
    expect(push.match(/await markOutsideAlertsAsked\(\);/g)?.length).toBe(2);
    // Before the primer shows, whatever the answer.
    for (const fn of ["export async function askForPush(", "export async function askForCoachPush("]) {
      const body = push.slice(push.indexOf(fn));
      expect(body.indexOf("await markOutsideAlertsAsked();")).toBeLessThan(body.indexOf("Alert.alert("));
    }
  });

  it("gives every switch the settings rows' on-colours: a white thumb on the mark purple", () => {
    const switches = files("src").filter((f) => /\.tsx$/.test(f) && read(f).includes("<Switch "));
    expect(switches.length).toBeGreaterThanOrEqual(3);
    for (const file of switches) {
      for (const tag of read(file).match(/<Switch [^>]*\/>/g) ?? []) expect({ file, ok: tag.includes("{...switchColours(") }).toEqual({ file, ok: true });
    }
  });
});
