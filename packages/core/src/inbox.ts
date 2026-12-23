// The notifications inbox: what 4Core sent this member, newest first. Rows come from notification_queue items the
// push sender marked sent; their words are the push's own (push-text.ts), and a tap goes where the push's tap goes
// (pushLink in push.ts), or somewhere sensible when what it pointed at has gone. Which rows show is decided here, so
// the inbox never says more than the push did: names only, nothing from a blocked member, under 18s only what their
// switches allow, nothing about why something was not sent.
//
// Pure: no React, no browser APIs. Imports use explicit .ts paths so Deno could bundle it.
import { formatDate, locale, t, translate, type LanguageCode } from "./i18n.ts";
import type { NotificationPrefs, NotificationType } from "./preferences.ts";
import { isPushPath, localDate, pushFrom, pushLink, pushSwitch, SOCIAL_TYPES, type QueueKind } from "./push.ts";
import { pushText, type PushKind } from "./push-text.ts";

/** The most rows the inbox shows. The server keeps queue items for INBOX_DAYS, at most 10 pushes a day. */
export const INBOX_LIMIT = 50;

/**
 * The most queue items the inbox reads: the sent ones and the messages folded into them, which only add to a chat's
 * count. At most 70 pushes go in a week (10 a day), so this leaves room for folded messages.
 */
export const INBOX_READ_LIMIT = 200;

/**
 * Messages the sender folded into a newer push in the same chat are dropped with this reason, never sent on their own.
 * They never make a row: they only add to their chat's count, so “Sent you 3 messages.” counts messages, not pushes.
 */
export const INBOX_FOLDED_REASON = "folded";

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
  /** A message folded into a newer push in its chat: counted on that chat's row, never a row of its own. */
  folded?: boolean;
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
  /** Group chats the member is in: chat id to group id. A message there is worded as the group's, never as a direct message. */
  chatGroups?: ReadonlyMap<string, string> | null;
};

/** One row. `chat` is set on a chat's row, so the bell and Squad's badge can agree on what has been read. */
export type InboxRow = { id: string; title: string; body: string; at: number; link: string; chat?: string };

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

/** The group kinds whose push words need the group's name: without it they have their own words, never a gap. */
const GROUP_KINDS: Readonly<Record<string, string>> = { group_invite: "groupInvite", group_joined: "groupJoined", group_leader: "groupLeader" };

/**
 * Words with a hole in them: empty, a space before a full stop or comma, two spaces, a space at either end, a key read
 * back as itself (namespace:key or key.path) or a value that never got filled. Such a row is hidden, never shown half-written.
 */
export function wordsHaveHole(words: { title: string; body: string }): boolean {
  return [words.title, words.body].some((s) => !s.trim() || s !== s.trim() || /\s[.,:;?]|\s{2}|\{\{|\}\}|\bundefined\b|\bNaN\b|\bnull\b|\b[a-z]+:[a-z][A-Za-z]*\b|\b[a-z][A-Za-z]*\.[a-z][A-Za-z_]*/.test(s));
}

/** A row's title and body: the push's own words, or null when there are none (or they would have a hole in them). */
export function inboxWords(item: InboxItem, ctx: Pick<InboxContext, "lang" | "names" | "groups"> & { friends?: ReadonlySet<string> | null }): { title: string; body: string } | null {
  if (!KNOWN.has(item.kind)) {
    const saved = savedWords(item);
    return saved && !wordsHaveHole(saved) ? saved : null;
  }
  const from = pushFrom(item);
  // Trimmed, and blank counts as missing (profiles.first_name defaults to an empty string): a blank name reads “A friend”.
  const name = from ? ctx.names.get(from)?.trim() || null : null;
  const group = typeof item.payload["group"] === "string" ? item.payload["group"] : null;
  const groupName = group ? ctx.groups.get(group)?.trim() || null : null;
  const noGroup = GROUP_KINDS[item.kind];
  // A friend request they have since accepted: says so, so the row no longer reads like a request waiting for an answer.
  if (item.kind === "friend_request" && from && ctx.friends?.has(from)) {
    const body = name === null ? translate(ctx.lang, "inbox:friendRequest.acceptedNoName") : translate(ctx.lang, "inbox:friendRequest.accepted", { name });
    const words = { title: translate(ctx.lang, "inbox:friendRequest.title"), body };
    return wordsHaveHole({ title: words.title, body: name === null ? body : translate(ctx.lang, "inbox:friendRequest.accepted", { name: STAND_IN.name }) }) ? null : words;
  }
  // A friend request from someone the phone cannot name: plain words, not “A friend wants to be friends”.
  if (item.kind === "friend_request" && name === null) {
    return { title: translate(ctx.lang, "inbox:friendRequest.title"), body: translate(ctx.lang, "inbox:friendRequest.noName") };
  }
  // A group they left, declined or could not look up: the same news without the group's name.
  const build = (from: string | null, group: string | null) =>
    noGroup && !group
      ? {
          title: translate(ctx.lang, `inbox:noGroup.${noGroup}.title`),
          body: translate(ctx.lang, `inbox:noGroup.${noGroup}.body`, { name: from ?? translate(ctx.lang, "common:people.aFriend") }),
        }
      : pushText(item.kind as PushKind, item.payload, { from, group }, ctx.lang);
  // Holes are looked for in the words made with stand-in names, so a name such as “run.club” or “gym:legs” never hides
  // a row; the row shows the words made with the real names.
  if (wordsHaveHole(build(name === null ? null : STAND_IN.name, groupName === null ? null : STAND_IN.group))) return null;
  return build(name, groupName);
}

/** Plain stand-in names for the hole check: whole words with no punctuation. */
const STAND_IN = { name: "Sam", group: "Runners" } as const;

/** Paths an unknown kind may never open: a member, a post or a chat could be someone the reader has since blocked. */
const PERSONAL = /^\/squad\/(member|post|chat)\//;

export type SquadSection = "feed" | "league" | "friends" | "groups";
const SQUAD_SECTIONS: readonly SquadSection[] = ["feed", "league", "friends", "groups"];

/**
 * The Squad section a row's link opens (“/squad?segment=league” is the league), or null when the link is not Squad's
 * own screen. Plain “/squad” opens the feed. The phone hands this to the Squad screen on every tap, so a row always
 * lands on its own section, even when Squad is already open on another one or the same one.
 */
export function inboxSquadSection(link: string): SquadSection | null {
  const [pathname, query] = link.split("?");
  if (pathname !== "/squad") return null;
  const asked = new URLSearchParams(query ?? "").get("segment");
  if (asked === null) return "feed";
  return (SQUAD_SECTIONS as readonly string[]).includes(asked) ? (asked as SquadSection) : "feed";
}

/**
 * Where tapping a row goes: where the push went, unless what it pointed at has gone. A group they left goes to their
 * groups, a chat they left to their chats, someone no longer a friend to their friends. A kind this build does not
 * know goes to its saved path only when that is a push path and not a member, post or chat; otherwise Today.
 */
export function inboxLink(item: InboxItem, ctx: Pick<InboxContext, "myGroups" | "chats" | "friends">): string {
  if (!KNOWN.has(item.kind)) {
    const url = item.payload["url"];
    return isPushPath(url) && !PERSONAL.test(url) ? url : "/";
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

type ChatTally = { row: InboxRow; count: number; senders: Set<string>; photo: boolean; name: string | null; group: string | null; groupName: string | null };

/**
 * A chat row's words. A direct chat: the sender, then “Sent you 3 messages.”. A group chat: the group's name, then who
 * sent how many (“Sam sent 3 messages.”, “Sam and others sent 4 messages.”), so it never looks like a direct message.
 * Never what was written, and no name but the newest sender's. Null for one direct message (the push's own words
 * stand), or when the words would have a hole.
 */
function chatWords(tally: ChatTally, lang: LanguageCode): { title: string; body: string } | null {
  const mixed = tally.senders.size > 1;
  const build = (name: string | null, groupName: string | null): { title: string; body: string } | null => {
    const who = name ?? translate(lang, "common:people.aFriend");
    if (tally.group !== null) {
      const title = groupName ?? translate(lang, "inbox:groupChat.unnamed");
      if (mixed) return { title, body: translate(lang, "inbox:groupChat.mixedBody", { name: who, count: tally.count }) };
      if (tally.count === 1 && tally.photo) return { title, body: translate(lang, "inbox:groupChat.photo", { name: who }) };
      return { title, body: translate(lang, "inbox:groupChat.body", { name: who, count: tally.count }) };
    }
    if (mixed) return { title: translate(lang, "inbox:messages.mixedTitle"), body: translate(lang, "inbox:messages.mixedBody", { name: who, count: tally.count }) };
    if (tally.count === 1) return null;
    return { title: who, body: translate(lang, "inbox:messages.body", { count: tally.count }) };
  };
  // Holes are looked for with stand-in names, as in inboxWords.
  const probe = build(tally.name === null ? null : STAND_IN.name, tally.groupName === null ? null : STAND_IN.group);
  if (probe && wordsHaveHole(probe)) return null;
  return build(tally.name, tally.groupName);
}

/**
 * The rows to show, newest first, at most INBOX_LIMIT. Messages and photos in one chat are one row: the newest, with
 * how many there were (“Sent you 3 messages.”), never what they said. Messages the sender folded into a newer push
 * count too, but never make a row of their own. A group chat's row is the group's; when more than one member wrote,
 * it names the newest and says “and others”.
 */
export function inboxRows(items: readonly InboxItem[], ctx: InboxContext): InboxRow[] {
  const rows: InboxRow[] = [];
  const chats = new Map<string, ChatTally>();
  for (const item of [...items].sort((a, b) => when(b) - when(a))) {
    if (!inboxVisible(item, ctx)) continue;
    const chat = item.kind === "message" && typeof item.payload["chat"] === "string" ? item.payload["chat"] : null;
    const tally = chat ? chats.get(chat) : undefined;
    if (tally) {
      tally.count += 1;
      tally.senders.add(pushFrom(item) ?? "");
      const words = chatWords(tally, ctx.lang);
      if (words) Object.assign(tally.row, words);
      continue;
    }
    // A folded message whose chat has no row: the push it was folded into was not sent, so nothing shows.
    if (item.folded || rows.length === INBOX_LIMIT) continue;
    const words = inboxWords(item, ctx);
    if (!words) continue;
    const row: InboxRow = { id: item.id, ...words, at: when(item), link: inboxLink(item, ctx), ...(chat ? { chat } : {}) };
    if (chat) {
      const from = pushFrom(item);
      const group = ctx.chatGroups?.get(chat) ?? null;
      const next: ChatTally = {
        row, count: 1, senders: new Set([from ?? ""]), photo: item.payload["kind"] === "photo",
        name: from ? ctx.names.get(from)?.trim() || null : null, group, groupName: group ? ctx.groups.get(group)?.trim() || null : null,
      };
      // A group chat's row is the group's from its first message.
      const groupWords = group !== null ? chatWords(next, ctx.lang) : null;
      if (group !== null && !groupWords) continue;
      if (groupWords) Object.assign(row, groupWords);
      chats.set(chat, next);
    }
    rows.push(row);
  }
  return rows;
}

/**
 * What the inbox can hold for this member, for the hint and the empty state: Squad pushes for an adult with Squad on,
 * or an under 18 who chose social pushes; otherwise only league results and notes from 4Core.
 */
export function inboxReach(m: { minor: boolean; squadOn: boolean | null; socialChosen: boolean }): "social" | "quiet" {
  return m.squadOn !== false && (!m.minor || m.socialChosen) ? "social" : "quiet";
}

export type InboxSection = { key: "today" | "earlier"; rows: InboxRow[] };

/** Today, then Earlier, in the member's time zone. Empty sections are left out. */
export function inboxSections(rows: readonly InboxRow[], now: number, timeZone: string): InboxSection[] {
  const today = localDate(new Date(now), timeZone);
  const sections: InboxSection[] = [{ key: "today", rows: [] }, { key: "earlier", rows: [] }];
  for (const row of rows) sections[localDate(new Date(row.at), timeZone) === today ? 0 : 1]!.rows.push(row);
  return sections.filter((s) => s.rows.length > 0);
}

/**
 * Rows newer than the last look. Before the first look, every row is new. A chat's row is new only while that chat
 * still has unread messages (when known): a chat read in Squad is not new here either, so the bell and Squad's badge agree.
 */
export function newRowIds(rows: readonly InboxRow[], seenAt: number | null, unreadChats: ReadonlySet<string> | null = null): Set<string> {
  return new Set(rows.filter((r) => (seenAt === null || r.at > seenAt) && (!r.chat || unreadChats === null || unreadChats.has(r.chat))).map((r) => r.id));
}

/** Chats with unread messages, as Squad's badge counts them (tabBadge in messages.ts, muted chats left out). */
export function unreadChatIds(chats: ReadonlyArray<{ id: string; unread: number; muted: boolean }>): Set<string> {
  return new Set(chats.filter((c) => !c.muted && c.unread > 0).map((c) => c.id));
}

/** Whether the bell shows its dot. */
export const inboxHasNew = (rows: readonly InboxRow[], seenAt: number | null, unreadChats: ReadonlySet<string> | null = null) =>
  newRowIds(rows, seenAt, unreadChats).size > 0;

/**
 * What the inbox screen keeps while it is mounted. Rows are seen only while the member is looking: the inbox is the
 * focused screen and the app is in the foreground.
 */
export type InboxLook = {
  /** Looking now. */
  looking: boolean;
  /** The last look before this one, for the new dots; undefined until the first look starts. */
  before: number | null | undefined;
  /** The newest row on screen during this look. */
  shown: number | null;
};

export const INBOX_LOOK_START: InboxLook = { looking: false, before: undefined, shown: null };

const newestAt = (rows: readonly InboxRow[]) => rows.reduce<number | null>((m, r) => (m === null || r.at > m ? r.at : m), null);

/**
 * One step of a look, run whenever the screen's focus, the app's state, the rows or the saved last look change.
 * Returns the next look and the time to save as seen (null: save nothing).
 * - Not looking (another screen on top, or the app in the background): nothing is marked, whatever arrives, so a
 *   refetch on coming back lights the bell.
 * - A look starts: the dots are measured from the last look, and stay while the member reads.
 * - During a look, rows that arrive show as new.
 * - The look ends (they leave the inbox, or the app goes to the background): everything that was on screen is seen.
 * `ready` is false while the rows are loading: no look starts until they and the saved last look are there.
 */
export function inboxLookStep(
  look: InboxLook,
  now: { looking: boolean; ready: boolean; rows: readonly InboxRow[]; seenAt: number | null | undefined },
): { look: InboxLook; mark: number | null } {
  if (!look.looking) {
    if (!now.looking || !now.ready || now.seenAt === undefined) return { look, mark: null };
    return { look: { looking: true, before: now.seenAt, shown: newestAt(now.rows) }, mark: null };
  }
  const latest = now.ready ? newestAt(now.rows) : null;
  const shown = latest === null ? look.shown : look.shown === null ? latest : Math.max(look.shown, latest);
  if (now.looking) return { look: shown === look.shown ? look : { ...look, shown }, mark: null };
  const saved = now.seenAt ?? null;
  return { look: { looking: false, before: look.before, shown: null }, mark: shown !== null && (saved === null || shown > saved) ? shown : null };
}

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
      new Intl.DateTimeFormat(locale(), { timeZone });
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
 * The level in Today's header (FEATURES.headerLevel): game_state.level, never below 1, as words ("Level 7"), with no
 * shape that could read as one of the 4 Cores. A brand-new member, or one whose game state has not loaded, shows
 * Level 1, as Profile does. "Level", not "Lv": with the bell and a 3-digit level and streak it still fits the iPhone SE
 * at the largest text size.
 */
export function headerLevel(level: number | null | undefined): { level: number; text: string; label: string } {
  const n = Math.max(1, Math.floor(Number(level) || 1));
  const text = t("inbox:level.text", { level: n });
  return { level: n, text, label: text };
}

/** What a screen reader says for a row. */
export function inboxRowLabel(row: InboxRow, isNew: boolean, whenText: string): string {
  return t(isNew ? "inbox:row.spokenNew" : "inbox:row.spoken", { title: row.title, body: row.body, when: whenText });
}
