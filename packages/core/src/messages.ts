// Squad chats: one chat with each friend and one for each group. Limits, reactions, quick actions, read receipts and
// unread counts. Pure. The squad edge function checks every message before anyone sees it.
//
// Imports use explicit .ts paths so the Deno edge runtime can bundle this file as it is.
import { t as tx, locale } from "./i18n.ts";
import { asSentence } from "./spoken-text.ts";

export const MESSAGE_MAX = 500;
/** Messages a member may send in an hour, across all chats. */
export const MESSAGES_AN_HOUR = 60;
export const TOO_MANY_MESSAGES = () => tx("errors:squad.tooManyMessages");

export type ChatKind = "direct" | "group";
export type MessageKind = "text" | "nudge" | "cheer" | "train";

/** Quick actions: one tap, fixed words, so nothing in them needs checking. */
export const QUICK_ACTIONS: ReadonlyArray<{ kind: Exclude<MessageKind, "text">; label: string; body: string }> = [
  { kind: "nudge", get label() { return tx("squad:messages.nudge"); }, get body() { return tx("squad:messages.nudgeTimeToGetMoving"); } },
  { kind: "cheer", get label() { return tx("squad:messages.cheer"); }, get body() { return tx("squad:messages.cheeringYouOnKeepGoing"); } },
  { kind: "train", get label() { return tx("squad:messages.trainTogether"); }, get body() { return tx("squad:messages.trainTogether"); } },
];
export const quickAction = (kind: MessageKind) => QUICK_ACTIONS.find((q) => q.kind === kind) ?? null;

/** Reactions are named, and drawn as icons in the app. No emoji. */
export const REACTIONS = [
  { id: "strong", get label() { return tx("squad:messages.strong"); } },
  { id: "fire", get label() { return tx("squad:messages.fire"); } },
  { id: "clap", get label() { return tx("squad:messages.clap"); } },
  { id: "love", get label() { return tx("squad:messages.love"); } },
  { id: "laugh", get label() { return tx("squad:messages.funny"); } },
] as const;
export type Reaction = (typeof REACTIONS)[number]["id"];
export const isReaction = (x: unknown): x is Reaction => REACTIONS.some((r) => r.id === x);

/** Each reaction with its count, most used first, and whether the viewer gave it. */
export function reactionSummary(rows: ReadonlyArray<{ userId: string; reaction: Reaction }>, me: string): Array<{ reaction: Reaction; label: string; count: number; mine: boolean }> {
  const order = REACTIONS.map((r) => r.id);
  return REACTIONS.map((r) => {
    const given = rows.filter((x) => x.reaction === r.id);
    return { reaction: r.id, label: r.label, count: given.length, mine: given.some((x) => x.userId === me) };
  })
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count || order.indexOf(a.reaction) - order.indexOf(b.reaction));
}

/** Under your own last message: "Read" once everyone else has seen it, "Read by 3" in a group, otherwise "Sent". */
export function readReceipt(sentAt: number, othersReadAt: ReadonlyArray<number | null>, kind: ChatKind): string {
  const read = othersReadAt.filter((t) => t !== null && t >= sentAt).length;
  if (kind === "direct") return read > 0 ? tx("squad:messages.read") : tx("squad:messages.sent");
  if (read === 0) return tx("squad:messages.sent");
  return read === othersReadAt.length ? tx("squad:messages.readByEveryone") : tx("squad:messages.readBy", { read });
}

/** Messages after the member last read the chat, not counting their own. Muted chats count for nothing on the tab. */
export function unreadCount(messages: ReadonlyArray<{ userId: string; at: number }>, me: string, lastReadAt: number | null): number {
  return messages.filter((m) => m.userId !== me && (lastReadAt === null || m.at > lastReadAt)).length;
}
export function tabBadge(chats: ReadonlyArray<{ unread: number; muted: boolean }>): string | null {
  const n = chats.filter((c) => !c.muted).reduce((sum, c) => sum + c.unread, 0);
  return n <= 0 ? null : n > 99 ? "99+" : String(n);
}

/** The line under a chat's name in the list. */
export function chatPreview(last: { kind: MessageKind; body: string; mine: boolean; firstName: string } | null, chat: ChatKind): string {
  if (!last) return chat === "group" ? tx("squad:messages.sayHelloToTheGroup") : tx("squad:messages.sayHello");
  const words = last.kind === "text" ? last.body.replace(/\s+/g, " ") : (quickAction(last.kind)?.label ?? last.body);
  if (last.mine) return tx("squad:messages.previewMine", { words });
  return chat === "group" ? tx("squad:messages.previewFrom", { firstName: last.firstName, words }) : words;
}

/** What a screen reader says for a chat in the list: “Sam. See you at 6. 2 unread. Muted.”, one whole sentence. */
export function chatRowLabel(row: { title: string; preview: string; unread: number; muted: boolean }): string {
  // Each piece ends as a sentence once: a preview ending “?” or “!” gets no full stop after it.
  const slots = { title: asSentence(row.title), preview: asSentence(row.preview), count: row.unread };
  if (row.unread > 0) return tx(row.muted ? "squad:messages.chatRowUnreadMuted" : "squad:messages.chatRowUnread", slots);
  return tx(row.muted ? "squad:messages.chatRowMuted" : "squad:messages.chatRow", slots);
}

/** "14:05" today, "Yesterday", a weekday this week, then "12 Dec". */
export function chatTime(at: number, nowMs: number, timeZone = "Europe/London"): string {
  const day = (ms: number) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(ms);
  const days = Math.round((Date.parse(day(nowMs)) - Date.parse(day(at))) / 86_400_000);
  if (days <= 0) return new Intl.DateTimeFormat(locale(), { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(at);
  if (days === 1) return "Yesterday";
  if (days < 7) return new Intl.DateTimeFormat(locale(), { timeZone, weekday: "long" }).format(at);
  return new Intl.DateTimeFormat(locale(), { timeZone, day: "numeric", month: "short" }).format(at);
}

/**
 * Whether a member may write in a chat. A direct chat needs both to be friends, with Squad and messaging on and no
 * block either way. A group chat needs membership. The database and the squad function check the same.
 */
export function canSend(input: { kind: ChatKind; member: boolean; friends?: boolean; blocked?: boolean; messagingOn: boolean; otherMessagingOn?: boolean; suspended?: boolean }): { ok: true } | { ok: false; reason: string } {
  if (input.suspended) return { ok: false, reason: tx("squad:messages.yourAccountCanTSend") };
  if (!input.messagingOn) return { ok: false, reason: tx("squad:messages.messagingIsOffTurnIt") };
  if (!input.member) return { ok: false, reason: tx("squad:messages.youReNotInThis") };
  if (input.kind === "direct" && (!input.friends || input.blocked || input.otherMessagingOn === false)) return { ok: false, reason: tx("squad:messages.youCanTMessageThis") };
  return { ok: true };
}

/**
 * Messages from others that arrived since the newest one already seen, oldest first, so a screen reader can say each
 * one once. `list` is newest first, as the chat shows it. Nothing on the first load (no newest seen yet), nothing of
 * the member's own, and nothing if the one seen has gone from the list (a refresh), so old messages are never re-read.
 */
export function arrivedFromOthers<M extends { id: string; userId: string | null }>(list: readonly M[], seenNewest: string | null | undefined, me: string): M[] {
  // The chat had loaded with nothing in it: everything now in it is new.
  if (seenNewest === NOTHING_SEEN) return list.filter((m) => m.userId !== me).reverse();
  if (!seenNewest) return [];
  const seen = list.findIndex((m) => m.id === seenNewest);
  if (seen <= 0) return [];
  return list.slice(0, seen).filter((m) => m.userId !== me).reverse();
}

/** The newest seen, for a chat that has loaded and is empty, so its first message is still said. Never a message id. */
export const NOTHING_SEEN = "\u0000nothing-seen";

/** At most this many arrivals are said in full; the rest are counted. */
export const ARRIVALS_SAID = 3;

/**
 * One line for a screen reader for the messages that just arrived (oldest first): each as "New message. Sam: ...", a
 * notice with no sender as just its words, and after a long gap only the newest few, then how many more.
 */
export function arrivalLine(fresh: readonly { userId: string | null; firstName: string; body: string }[], max = ARRIVALS_SAID): string {
  const said = fresh.slice(-max).map((m) => m.userId
    ? tx("screens:squadCoachAccess.newMessage", { from: m.firstName, body: m.body })
    : tx("screens:squadCoachAccess.newNotice", { body: m.body }));
  const more = fresh.length - said.length;
  return [...said, ...(more > 0 ? [tx("screens:squadCoachAccess.andMore", { count: more })] : [])].join(" ");
}
