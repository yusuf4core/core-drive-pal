// Usage analytics (PostHog), behind the member's consent. This is the only file that may send analytics or touch its
// random ID (tests/analytics-gate.test.ts checks). Nothing here runs, no ID exists and PostHog is never started until
// an adult member turns Usage analytics on in Privacy and safety (`analyticsSends` in core). Under 18s never send.
// Turning it off stops PostHog and deletes the ID. Without EXPO_PUBLIC_POSTHOG_KEY nothing is sent either.
//
// Only the spec's key events are sent, by name (`ANALYTICS_EVENTS` in core). The one exception is a permission prompt,
// which carries which permission and the answer. Never health, body, food or workout values. Events while consent is
// off are dropped, not kept for later. Consent and age are kept in step by useAnalyticsConsentSync
// (analytics-sync.ts), so screens and data hooks can call track() without importing data hooks from here.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { analyticsClientOptions, analyticsProperties, type AnalyticsEvent, type AnalyticsPermission, type AnalyticsProps } from "@4core/core/account";
import Constants from "expo-constants";
import { randomUUID } from "expo-crypto";
import PostHog from "posthog-react-native";

const ID_KEY = "4core.analytics.id";
const KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY ?? "";
// PostHog's EU cloud, as the privacy policy says.
const HOST = "https://eu.i.posthog.com";
let allowed = false;
let client: PostHog | null = null;

/** Turns analytics on or off. Off stops PostHog and deletes the random ID; on never makes one until something is sent. */
export async function setAnalyticsAllowed(on: boolean): Promise<void> {
  allowed = on;
  if (!on) await stopPostHog();
  if (!on) await AsyncStorage.removeItem(ID_KEY);
}

/** Stops PostHog and forgets its in-memory state, so nothing more is sent. */
async function stopPostHog(): Promise<void> {
  const was = client;
  client = null;
  if (!was) return;
  was.reset();
  await was.optOut().catch(() => undefined);
}

/** The random ID, made the first time it is needed, and only while analytics is allowed. */
async function analyticsId(): Promise<string | null> {
  if (!allowed) return null;
  const saved = await AsyncStorage.getItem(ID_KEY);
  if (saved) return saved;
  const id = randomUUID();
  await AsyncStorage.setItem(ID_KEY, id);
  return id;
}

/**
 * PostHog, started on first use with our random ID, kept in memory only. The options are `analyticsClientOptions` in
 * core: an event carries its name, the random ID, its own random UUID and time, the app version and, for a permission
 * prompt, the permission and answer. No device model, OS, locale, time zone, screen size or session, no person
 * profile, and no app lifecycle, screen, replay, flag or error events. Every event carries `$geoip_disable`, which asks
 * PostHog not to look up a location from the IP address; PostHog decides that on its servers, so the project setting
 * is the backstop. The requests still reach PostHog from the phone’s IP address (discarding it is a project setting).
 * Besides the events, the SDK makes one request when it starts, for the project’s remote config
 * (`GET /array/<project key>/config`): it carries only the IP address and the SDK’s User-Agent, and the installed SDK
 * (5.4.4) has no option to turn it off.
 */
function posthog(id: string): PostHog | null {
  if (!KEY) return null;
  client ??= new PostHog(KEY, {
    host: HOST,
    bootstrap: { distinctId: id },
    ...analyticsClientOptions(Constants.expoConfig?.version ?? null),
  });
  return client;
}

/** Records one of the key events. Does nothing without consent, for under 18s, or without a PostHog key. */
export async function track(event: AnalyticsEvent, props?: AnalyticsProps): Promise<void> {
  if (!allowed) return;
  const id = await analyticsId();
  if (!id || !allowed) return;
  posthog(id)?.capture(event, analyticsProperties(event, props));
}

/** Records how a system permission prompt went. */
export function trackPrompt(permission: AnalyticsPermission, granted: boolean): void {
  void track("permission_prompt", { permission, result: granted ? "granted" : "denied" });
}
