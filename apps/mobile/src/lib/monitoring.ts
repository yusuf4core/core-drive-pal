// Crash reports (Sentry). Off until EXPO_PUBLIC_SENTRY_DSN is set: without it nothing is started and the app runs as
// before.
//
// What a report may contain: the error's type and stack, its message with emails, quoted values, URLs, ids and long
// numbers taken out (scrubText in core), the device model and OS, the app version and update channel, and
// navigation breadcrumbs naming screens by their route template ("/food/[id]").
// What it may not contain: anything the member typed, tapped or was shown (no touch breadcrumbs, labels or text, so
// no food names, track titles, friends' names, messages or weights), route params, URLs or deep links, the user,
// network or console breadcrumbs, the phone's own name, screenshots or the view hierarchy. With sendDefaultPii off the
// SDK does not ask Sentry to keep the IP address; Sentry still sees it as the sender.
//
// The rules are crashBreadcrumb and scrubCrashEvent in packages/core/src/crash-report.ts. beforeBreadcrumb applies
// them to what the JavaScript side records, beforeSend again to the whole event (which by then also holds what the
// native layer recorded), and the native breadcrumb options below stop the native layer recording its own. Both hooks
// fail closed: if a rule throws, the breadcrumb or event is dropped (a throwing beforeSend would make the SDK send an
// event of its own that skips beforeSend).
//
// What these rules cannot reach (packages/core/src/crash-report.ts has the detail): a member's words with nothing
// around them in an error message (no quotes, no "@"), and crashes the native layer catches itself, which carry the
// native exception message unscrubbed, the native user (a random install id) and the native contexts.
import { crashBreadcrumb, scrubCrashEvent } from "@4core/core/crash-report";
import * as Sentry from "@sentry/react-native";
import * as Updates from "expo-updates";
import type { ComponentType } from "react";

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN ?? "";

export const monitoringOn = DSN !== "";

if (monitoringOn) {
  Sentry.init({
    dsn: DSN,
    // The EAS Update channel: development, preview or production.
    environment: Updates.channel || (__DEV__ ? "development" : "production"),
    sendDefaultPii: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    // No performance traces are sent. Being a number, it also switches on the SDK's Expo Router tracking, which is
    // what records the navigation breadcrumbs: without it, reports would carry no screens.
    tracesSampleRate: 0,
    // The native layer's own breadcrumbs: network requests (with their URLs), taps on native views, system and
    // lifecycle events. None of them is kept.
    enableNetworkBreadcrumbs: false,
    enableAutoBreadcrumbTracking: false,
    enableNetworkEventBreadcrumbs: false,
    enableActivityLifecycleBreadcrumbs: false,
    enableAppLifecycleBreadcrumbs: false,
    enableSystemEventBreadcrumbs: false,
    enableAppComponentBreadcrumbs: false,
    beforeBreadcrumb: (crumb) => {
      try {
        return crashBreadcrumb(crumb);
      } catch {
        return null;
      }
    },
    beforeSend: (event) => {
      try {
        return scrubCrashEvent(event);
      } catch {
        return null;
      }
    },
  });
}

/**
 * Wraps the root layout so Sentry sees errors. Without a DSN the layout is returned as it is. The touch boundary
 * Sentry.wrap adds is given a component tree of 0, so it reads no tapped element and records no tap or rage tap.
 */
export function withMonitoring<P extends Record<string, unknown>>(Root: ComponentType<P>): ComponentType<P> {
  return monitoringOn ? Sentry.wrap(Root, { touchEventBoundaryProps: { maxComponentTreeSize: 0, extractTextFromChildren: false, enableRageTapDetection: false } }) : Root;
}

/** Reports an error a screen caught and showed (route error boundaries). Does nothing without a DSN. */
export function reportError(error: unknown): void {
  if (monitoringOn) Sentry.captureException(error);
}

/** The test crash in Profile > Developer (development builds only): an uncaught error Sentry should show. */
export function testCrash(): never {
  throw new Error("4Core test crash");
}
