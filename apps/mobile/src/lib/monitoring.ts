// Crash reports (Sentry). Off until EXPO_PUBLIC_SENTRY_DSN is set: without it nothing is started and the app runs as
// before. Reports carry the error, the stack, the device and the app version. Never health, body, food or workout
// values: no personal data, no screenshots, and no network or console breadcrumbs (they can hold logged values), only
// navigation and taps.
import * as Sentry from "@sentry/react-native";
import * as Updates from "expo-updates";
import type { ComponentType } from "react";

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN ?? "";
const KEPT_BREADCRUMBS = new Set(["navigation", "touch", "ui.click"]);

export const monitoringOn = DSN !== "";

if (monitoringOn) {
  Sentry.init({
    dsn: DSN,
    // The EAS Update channel: development, preview or production.
    environment: Updates.channel || (__DEV__ ? "development" : "production"),
    sendDefaultPii: false,
    attachScreenshot: false,
    attachViewHierarchy: false,
    tracesSampleRate: 0,
    beforeBreadcrumb: (crumb) => (crumb.category && KEPT_BREADCRUMBS.has(crumb.category) ? crumb : null),
    beforeSend: (event) => {
      delete event.user;
      delete event.request;
      return event;
    },
  });
}

/** Wraps the root layout so Sentry sees errors and touches. Without a DSN the layout is returned as it is. */
export function withMonitoring<P extends Record<string, unknown>>(Root: ComponentType<P>): ComponentType<P> {
  return monitoringOn ? Sentry.wrap(Root) : Root;
}

/** Reports an error a screen caught and showed (route error boundaries). Does nothing without a DSN. */
export function reportError(error: unknown): void {
  if (monitoringOn) Sentry.captureException(error);
}

/** The test crash in Profile > Developer (development builds only): an uncaught error Sentry should show. */
export function testCrash(): never {
  throw new Error("4Core test crash");
}
