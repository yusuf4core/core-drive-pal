// Push notifications: what may be sent, when, and where a tap opens (the words are push-text.ts). The push-send edge function asks
// these rules about every item in notification_queue at the moment it would send it, so a setting changed after
// something was queued still counts. The app uses the same switch rules for the Notifications screen.
//
// Pure: no React, no browser APIs. Imports use explicit .ts paths so Deno can bundle it.
import { inQuietHours, type NotificationPrefs, type NotificationType } from "./preferences.ts";
import type { PushKind } from "./push-text.ts";
import { COACH_PUSH_MAX_AGE_HOURS, coachPushLink, coachPushSwitch, type CoachSwitches } from "./coach-push.ts";

/** What the database queues (notification_queue.kind). The words for each are in push-text.ts. */
export const QUEUE_KINDS: readonly PushKind[] = [
  "friend_request", "friend_accepted", "nudge", "comment", "league_result", "group_invite", "group_joined", "group_leader",
  "message", "challenge", "warning", "offer", "test", "recap",
];
/** The queue's kinds: those with words in pushText, and coach pushes (coach-push.ts), whose words are coachPushText. */
export type QueueKind = PushKind | "coach";

export type QueueItem = {
  id: string;
  userId: string;
  kind: QueueKind;
  payload: Record<string, unknown>;
  /** ISO time it was queued. */
  createdAt: string;
};

/** The pushes a member may get in one of their days. Moderation notes and test pushes do not count towards it. */
export const DAILY_PUSH_CAP = 10;

/** The Expo push service takes up to 100 messages a request. */
export const EXPO_BATCH = 100;

/** How many times a push is tried before it is given up on. */
export const PUSH_ATTEMPTS = 5;

/** Switches that are about other people: social and messaging. Under 18s get none of these until they turn one on. */
export const SOCIAL_TYPES: readonly NotificationType[] = ["squadMessages", "likesComments", "friendRequests", "challenges"];

/** The switch a push depends on, or null when nothing can turn it off (a note from the moderators, a test push). */
export function pushSwitch(item: Pick<QueueItem, "kind">): NotificationType | null {
  // Coach pushes have their own switches, off until turned on (coach-push.ts): decidePush checks them.
  if (item.kind === "coach") return null;
  switch (item.kind) {
    case "message":
    case "nudge":
    case "group_invite":
    case "group_joined":
    case "group_leader":
      return "squadMessages";
    case "comment":
      return "likesComments";
    case "friend_request":
    case "friend_accepted":
      return "friendRequests";
    case "challenge":
      return "challenges";
    case "league_result":
      return "leagueResults";
    case "offer":
      return "newsOffers";
    case "recap":
      return "recaps";
    case "warning":
    case "test":
      return null;
  }
}

/** Kinds the daily cap and quiet hours leave alone. */
const ALWAYS: readonly QueueKind[] = ["warning", "test"];

/** Hours after which a push is no longer worth sending: held past this by quiet hours, it is dropped. */
export function pushMaxAgeHours(item: Pick<QueueItem, "kind" | "payload">): number {
  const type = item.payload["type"];
  if (type === "together_invite" || type === "together_joined") return 2;
  if (item.kind === "coach") return COACH_PUSH_MAX_AGE_HOURS;
  switch (item.kind) {
    case "message":
    case "nudge":
      return 12;
    case "friend_request":
    case "group_invite":
      return 48;
    case "warning":
      return 24 * 7;
    case "test":
      return 1;
    default:
      return 24;
  }
}

export type PushRecipient = {
  /** Under 18 (profiles.age_band 16-17). */
  minor: boolean;
  prefs: NotificationPrefs;
  /** IANA time zone (profiles.time_zone). */
  timeZone: string;
  /** Pushes already sent to them today, in their time zone. */
  sentToday: number;
  /** Members they have blocked or who have blocked them. */
  blocked: ReadonlySet<string>;
  /** Whether they have a phone to send to. */
  hasDevice: boolean;
  /** Their coach push switches (notification_settings coach_*). Missing: all off. */
  coach?: CoachSwitches;
};

export type DropReason = "no-device" | "switched-off" | "under-18" | "blocked" | "stale" | "daily-cap";
export type PushDecision = { action: "send" } | { action: "hold"; until: string } | { action: "drop"; reason: DropReason };

const parts = (at: Date, timeZone: string) => {
  const f = new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const p = Object.fromEntries(f.formatToParts(at).map((x) => [x.type, x.value]));
  return { date: `${p["year"]}-${p["month"]}-${p["day"]}`, time: `${p["hour"]}:${p["minute"]}` };
};
const minutes = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));

/** The member's local date (YYYY-MM-DD), for the daily cap. Falls back to UK time for an unknown time zone. */
export function localDate(at: Date, timeZone: string): string {
  try {
    return parts(at, timeZone).date;
  } catch {
    return parts(at, "Europe/London").date;
  }
}

/** When the member's quiet hours end, if they are in them now; otherwise null. */
export function quietUntil(at: Date, prefs: NotificationPrefs, timeZone: string): Date | null {
  if (!prefs.quietHours) return null;
  let now: string;
  try {
    now = parts(at, timeZone).time;
  } catch {
    now = parts(at, "Europe/London").time;
  }
  if (!inQuietHours(now, prefs.quietStart, prefs.quietEnd)) return null;
  const wait = (minutes(prefs.quietEnd) - minutes(now) + 1440) % 1440;
  const until = new Date(at.getTime() + wait * 60_000);
  until.setUTCSeconds(0, 0);
  return until;
}

/** Whether a member's switch is on. An under 18 has social and messaging pushes only once they turned one on themselves. */
export function switchOn(type: NotificationType, prefs: NotificationPrefs, minor: boolean): boolean {
  if (minor && type === "newsOffers") return false;
  if (minor && SOCIAL_TYPES.includes(type)) return prefs[type] && prefs.socialChosen;
  return prefs[type];
}

/** The person a push is about, if any. */
export const pushFrom = (item: Pick<QueueItem, "payload">): string | null => (typeof item.payload["from"] === "string" ? item.payload["from"] : null);

/**
 * What to do with one queued item now: send it, hold it until quiet hours end, or drop it. Checked at send time, in
 * this order: a phone to send to, the switch (and the under 18 rules), blocks, age, quiet hours, then the daily cap.
 */
export function decidePush(item: QueueItem, to: PushRecipient, now: Date): PushDecision {
  if (!to.hasDevice) return { action: "drop", reason: "no-device" };
  // A coach push needs its own switch on now, even if it was on when queued. Under 18s get them on the same opt-in.
  if (item.kind === "coach") {
    const coach = coachPushSwitch(item.payload);
    if (!coach || !to.coach?.[coach]) return { action: "drop", reason: "switched-off" };
  }
  const type = pushSwitch(item);
  if (type) {
    if (to.minor && (type === "newsOffers" || (SOCIAL_TYPES.includes(type) && !to.prefs.socialChosen))) return { action: "drop", reason: "under-18" };
    if (!switchOn(type, to.prefs, to.minor)) return { action: "drop", reason: "switched-off" };
  }
  const from = pushFrom(item);
  if (from && to.blocked.has(from)) return { action: "drop", reason: "blocked" };
  const maxAge = pushMaxAgeHours(item) * 3_600_000;
  const age = now.getTime() - new Date(item.createdAt).getTime();
  if (age > maxAge) return { action: "drop", reason: "stale" };
  if (ALWAYS.includes(item.kind)) return { action: "send" };
  const until = quietUntil(now, to.prefs, to.timeZone);
  if (until) {
    if (until.getTime() - new Date(item.createdAt).getTime() > maxAge) return { action: "drop", reason: "stale" };
    return { action: "hold", until: until.toISOString() };
  }
  if (to.sentToday >= DAILY_PUSH_CAP) return { action: "drop", reason: "daily-cap" };
  return { action: "send" };
}

/** Whether this push counts towards the daily cap. */
export const countsTowardsCap = (item: Pick<QueueItem, "kind">) => !ALWAYS.includes(item.kind);

/**
 * Several messages in one chat while the phone was away become one push: the newest. Returns the items to decide on
 * and the ids folded into them.
 */
export function foldMessages<T extends QueueItem>(items: readonly T[]): { keep: T[]; folded: string[] } {
  const newest = new Map<string, T>();
  const folded: string[] = [];
  for (const item of items) {
    const chat = item.kind === "message" && typeof item.payload["chat"] === "string" ? `${item.userId}:${item.payload["chat"]}` : null;
    if (!chat) continue;
    const seen = newest.get(chat);
    if (!seen) newest.set(chat, item);
    else if (item.createdAt > seen.createdAt) {
      folded.push(seen.id);
      newest.set(chat, item);
    } else folded.push(item.id);
  }
  const gone = new Set(folded);
  return { keep: items.filter((i) => !gone.has(i.id)), folded };
}

/** Where a tap opens, as an app path. A train together push carries its session so the app can say if it has ended. */
export function pushLink(item: Pick<QueueItem, "kind" | "payload">): string {
  const p = item.payload;
  const id = (key: string) => (typeof p[key] === "string" ? encodeURIComponent(p[key] as string) : null);
  const type = p["type"];
  if (type === "together_invite") {
    const code = id("code");
    const session = id("session");
    return `/together/join?${[code ? `code=${code}` : null, session ? `session=${session}` : null].filter(Boolean).join("&")}`;
  }
  if (type === "together_joined") return id("session") ? `/together?session=${id("session")}` : "/together";
  if (item.kind === "coach") return coachPushLink(p);
  switch (item.kind) {
    case "message":
      return id("chat") ? `/squad/chat/${id("chat")}` : "/squad/chats";
    case "friend_request":
      return "/squad?segment=friends";
    case "friend_accepted":
      return id("from") ? `/squad/member/${id("from")}` : "/squad?segment=friends";
    case "nudge":
      return "/";
    case "comment":
      return id("post") ? `/squad/post/${id("post")}` : "/squad";
    case "league_result":
      return "/squad?segment=league";
    case "group_invite":
      return "/squad?segment=groups";
    case "group_joined":
    case "group_leader":
      return id("group") ? `/squad/group/${id("group")}` : "/squad?segment=groups";
    case "challenge":
      return "/squad?segment=groups";
    case "warning":
      return "/squad";
    case "recap":
      return p["type"] === "month" ? "/wrapped" : "/recap";
    case "offer":
    case "test":
      return "/";
  }
}

/** Paths a push may open. The app checks a tapped push against these before going anywhere. */
const PUSH_PATHS = [
  /^\/$/, /^\/session\/[\w-]{1,80}$/, /^\/log$/, /^\/squad(\?segment=(feed|league|friends|groups))?$/, /^\/squad\/chats$/, /^\/squad\/chat\/[\w-]+$/, /^\/squad\/member\/[\w-]+$/,
  /^\/squad\/post\/[\w-]+$/, /^\/squad\/group\/[\w-]+$/, /^\/together(\?session=[\w-]+)?$/, /^\/together\/join\?(code=[A-Z0-9]+)?(&?session=[\w-]+)?$/,
  /^\/recap$/, /^\/wrapped$/,
];
export const isPushPath = (path: unknown): path is string => typeof path === "string" && PUSH_PATHS.some((r) => r.test(path));

/** Seconds to wait before trying a push again: 30 s, 2 min, 8 min, 32 min. */
export const pushRetryDelaySec = (attempt: number) => 30 * 4 ** Math.max(0, attempt - 1);

/** What an Expo ticket or receipt error means for us. */
export function expoErrorAction(error: string | undefined): "remove-device" | "retry" | "give-up" {
  if (error === "DeviceNotRegistered") return "remove-device";
  if (error === "MessageRateExceeded" || error === "TooManyRequests" || error === undefined) return "retry";
  return "give-up";
}

/** Why the phone is being asked for permission: friends (a request or Squad), or a switch on the Notifications screen. */
export type PushAskReason = "friends" | "settings";

/**
 * The primer's line before the phone asks. The friends line only where it is true: from Squad, or a switch about
 * other people. Any other switch (reminders, water, streak, recaps) gets the neutral line.
 */
export function primerKey(reason: PushAskReason, type?: NotificationType): "notifications:primer.body" | "notifications:primer.bodySettings" {
  if (reason === "friends") return "notifications:primer.body";
  return type && SOCIAL_TYPES.includes(type) ? "notifications:primer.body" : "notifications:primer.bodySettings";
}

/**
 * Turning a switch on or off on the Notifications screen. An under 18's first social switch turns on only that one:
 * the rest stay off until they turn them on too.
 */
export function chooseSwitch(prefs: NotificationPrefs, type: NotificationType, on: boolean, minor: boolean): Partial<NotificationPrefs> {
  if (!minor || !SOCIAL_TYPES.includes(type) || prefs.socialChosen) return { [type]: on };
  const patch: Partial<NotificationPrefs> = { socialChosen: true };
  for (const s of SOCIAL_TYPES) patch[s] = s === type ? on : false;
  return patch;
}
