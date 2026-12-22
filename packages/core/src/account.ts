// Your data and your account: the rules behind Export my data and Delete account. Pure.

/** The export's file name, dated by the member's own day: 4core-data-2026-12-12.json. */
import { t as tx, locale } from "./i18n.ts";
export function exportFileName(localDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(localDate)) throw new Error(`Not a date: ${localDate}`);
  return `4core-data-${localDate}.json`;
}

/** What delete-account answers. */
export type DeleteAccountResult = { deleted?: boolean; leftovers?: readonly string[]; error?: string };

/** Deleted only when the server says so and found nothing of theirs left behind. */
export function accountDeleted(result: DeleteAccountResult | null | undefined): boolean {
  return result?.deleted === true && (result.leftovers ?? []).length === 0;
}

/**
 * Deleting an account runs in steps, each safe to run again: files, then the auth user (which cascades to every row),
 * then a check for rows left behind. A second call finishes whatever the first did not.
 */
export type DeletionStep = "caller" | "files" | "auth-user" | "leftovers";

/** Tries per step before the deletion is reported as not finished. */
export const DELETE_ATTEMPTS = 3;

/** Wait before try number `attempt` (2 or 3): long enough for a stalled database to recover, short for the person waiting. */
export function deleteRetryDelayMs(attempt: number): number {
  return attempt <= 1 ? 0 : attempt === 2 ? 500 : 2000;
}

/**
 * What Supabase Auth's answer about the caller's token means for Delete account. Auth checks the token's signature
 * before it looks the user up, so "user not found" means a real token for an account that is already gone: a
 * repeat call that should finish the job. A timeout or server error is not the caller's fault and is worth retrying.
 */
export type DeletionCaller = "signed-in" | "already-deleted" | "unreachable" | "signed-out";
export function deletionCaller(answer: { user: boolean; status?: number; code?: string }): DeletionCaller {
  if (answer.user) return "signed-in";
  if (answer.code === "user_not_found") return "already-deleted";
  if (answer.status === undefined || answer.status >= 500 || answer.status === 0 || answer.code === "request_timeout") return "unreachable";
  return "signed-out";
}

/** What the member sees when a step could not be finished. The team has been alerted and the button can be pressed again. */
export function deletionIncompleteMessage(step: DeletionStep): string {
  if (step === "caller") return tx("common:account.couldNotReach4coreTo");
  return tx("common:account.yourAccountIsNotFully");
}

/** The alert email for a deletion that stopped part way. Holds the account ID only: no name, email or content. */
export function deletionAlertText(x: { userId: string; step: DeletionStep; error: string; filesDeleted: number; authUserGone: boolean }): string {
  return [
    tx("common:account.deletingAccountStoppedAtThe", { userId: x.userId, step: x.step, DELETE_ATTEMPTS }),
    tx("common:account.error", { error: x.error }),
    (x.authUserGone ? tx("common:account.doneSoFarFileDeletedDeleted", { count: x.filesDeleted }) : tx("common:account.doneSoFarFileDeletedNotDeletedYet", { count: x.filesDeleted })),
    "",
    tx("common:account.theMemberWasToldTo"),
    tx("common:account.deleteTheirFoldersInThe"),
  ].join("\n");
}

/** How many rows and files an export holds, for the line under the button. */
export function exportSummary(data: { tables: Record<string, readonly unknown[]>; files: readonly unknown[] }): string {
  const rows = Object.values(data.tables).reduce((n, t) => n + t.length, 0);
  const records = tx("common:account.record", { count: rows, rows: rows.toLocaleString(locale()) });
  return data.files.length === 0 ? records : tx("common:account.recordsAndPhotos", { records, count: data.files.length });
}

export type ConsentKind = "terms" | "privacy" | "health_data" | "marketing" | "analytics" | "ai_coach";
export type ConsentRecord = { kind: ConsentKind; granted: boolean; created_at: string };

/** Each consent's current answer: the newest record wins. A kind never asked is left out. */
export function currentConsents(records: readonly ConsentRecord[]): Partial<Record<ConsentKind, boolean>> {
  const newest = new Map<ConsentKind, ConsentRecord>();
  for (const r of records) {
    const seen = newest.get(r.kind);
    if (!seen || r.created_at > seen.created_at) newest.set(r.kind, r);
  }
  return Object.fromEntries([...newest].map(([kind, r]) => [kind, r.granted]));
}

/** The Usage analytics switch: its label and the one line under it. */
export const ANALYTICS_CONSENT = {
  get label() { return tx("common:account.usageAnalytics"); },
  get detail() { return tx("common:account.whichScreensAndFeaturesYou"); },
} as const;

/**
 * Analytics may run, and may make or keep its random ID, only once the member has turned Usage analytics on.
 * Off until then for everyone, under 18s included: no answer, or an unknown one, is off.
 */
export function analyticsAllowed(consents: Partial<Record<ConsentKind, boolean>> | null | undefined): boolean {
  return consents?.analytics === true;
}

/** The profile's age band, as the database keeps it. */
export type AgeBand = "16-17" | "18+";

/** Usage analytics is offered to adults only: under 18s never see the switch and never send anything. */
export function analyticsOffered(ageBand: AgeBand | null | undefined): boolean {
  return ageBand === "18+";
}

/** Whether analytics may send now: an adult who has turned Usage analytics on. Anything unknown is off. */
export function analyticsSends(consents: Partial<Record<ConsentKind, boolean>> | null | undefined, ageBand: AgeBand | null | undefined): boolean {
  return analyticsOffered(ageBand) && analyticsAllowed(consents);
}

/**
 * The events analytics may send: the spec's key events, by name only. Nothing else goes with an event except a
 * permission prompt's permission and answer, so no food, body, workout or health values can leave the phone.
 */
export const ANALYTICS_EVENTS = [
  "onboarding_step",
  "first_core_started",
  "account_created",
  "log_food",
  "log_water",
  "workout_started",
  "workout_finished",
  "cardio_finished",
  "core_closed",
  "all_cores_closed",
  "streak_milestone",
  "share_opened",
  "share_sent",
  "invite_accepted",
  "group_joined",
  "coach_asked",
  "permission_prompt",
  // 4Core Plus (adults only: analyticsSends already keeps under 18s out). Names only: never a price, plan or store.
  "plus_paywall_seen",
  "plus_purchase_started",
  "plus_purchase_done",
  "plus_restore",
] as const;
export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[number];

/** The permissions a prompt can ask for, and how it went. */
export type AnalyticsPermission = "notifications" | "camera" | "location" | "photos" | "microphone";
export type AnalyticsProps = { permission: AnalyticsPermission; result: "granted" | "denied" };

/** The properties sent with an event: only a permission prompt has any, and only its two fixed words. */
export function analyticsProperties(event: AnalyticsEvent, props?: AnalyticsProps): Record<string, string> {
  if (event !== "permission_prompt" || !props) return {};
  return { permission: props.permission, result: props.result };
}

/**
 * The only properties an analytics event may carry: the app version, a permission prompt's two words, and the flag
 * that tells PostHog not to look up a location from the IP address. The event name, the random ID, the event's own
 * random UUID and its time travel outside the properties. Everything else the SDK adds (device model, maker, OS and
 * version, locale, time zone, screen size, app language, session ID, SDK name, feature flags, replay debug keys) is
 * removed before the event is queued.
 */
export const ANALYTICS_KEPT_PROPERTIES = ["$app_version", "$geoip_disable", "permission", "result"] as const;

/** An event as PostHog's before_send hook sees it (posthog-react-native's CaptureEvent). */
export type AnalyticsOutgoingEvent = {
  event: string;
  properties?: Record<string, unknown>;
  $set?: Record<string, unknown>;
  $set_once?: Record<string, unknown>;
};

/**
 * PostHog's before_send hook: drops any event that is not one of ours (app lifecycle, screens, exceptions, flags),
 * keeps only ANALYTICS_KEPT_PROPERTIES, never sets person properties, and always turns the location lookup off.
 */
export function analyticsBeforeSend<T extends AnalyticsOutgoingEvent>(event: T): T | null {
  if (!(ANALYTICS_EVENTS as readonly string[]).includes(event.event)) return null;
  const from = event.properties ?? {};
  const properties: Record<string, unknown> = {};
  for (const key of ANALYTICS_KEPT_PROPERTIES) {
    const value = from[key];
    if (typeof value === "string" && value) properties[key] = value;
  }
  properties["$geoip_disable"] = true;
  return { ...event, properties, $set: undefined, $set_once: undefined };
}

/**
 * How the PostHog client is set up (posthog-react-native 5.x option names, checked against its source). In memory
 * only, no person profiles, no location lookup, no app lifecycle events, autocapture, session replay, surveys,
 * feature flags or error capture. The app properties are the app version and nothing else, so the SDK never reads
 * the device model, maker, OS, locale or time zone; before_send then strips what the SDK adds itself.
 */
export function analyticsClientOptions(appVersion: string | null) {
  return {
    persistence: "memory" as const,
    personProfiles: "never" as const,
    disableGeoip: true,
    captureAppLifecycleEvents: false,
    enableSessionReplay: false,
    disableSurveys: true,
    preloadFeatureFlags: false,
    disableRemoteFeatureFlags: true,
    sendFeatureFlagEvent: false,
    setDefaultPersonProperties: false,
    errorTracking: { autocapture: false },
    // An object, not a function: the SDK then never builds its own device properties. A null time zone also keeps
    // the phone's time zone off any request.
    customAppProperties: { $app_version: appVersion, $timezone: null },
    before_send: analyticsBeforeSend,
  };
}
