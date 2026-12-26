// The second native batch: Rest over on time on Android, the Android widget redrawn without the app, the run
// notification's actions, the notification icon, dialog colours, no native touch breadcrumbs, and the leftovers from
// the reviews of the first batch. The rules are tested in packages/core; this pins where they are wired, including in
// the Kotlin and the config plugin, which no test here can run.
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { REST_ALERT_CHANNEL, REST_ALERT_ID, REST_SERVICE_LIMIT_MS, REST_SERVICE_MAX_MS, restServiceStep } from "@4core/core/outside-app";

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
    // This rest's own alert: the identifier lib/rest-timer.ts schedules for the same end (restAlertId in core).
    expect(lib).toContain("overId: restAlertId(Platform.OS, o.endsAt),");
    expect(lib).toContain("overChannelId: REST_ALERT_CHANNEL,");
    expect(REST_ALERT_ID).toBe("rest-end");
    expect(REST_ALERT_CHANNEL).toBe("rest-over");
  });

  it("keeps the Kotlin limits and steps in step with core", () => {
    expect(service).toContain(`const val LIMIT_MS = ${REST_SERVICE_LIMIT_MS / 60_000} * 60_000L`);
    expect(service).toContain(`const val MAX_MS = LIMIT_MS - ${(REST_SERVICE_LIMIT_MS - REST_SERVICE_MAX_MS).toLocaleString("en-GB").replace(",", "_")}L`);
    // No age rule any more: whether the running service is in the foreground decides a restart.
    expect(service).not.toContain("RESTART_AFTER_MS");
    // restServiceStep, line for line.
    const step = service.slice(service.indexOf("internal fun step("), service.indexOf("internal fun show("));
    expect(step).toContain('if (left < 1_000 || left > MAX_MS) return "none"');
    expect(step).toContain('if (current == 0L || startedAt == 0L) return "start"');
    expect(step).toContain('if (endsAt - startedAt <= MAX_MS) return "keep"');
    expect(step).toContain('return if (inForeground == current) "restart" else "none"');
    const core = restServiceStep.toString();
    expect(core).toContain('return inForeground ? "restart" : "none";');
    expect(core).not.toContain("now - startedAt");
  });

  it("stops only a service that is in the foreground, and one asked to stop before that stops once it is", () => {
    // Marked right after startForeground returns, cleared in onDestroy (only its own mark).
    const start = service.slice(service.indexOf("override fun onStartCommand("), service.indexOf("private fun foreground("));
    expect(start).toContain("if (!foreground(next)) return START_NOT_STICKY\n    // In the foreground");
    expect(start.indexOf("inForeground = generation")).toBeGreaterThan(start.indexOf("if (!foreground(next))"));
    // Marked before the wanted stop is read; stop records it before reading the mark: one of the two always acts.
    expect(start.indexOf("inForeground = generation")).toBeLessThan(start.indexOf("val wanted = stopWanted"));
    expect(start).toContain("finish(keepNotification = wanted)");
    expect(service).toContain("if (inForeground == foregroundGeneration) inForeground = 0L");
    const stop = service.slice(service.indexOf("internal fun stop("));
    expect(stop.indexOf("stopWanted = keepNotification")).toBeLessThan(stop.indexOf("if (inForeground == 0L) return"));
    expect(stop.indexOf("if (inForeground == 0L) return")).toBeLessThan(stop.indexOf("context.startService(intent)"));
    // Restart stops the old one directly, so only when step found it in the foreground.
    expect(service.slice(service.indexOf("internal fun show("), service.indexOf("private fun begin("))).toContain('"restart" -> {');
  });

  it("clears a waiting stop before a new start is sent, and puts it back if the start was not sent", () => {
    const begin = service.slice(service.indexOf("private fun begin("), service.indexOf("private fun send("));
    // Cleared before the send, so the new service never reads an older stop.
    expect(begin.indexOf("val waiting = stopWanted")).toBeLessThan(begin.indexOf("stopWanted = null"));
    expect(begin.indexOf("stopWanted = null")).toBeLessThan(begin.indexOf("val ok = send(context, spec, generation, foreground = true)"));
    // Not sent: the start still on its way stops as it was asked to.
    expect(begin).toContain("if (!ok) {\n        forget(generation)\n        stopWanted = waiting\n      }");
  });

  it("stops whatever runs when asked, also a service whose state was cleared at zero just as a changed rest reached it", () => {
    const stop = service.slice(service.indexOf("internal fun stop("));
    expect(stop).toContain("if (current == 0L && inForeground == 0L) return");
    expect(stop).not.toContain("if (current == 0L) return");
  });

  it("always stops at zero, after posting, whatever posting did", () => {
    const atZero = service.slice(service.indexOf("private fun restOver()"), service.indexOf("private fun appInFront()"));
    expect(atZero).not.toContain("?: return");
    // The function's last line, outside the null check and after the guarded post.
    expect(atZero).toContain("    }\n    // Zero always ends here, whatever happened above.\n    finish(keepNotification = false)\n  }\n");
    expect(atZero.indexOf("} catch (e: Exception) {")).toBeLessThan(atZero.indexOf("// Zero always ends here"));
  });

  it("sets a start's generation before going to the foreground, so a failed start forgets its own state", () => {
    const start = service.slice(service.indexOf("override fun onStartCommand("), service.indexOf("private fun foreground("));
    expect(start.indexOf("generation = intent?.getLongExtra(EXTRA_GENERATION, 0L) ?: 0L")).toBeGreaterThan(-1);
    expect(start.indexOf("generation = intent?.getLongExtra(EXTRA_GENERATION, 0L) ?: 0L")).toBeLessThan(start.indexOf("if (!foreground(next))"));
  });

  it("gives each rest that needs it a fresh service, so back-to-back rests keep their full window", () => {
    const show = service.slice(service.indexOf("internal fun show("));
    expect(show).toContain('"restart" -> {');
    expect(show).toContain("context.stopService(Intent(context, RestTimerService::class.java))");
    // An old service stopping late never clears the new one's state.
    expect(service).toContain("if (generation != 0L && generation == current) {");
    expect(module).toContain("if (info.service && RestTimerService.show(context, spec)) return true");
  });

  it("goes to the foreground before anything that can fail, and never stops before it unless Android refused", () => {
    const start = service.slice(service.indexOf("override fun onStartCommand("), service.indexOf("private fun restOver()"));
    expect(start.indexOf("if (!foreground(next)) return START_NOT_STICKY")).toBeGreaterThan(-1);
    expect(start.indexOf("if (!foreground(next))")).toBeLessThan(start.indexOf("if (next == null)"));
    expect(start).toContain("?: SessionNotifications.plain(this, s)");
    expect(start).toContain("e is ForegroundServiceStartNotAllowedException");
  });

  it("has no public function that exposes an internal type (Kotlin refuses to compile it)", () => {
    const sources = files("modules").filter((f) => f.endsWith(".kt")).map(read);
    const internalTypes = sources.flatMap((t) => [...t.matchAll(/^internal (?:data )?(?:class|object) (\w+)/gm)].map((m) => m[1]));
    for (const text of sources) {
      for (const line of text.split("\n")) {
        const fn = line.match(/^\s*(?:override )?fun [^(]*\(([^)]*)\)\s*(?::\s*([\w<>?, ]+))?/);
        if (!fn || /^\s*(?:private|internal|protected)/.test(line)) continue;
        const inClassScope = !/^\s{6,}/.test(line);
        if (!inClassScope) continue;
        // The parameters, the declared return type, and an expression body's type (fun spec() = RestSpec(...)).
        const signature = line.slice(line.indexOf("fun "));
        for (const name of internalTypes) expect({ line: line.trim(), exposes: new RegExp(`\\b${name}\\b`).test(signature) }).toEqual({ line: line.trim(), exposes: false });
      }
    }
    // RestSpec is public, since RestInfo (a public record) returns it.
    expect(read(`${KT}/SessionNotifications.kt`)).toContain("\ndata class RestSpec(");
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

  it("at zero takes this rest's scheduled alert away and posts Rest over only with the app away, so it is told once", () => {
    const atZero = service.slice(service.indexOf("private fun restOver()"), service.indexOf("private fun appInFront()"));
    expect(atZero).toContain("NotificationsService.removeScheduledNotification(applicationContext, s.overId)");
    expect(atZero).toContain("if (!appInFront() && !showing) SessionNotifications.postRestOver(applicationContext, s)");
    const notifications = read(`${KT}/SessionNotifications.kt`);
    // Posted with the scheduled alert's tag and id, so it can only ever replace it, without a second sound.
    expect(notifications).toContain("return post(context, spec.overId, REST_OVER_NOTIFY_ID, builder.build())");
    expect(notifications.slice(notifications.indexOf("fun postRestOver("))).toContain(".setOnlyAlertOnce(true)");
    // Android: an identifier per rest, the earlier ones cancelled in turn first; cleared by every identifier used.
    const timer = src("lib/rest-timer.ts");
    expect(timer).toContain("if (plan.identifier !== REST_ALERT_ID) {\n    await cancel();\n    await dismissShown(plan.identifier);\n  }");
    expect(timer).toContain("const ids = restAlertsToDismiss([...scheduledIds, ...ours], showing, keep);");
  });

  it("keeps no more than one Rest over in the shade: a new rest takes the earlier ones away, in the same step", () => {
    const timer = src("lib/rest-timer.ts");
    const schedule = timer.slice(timer.indexOf("async function schedule("), timer.indexOf("async function cancel("));
    // In turn (schedule runs only through inTurn), after the cancel, and before the new alert is scheduled.
    expect(timer).toContain("return inTurn(() => schedule(endsAt, body));");
    expect(schedule.indexOf("await dismissShown(plan.identifier);")).toBeGreaterThan(schedule.indexOf("await cancel();"));
    expect(schedule.indexOf("await dismissShown(plan.identifier);")).toBeLessThan(schedule.indexOf("Notifications.scheduleNotificationAsync("));
    // The no-rest guard and the app-active check are unchanged.
    expect(schedule).toContain("if (!plan) return cancel();");
    expect(timer).toContain("const show = n.request.content.data?.kind !== REST_KIND || !restEndsInApp(AppState.currentState);");
    // The shade is read through expo, which names a Rest over the service posted before a restart in its foreign
    // form: isRestAlertId in core knows that form, so Finish and sign-out take it too.
    expect(timer).toContain("Notifications.dismissNotificationAsync(id)");
    expect(timer).toContain("await inTurn(() => dismissShown(null));");
    // Each identifier dismissed is forgotten after the dismiss (keep is never among them), so each rest sends a few.
    const dismiss = timer.slice(timer.indexOf("async function dismissShown("), timer.indexOf("export const restActivity"));
    expect(dismiss).toContain("for (const id of ids) scheduledIds.delete(id);");
    expect(dismiss.indexOf("Notifications.dismissNotificationAsync(id)")).toBeLessThan(dismiss.indexOf("scheduledIds.delete(id)"));
    expect(schedule.indexOf("await dismissShown(plan.identifier);")).toBeLessThan(schedule.indexOf("scheduledIds.add(plan.identifier);"));
    expect(src("lib/session-sign-out.ts")).toContain('import { clearRestAlerts } from "./rest-timer";');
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
  const module = read(`${KT}/SessionNotificationModule.kt`);

  it("posts the core's actions with this launch's token: Pause in place, Resume and Finish through the run screen", () => {
    const lib = src("lib/outside-app.ts");
    expect(lib).toContain("actions: o.actions,");
    expect(lib).toContain('const o = runOutside(r, now, Platform.OS === "android" ? runLinkToken() : "");');
    expect(lib).toContain("token ??= safe(() => randomUUID()) ?? \"\";");
    expect(module).toContain("builder.addAction(0, action.label, it)");
    expect(module).toContain("RunActionReceiver.ACTION_PAUSE");
    expect(read("modules/session-notification/android/src/main/AndroidManifest.xml")).toContain("RunActionReceiver");
  });

  it("never shows a Pause that does nothing: in place only on the location service's notification while the app listens", () => {
    expect(module).toContain("val inPlace = service != null && observing");
    expect(module).toContain('OnStartObserving(RUN_ACTION_EVENT) { observing = true }');
    expect(module).toContain('OnStopObserving(RUN_ACTION_EVENT) { observing = false }');
    // Otherwise the button opens the run screen with the token, which pauses there.
    expect(module).toContain("return if (action.url.isEmpty()) null else SessionNotifications.open(context, action.url, code)");
  });

  it("pauses with the recorder's own pause", () => {
    const sync = src("components/GpsSessionSync.tsx");
    expect(sync).toContain("onRunNotificationPause(() => {");
    expect(sync).toContain('if (r && r.status !== "paused") void pauseGpsSession();');
  });

  it("acts on a link only with this launch's token: any other link just opens the run screen", () => {
    const run = src("app/run/index.tsx");
    expect(run).toContain("const fromNotification = runLinkAction({ action, token }, runLinkToken());");
    expect(run).toContain('if (fromNotification === "pause" && run.status !== "paused") void pauseGpsSession();');
    expect(run).toContain('if (fromNotification === "resume" && run.status === "paused") void resumeGpsSession();');
    expect(run).toContain('if (fromNotification === "finish") finish();');
    expect(run).not.toContain("runActionFromLink(");
    // The same finish the run screen's button calls.
    expect(run).toContain('onPress={finish} wide />');
  });

  it("asks Finish? once and saves once, however often Finish is tapped", () => {
    const run = src("app/run/index.tsx");
    expect(run).toContain("if (asking.current || saving.current) return;");
    expect(run).toContain("{ cancelable: true, onDismiss: answered }");
    const data = src("data/run.ts");
    expect(data).toContain("const running = finishing.get(run.id);");
    expect(data).toContain("if (running) return running;");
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

  it("adds the picker preview to the widget info expo-widgets writes, and no periodic update", () => {
    const info = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
  android:minWidth="250dp"
  android:updatePeriodMillis="0"
  android:widgetCategory="home_screen" />
`;
    const out = plugin.patchWidgetInfo(info, "fourcore_widget_preview");
    expect(out).toContain('xmlns:android="http://schemas.android.com/apk/res/android"\n  android:previewLayout="@layout/fourcore_widget_preview"');
    // No wake-ups all day: the period stays as expo-widgets wrote it.
    expect(out).toContain('android:updatePeriodMillis="0"');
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
