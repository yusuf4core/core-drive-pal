// The notifications inbox: what 4Core sent this member, newest first. Rows come from notification_queue items the
// push sender marked sent; their words are the push's own (push-text.ts), and a tap goes where the push's tap goes
// (pushLink in push.ts), or somewhere sensible when what it pointed at has gone. Which rows show is decided here, so
// the inbox never says more than the push did: names only, nothing from a blocked member, under 18s only what their
// switches allow, nothing about why something was not sent.
//
// Pure: no React, no browser APIs. Imports use explicit .ts paths so Deno could bundle it.
import { levelTitle } from "./game.ts";
import { formatDate, t, type LanguageCode } from "./i18n.ts";
import type { NotificationPrefs, NotificationType } from "./preferences.ts";
import { isPushPath, localDate, pushFrom, pushLink, pushSwitch, SOCIAL_TYPES, type QueueKind } from "./push.ts";
import { pushText, type PushKind } from "./push-text.ts";

/** The most rows the inbox reads. The server keeps queue items for INBOX_DAYS, at most 10 pushes a day. */
export const INBOX_LIMIT = 50;

/** How long the server keeps what was sent (the hourly league job clears the queue after a week). */
export const INBOX_DAYS = 7;

/**
 * The queue states that mean the push was sent. Held, dropped and new items never show: a held one may still go,
 * and nothing says why one did not.
 */
export const INBOX_STATES: readonly string[] = ["sent"];

/** The kinds whose words come from pushText. Anything else is a kind this build does not know yet. */
const KNOWN: ReadonlySet<string> = new Set<PushKind>([
  "friend_request", "friend_accepted", "nudge", "comment", "league_result", "group_invite", "group_joined", "group_leader", "message", "challenge", "warning", "offer", "test",
]);

/** Development test pushes are not something 4Core sent the member. */
const NEVER: ReadonlySet<string> = new Set(["test"]);

/** One sent item, as packages/api reads it. Never its reason, lease or send-after. */
export type InboxItem = {
  id: string;
  kind: string;
  payload: Record<string, unknown>;
  /** ISO time it was queued. */
  createdAt: string;
  /** ISO time it was sent, when known. */
  sentAt: string | null;
};

export type InboxContext = {
  lang: LanguageCode;
  /** Under 18 (profiles.age_band 16-17). */
  minor: boolean;
  /** The member's switches now. */
  prefs: Pick<NotificationPrefs, NotificationType | "socialChosen">;
  /** Members they have blocked (and, once the server can say, who blocked them). */
  blocked: ReadonlySet<string>;
  /** First names the member may see: friends and requests. Anyone else is “A friend”, as the push says when it has no name. */
  names: ReadonlyMap<string, string>;
  /** Group names, for groups the member is in or invited to. */
  groups: ReadonlyMap<string, string>;
  /** Groups they are in now, chats they are in now and friends now; null when not known, so links are left as they are. */
  myGroups: ReadonlySet<string> | null;
  chats: ReadonlySet<string> | null;
  friends: ReadonlySet<string> | null;
};

export type InboxRow = { id: string; title: string; body: string; at: number; link: string };

const when = (item: InboxItem) => Date.parse(item.sentAt ?? item.createdAt);
const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

/** The words an unknown kind saved with it, if any: shown as they are, never made up. */
function savedWords(item: InboxItem): { title: string; body: string } | null {
  const title = str(item.payload["title"], 200);
  const body = str(item.payload["body"], 400);
  return title && body ? { title, body } : null;
}

/** Whether a row may show, by the rules at the top of this file. */
export function inboxVisible(item: InboxItem, ctx: Pick<InboxContext, "minor" | "prefs" | "blocked">): boolean {
  if (NEVER.has(item.kind)) return false;
  const from = pushFrom(item);
  if (from && ctx.blocked.has(from)) return false;
  if (!KNOWN.has(item.kind)) {
    if (!savedWords(item)) return false;
    // Something about another person, of a kind this build cannot place: an under 18 sees it only once they chose social pushes.
    return !(ctx.minor && from && !ctx.prefs.socialChosen);
  }
  const type = pushSwitch({ kind: item.kind as QueueKind });
  if (ctx.minor && type === "newsOffers") return false;
  if (ctx.minor && type && SOCIAL_TYPES.includes(type)) return ctx.prefs.socialChosen && ctx.prefs[type];
  return true;
}

/** A row's title and body: the push's own words, or null when there are none. */
export function inboxWords(item: InboxItem, ctx: Pick<InboxContext, "lang" | "names" | "groups">): { title: string; body: string } | null {
  if (!KNOWN.has(item.kind)) return savedWords(item);
  const from = pushFrom(item);
  const group = typeof item.payload["group"] === "string" ? item.payload["group"] : null;
  const words = pushText(item.kind as PushKind, item.payload, { from: from ? ctx.names.get(from) ?? null : null, group: group ? ctx.groups.get(group) ?? null : null }, ctx.lang);
  // A key with no words reads back as itself: never show that.
  return /^push\.|^notifications:/.test(words.title) || /^push\.|^notifications:/.test(words.body) ? null : words;
}

/**
 * Where tapping a row goes: where the push went, unless what it pointed at has gone. A group they left goes to their
 * groups, a chat they left to their chats, someone no longer a friend to their friends.
 */
export function inboxLink(item: InboxItem, ctx: Pick<InboxContext, "myGroups" | "chats" | "friends">): string {
  if (!KNOWN.has(item.kind)) {
    const url = item.payload["url"];
    return isPushPath(url) ? url : "/";
  }
  const path = pushLink({ kind: item.kind as QueueKind, payload: item.payload });
  const id = (prefix: string) => (path.startsWith(prefix) ? decodeURIComponent(path.slice(prefix.length)) : null);
  const group = id("/squad/group/");
  if (group && ctx.myGroups && !ctx.myGroups.has(group)) return "/squad?segment=groups";
  const chat = id("/squad/chat/");
  if (chat && ctx.chats && !ctx.chats.has(chat)) return "/squad/chats";
  const member = id("/squad/member/");
  if (member && ctx.friends && !ctx.friends.has(member)) return "/squad?segment=friends";
  return isPushPath(path) ? path : "/";
}

/** The rows to show, newest first, at most INBOX_LIMIT. */
export function inboxRows(items: readonly InboxItem[], ctx: InboxContext): InboxRow[] {
  const rows: InboxRow[] = [];
  for (const item of [...items].sort((a, b) => when(b) - when(a))) {
    if (!inboxVisible(item, ctx)) continue;
    const words = inboxWords(item, ctx);
    if (!words) continue;
    rows.push({ id: item.id, ...words, at: when(item), link: inboxLink(item, ctx) });
    if (rows.length === INBOX_LIMIT) break;
  }
  return rows;
}

export type InboxSection = { key: "today" | "earlier"; rows: InboxRow[] };

/** Today, then Earlier, in the member's time zone. Empty sections are left out. */
export function inboxSections(rows: readonly InboxRow[], now: number, timeZone: string): InboxSection[] {
  const today = localDate(new Date(now), timeZone);
  const sections: InboxSection[] = [{ key: "today", rows: [] }, { key: "earlier", rows: [] }];
  for (const row of rows) sections[localDate(new Date(row.at), timeZone) === today ? 0 : 1]!.rows.push(row);
  return sections.filter((s) => s.rows.length > 0);
}

/** Rows newer than the last look. Before the first look, every row is new. */
export function newRowIds(rows: readonly InboxRow[], seenAt: number | null): Set<string> {
  return new Set(rows.filter((r) => seenAt === null || r.at > seenAt).map((r) => r.id));
}

/** Whether the bell shows its dot. */
export const inboxHasNew = (rows: readonly InboxRow[], seenAt: number | null) => newRowIds(rows, seenAt).size > 0;

/** What to remember after a look: the newest row's time, never earlier than the last look. */
export function inboxSeenAt(rows: readonly InboxRow[], before: number | null): number | null {
  const newest = rows.reduce<number | null>((m, r) => (m === null || r.at > m ? r.at : m), null);
  if (newest === null) return before;
  return before === null ? newest : Math.max(before, newest);
}

/** A phone-saved “seen” time, read back safely. */
export function parseSeenAt(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** When a row arrived: the time today, “Yesterday”, else a short date. In the member's time zone. */
export function inboxWhen(at: number, now: number, timeZone: string): string {
  const zone = (() => {
    try {
      new Intl.DateTimeFormat("en-GB", { timeZone });
      return timeZone;
    } catch {
      return "Europe/London";
    }
  })();
  const day = localDate(new Date(at), zone);
  const today = localDate(new Date(now), zone);
  if (day === today) return formatDate(at, { hour: "2-digit", minute: "2-digit", timeZone: zone });
  const [y = 2026, m = 1, d = 1] = today.split("-").map(Number);
  if (day === new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10)) return t("inbox:when.yesterday");
  return formatDate(at, { weekday: "short", day: "numeric", month: "short", timeZone: zone });
}

/**
 * The level beside the streak in Today's header: game_state.level, never below 1. A brand-new member, or one whose
 * game state has not loaded, shows level 1, as Profile does.
 */
export function headerLevel(level: number | null | undefined): { level: number; label: string } {
  const n = Math.max(1, Math.floor(Number(level) || 1));
  return { level: n, label: t("inbox:level.label", { level: n, title: levelTitle(n) }) };
}

/** What a screen reader says for a row. */
export function inboxRowLabel(row: InboxRow, isNew: boolean, whenText: string): string {
  return t(isNew ? "inbox:row.spokenNew" : "inbox:row.spoken", { title: row.title, body: row.body, when: whenText });
}
