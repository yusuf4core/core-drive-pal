// The member's app preferences from Settings: theme, units, motion, training defaults, notifications and help. Each
// is kept on the phone so it applies at once, and on the account (settings and notification_settings) so it follows
// the member to a new phone. Pure: reading, defaults and the columns each one is saved in.
import { t as tx } from "./i18n.ts";
import { readUnits, unitsForRegion, type Units } from "./units.ts";

export type ThemeChoice = "system" | "light" | "dark";
export const THEME_LABEL: Record<ThemeChoice, string> = { get system() { return tx("plan:preferences.matchSystem"); }, get light() { return tx("plan:preferences.light"); }, get dark() { return tx("plan:preferences.dark"); } };


export const NOTIFICATION_TYPES = [
  { id: "workoutReminders", get label() { return tx("plan:preferences.workoutReminders"); }, get detail() { return tx("plan:preferences.onYourTrainingDays"); } },
  { id: "water", get label() { return tx("plan:preferences.water"); }, get detail() { return tx("plan:preferences.aNudgeWhenYouRe"); } },
  { id: "streakAtRisk", get label() { return tx("plan:preferences.streakAtRisk"); }, get detail() { return tx("plan:preferences.beforeYourStreakEnds"); } },
  { id: "recaps", get label() { return tx("plan:preferences.recaps"); }, get detail() { return tx("plan:preferences.recapsDetail"); } },
  { id: "squadMessages", get label() { return tx("plan:preferences.squadMessages"); }, get detail() { return tx("plan:preferences.chatsWithFriendsAndGroups"); } },
  { id: "likesComments", get label() { return tx("plan:preferences.likesAndComments"); }, get detail() { return tx("plan:preferences.onYourPosts"); } },
  { id: "friendRequests", get label() { return tx("plan:preferences.friendRequests"); }, get detail() { return tx("plan:preferences.whenSomeoneAddsYou"); } },
  { id: "leagueResults", get label() { return tx("plan:preferences.leagueResults"); }, get detail() { return tx("plan:preferences.everyMonday"); } },
  { id: "challenges", get label() { return tx("plan:preferences.challenges"); }, get detail() { return tx("plan:preferences.invitesAndResults"); } },
  { id: "newsOffers", get label() { return tx("plan:preferences.newsAndOffers"); }, get detail() { return tx("plan:preferences.from4coreNowAndThen"); } },
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number]["id"];
export type NotificationPrefs = Record<NotificationType, boolean> & {
  quietHours: boolean;
  quietStart: string;
  quietEnd: string;
  /** An under 18 turned a social or messaging switch on themselves (push.ts SOCIAL_TYPES). Until then they get none. */
  socialChosen: boolean;
};

export type Prefs = {
  theme: ThemeChoice;
  units: Units;
  haptics: boolean;
  /** On top of the phone's own Reduce Motion: either one turns animation down. */
  reduceAnimations: boolean;
  shakeToReport: boolean;
  /** Fuel shows rings and words, no calorie or macro figures. */
  hideNumbers: boolean;
  /** Body metrics on Today and on Profile (body-metrics.ts). Hidden, they stay in Body metrics only. */
  bodyOnToday: boolean;
  bodyOnProfile: boolean;
  /** Hours between water nudges (notifications.water). */
  waterEveryHours: number;
  /** Default rest, seconds, for heavy compounds and for everything else. A plan’s own rest wins when it has one. */
  restCompoundSec: number;
  restIsolationSec: number;
  autoStartRest: boolean;
  warmupSets: boolean;
  /** Bar weight for plate maths, in the member's weight unit. */
  barWeight: number;
  notifications: NotificationPrefs;
  /** The language the member chose, or null to follow the phone’s (i18n.ts resolveLanguage). */
  language: string | null;
};

/** How often water reminders may come, in hours. */
export const WATER_EVERY = [1, 2, 3, 4] as const;
export const REST_CHOICES = [45, 60, 75, 90, 120, 150, 180, 240] as const;
export const BAR_CHOICES = { kg: [20, 15, 10], lb: [45, 35, 25, 15] } as const;

export const DEFAULT_NOTIFICATIONS: NotificationPrefs = {
  workoutReminders: true,
  water: true,
  streakAtRisk: true,
  squadMessages: true,
  likesComments: true,
  friendRequests: true,
  leagueResults: true,
  challenges: true,
  /** Off until the member turns it on: the phone asks for permission only then. */
  recaps: false,
  newsOffers: false,
  quietHours: true,
  quietStart: "22:00",
  quietEnd: "07:00",
  socialChosen: false,
};

export function defaultPrefs(region: string | null | undefined): Prefs {
  const units = unitsForRegion(region);
  return {
    theme: "system",
    units,
    haptics: true,
    reduceAnimations: false,
    shakeToReport: true,
    hideNumbers: false,
    bodyOnToday: true,
    bodyOnProfile: true,
    waterEveryHours: 2,
    restCompoundSec: 150,
    restIsolationSec: 75,
    autoStartRest: true,
    warmupSets: true,
    barWeight: units.weight === "lb" ? 45 : 20,
    notifications: DEFAULT_NOTIFICATIONS,
    language: null,
  };
}

const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
const oneOf = <T extends string | number>(v: unknown, options: readonly T[], d: T): T => (options.includes(v as T) ? (v as T) : d);
const languageCode = (v: unknown, d: string | null) => (v === null || (typeof v === "string" && /^[a-z]{2,3}(-[A-Z]{2})?$/.test(v)) ? v : d);
const time = (v: unknown, d: string) => (typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : d);

/** Saved preferences read back; anything missing or malformed keeps its default. */
export function readPrefs(raw: unknown, defaults: Prefs): Prefs {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const n = r["notifications"] && typeof r["notifications"] === "object" ? (r["notifications"] as Record<string, unknown>) : {};
  const units = readUnits(r["units"], defaults.units);
  const bars = BAR_CHOICES[units.weight] as readonly number[];
  const notifications = { ...defaults.notifications };
  for (const t of NOTIFICATION_TYPES) notifications[t.id] = bool(n[t.id], defaults.notifications[t.id]);
  return {
    theme: oneOf(r["theme"], ["system", "light", "dark"] as const, defaults.theme),
    units,
    haptics: bool(r["haptics"], defaults.haptics),
    reduceAnimations: bool(r["reduceAnimations"], defaults.reduceAnimations),
    shakeToReport: bool(r["shakeToReport"], defaults.shakeToReport),
    hideNumbers: bool(r["hideNumbers"], defaults.hideNumbers),
    bodyOnToday: bool(r["bodyOnToday"], defaults.bodyOnToday),
    bodyOnProfile: bool(r["bodyOnProfile"], defaults.bodyOnProfile),
    waterEveryHours: WATER_EVERY.includes(Number(r["waterEveryHours"]) as never) ? Number(r["waterEveryHours"]) : defaults.waterEveryHours,
    restCompoundSec: oneOf(r["restCompoundSec"], REST_CHOICES, defaults.restCompoundSec as (typeof REST_CHOICES)[number]),
    restIsolationSec: oneOf(r["restIsolationSec"], REST_CHOICES, defaults.restIsolationSec as (typeof REST_CHOICES)[number]),
    autoStartRest: bool(r["autoStartRest"], defaults.autoStartRest),
    warmupSets: bool(r["warmupSets"], defaults.warmupSets),
    barWeight: oneOf(r["barWeight"], bars, bars.includes(defaults.barWeight) ? defaults.barWeight : bars[0]!),
    notifications: {
      ...notifications,
      quietHours: bool(n["quietHours"], defaults.notifications.quietHours),
      quietStart: time(n["quietStart"], defaults.notifications.quietStart),
      quietEnd: time(n["quietEnd"], defaults.notifications.quietEnd),
      socialChosen: bool(n["socialChosen"], defaults.notifications.socialChosen),
    },
    language: languageCode(r["language"], defaults.language),
  };
}

/** When a member switches weight unit, the bar follows: 20 kg is 45 lb, and back. */
export function barForUnit(bar: number, from: Units["weight"], to: Units["weight"]): number {
  if (from === to) return bar;
  const pairs: Array<[number, number]> = [[20, 45], [15, 35], [10, 25], [10, 15]];
  const hit = pairs.find(([kg, lb]) => (from === "kg" ? kg === bar : lb === bar));
  return hit ? (to === "lb" ? hit[1] : hit[0]) : to === "lb" ? 45 : 20;
}

/** Whether a time of day (HH:MM) falls in quiet hours, which may run past midnight. */
export function inQuietHours(now: string, start: string, end: string): boolean {
  if (start === end) return false;
  return start < end ? now >= start && now < end : now >= start || now < end;
}

/** The settings columns these are kept in (migration 20261227090000). */
export function prefsToSettings(p: Prefs) {
  return {
    theme: p.theme,
    units: p.units,
    haptics: p.haptics,
    reduce_animations: p.reduceAnimations,
    shake_to_report: p.shakeToReport,
    hide_numbers: p.hideNumbers,
    body_on_today: p.bodyOnToday,
    body_on_profile: p.bodyOnProfile,
    water_every_hours: p.waterEveryHours,
    rest_compound_sec: p.restCompoundSec,
    rest_isolation_sec: p.restIsolationSec,
    auto_start_rest: p.autoStartRest,
    warmup_sets: p.warmupSets,
    bar_weight: p.barWeight,
    language: p.language,
  };
}
/** The notification_settings columns. Existing ones keep their names: water is fuel, news and offers is offers. */
export function prefsToNotificationSettings(n: NotificationPrefs) {
  return {
    session_reminders: n.workoutReminders,
    fuel: n.water,
    streak_at_risk: n.streakAtRisk,
    squad_messages: n.squadMessages,
    likes_comments: n.likesComments,
    friend_requests: n.friendRequests,
    league_results: n.leagueResults,
    challenges: n.challenges,
    recaps: n.recaps,
    offers: n.newsOffers,
    quiet_hours_enabled: n.quietHours,
    quiet_hours_start: n.quietStart,
    quiet_hours_end: n.quietEnd,
    social_chosen: n.socialChosen,
  };
}
/**
 * Switches whose column came after app builds that may already be out, by column. Until the account has shown the
 * column (the server may not have the migration yet), the app neither sends it nor shows the row: one update carries
 * every switch, and the server refuses the whole update for a column it does not have.
 */
export const NEWER_NOTIFICATION_COLUMNS: Partial<Record<NotificationType, string>> = { recaps: "recaps" };

/** The columns an account row has shown, from a notification_settings row as read or saved. */
export const accountColumns = (row: Record<string, unknown> | null | undefined): string[] => (row ? Object.keys(row).sort() : []);

/** Whether the account can hold a switch: always for the original ones, and for a newer one once its column is seen. */
export function accountHasSwitch(type: NotificationType, columns: readonly string[] | null): boolean {
  const column = NEWER_NOTIFICATION_COLUMNS[type];
  return !column || (columns ?? []).includes(column);
}

/**
 * The notification_settings update to send: every switch, less any newer column the account has not shown. So a
 * server without that column still saves every other switch and quiet hours.
 */
export function notificationSettingsToSave(n: NotificationPrefs, columns: readonly string[] | null): Partial<ReturnType<typeof prefsToNotificationSettings>> {
  const all: Record<string, unknown> = prefsToNotificationSettings(n);
  for (const [type, column] of Object.entries(NEWER_NOTIFICATION_COLUMNS)) if (!accountHasSwitch(type as NotificationType, columns)) delete all[column!];
  return all as Partial<ReturnType<typeof prefsToNotificationSettings>>;
}

/** Reads the account's rows back into preferences. */
export function prefsFromAccount(settings: Record<string, unknown> | null, notif: Record<string, unknown> | null, defaults: Prefs): Prefs {
  const s = settings ?? {};
  const n = notif ?? {};
  const hm = (v: unknown) => (typeof v === "string" ? v.slice(0, 5) : undefined);
  return readPrefs(
    {
      theme: s["theme"],
      units: s["units"],
      haptics: s["haptics"],
      reduceAnimations: s["reduce_animations"],
      shakeToReport: s["shake_to_report"],
      hideNumbers: s["hide_numbers"],
      bodyOnToday: s["body_on_today"],
      bodyOnProfile: s["body_on_profile"],
      waterEveryHours: s["water_every_hours"],
      restCompoundSec: s["rest_compound_sec"],
      restIsolationSec: s["rest_isolation_sec"],
      autoStartRest: s["auto_start_rest"],
      warmupSets: s["warmup_sets"],
      language: s["language"],
      barWeight: typeof s["bar_weight"] === "string" ? Number(s["bar_weight"]) : s["bar_weight"],
      notifications: {
        workoutReminders: n["session_reminders"],
        water: n["fuel"],
        streakAtRisk: n["streak_at_risk"],
        squadMessages: n["squad_messages"],
        likesComments: n["likes_comments"],
        friendRequests: n["friend_requests"],
        leagueResults: n["league_results"],
        challenges: n["challenges"],
        recaps: n["recaps"],
        newsOffers: n["offers"],
        quietHours: n["quiet_hours_enabled"],
        quietStart: hm(n["quiet_hours_start"]),
        quietEnd: hm(n["quiet_hours_end"]),
        socialChosen: n["social_chosen"],
      },
    },
    defaults,
  );
}

/** A rest length for Settings: "45 s", "2 min", "2 min 30 s". */
export function restLengthText(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m === 0 ? `${s} s` : s === 0 ? tx("plan:preferences.min", { m }) : tx("plan:preferences.minS", { m, s });
}
