// Squad chats: the list, a chat's messages, sending, reactions, read receipts, mute and leave, and live updates through
// Supabase Realtime. Who reads what is the database's (supabase/migrations/20261219110000_chats.sql); every message is
// sent through the squad edge function, which checks it first.
import type { ChatKind, MessageKind, Reaction } from "@4core/core/messages";
import type { SupportKind } from "@4core/core/moderation";
import { unwrapRpc, unwrapRpcMaybe, type Db } from "./client";
import { callSquad, said } from "./squad-call";
import { t } from "@4core/core/i18n";

export type ChatSummary = {
  id: string; kind: ChatKind; groupId: string | null; otherId: string | null; title: string; avatarPath: string | null; colour: string | null;
  muted: boolean; unread: number; last: { kind: MessageKind; body: string; userId: string | null; firstName: string } | null; lastAt: number;
};
export type ChatMember = { id: string; firstName: string; avatarPath: string | null; lastReadAt: number | null };
export type ChatInfo = { id: string; kind: ChatKind; groupId: string | null; otherId: string | null; title: string; colour: string | null; muted: boolean; canSend: boolean; members: ChatMember[] };
export type ChatMessage = { id: string; userId: string | null; firstName: string; avatarPath: string | null; kind: MessageKind; body: string; at: number; reactions: Array<{ userId: string; reaction: Reaction }> };
/** A refusal the member should read is { ok: false, reason }, with support: true when they should see where to find help. */
export type MessageSent = { ok: true; id: string; createdAt: string; body: string; kind: MessageKind; support?: SupportKind } | { ok: false; reason: string; support?: SupportKind };

const at = (iso: string) => Date.parse(iso);

export async function listChats(db: Db): Promise<ChatSummary[]> {
  return unwrapRpc(await db.rpc("my_chats")).map((r) => ({
    id: r.id, kind: r.kind as ChatKind, groupId: r.group_id, otherId: r.other_id, title: r.title ?? t("common:people.member"), avatarPath: r.avatar_path, colour: r.colour,
    muted: r.muted, unread: r.unread,
    last: r.last_kind ? { kind: r.last_kind as MessageKind, body: r.last_body ?? "", userId: r.last_user_id, firstName: r.last_first_name ?? t("common:people.member") } : null,
    lastAt: at(r.last_at),
  }));
}

export async function getChat(db: Db, chatId: string): Promise<ChatInfo | null> {
  const r = unwrapRpc(await db.rpc("chat_info", { chat: chatId }))[0];
  if (!r) return null;
  const members = (r.members as Array<{ id: string; firstName: string | null; avatarPath: string | null; lastReadAt: string | null }>).map((m) => ({
    id: m.id, firstName: m.firstName ?? t("common:people.member"), avatarPath: m.avatarPath, lastReadAt: m.lastReadAt ? at(m.lastReadAt) : null,
  }));
  return { id: r.id, kind: r.kind as ChatKind, groupId: r.group_id, otherId: r.other_id, title: r.title ?? t("common:people.member"), colour: r.colour, muted: r.muted, canSend: r.can_send, members };
}

/** Newest first, a page at a time. */
export async function getMessages(db: Db, chatId: string, before?: number, max = 40): Promise<ChatMessage[]> {
  const args = { chat: chatId, max_messages: max, ...(before ? { before: new Date(before).toISOString() } : {}) };
  return unwrapRpc(await db.rpc("chat_messages", args)).map((r) => ({
    id: r.id, userId: r.user_id, firstName: r.first_name ?? t("common:people.member"), avatarPath: r.avatar_path, kind: r.kind as MessageKind, body: r.body, at: at(r.created_at),
    reactions: r.reactions as Array<{ userId: string; reaction: Reaction }>,
  }));
}

/** The chat with a friend, made the first time either opens it. */
export async function openDirectChat(db: Db, friendId: string): Promise<{ ok: true; id: string } | { ok: false; reason: string }> {
  const { data, error } = await db.rpc("open_direct_chat", { friend: friendId });
  const reason = said(error);
  return reason ? { ok: false, reason } : { ok: true, id: data as string };
}

export async function sendMessage(db: Db, chatId: string, body: string, kind: MessageKind = "text"): Promise<MessageSent> {
  return callSquad<MessageSent>(db, { action: "message", chat: chatId, body, kind });
}

export async function markChatRead(db: Db, chatId: string): Promise<void> {
  unwrapRpcMaybe(await db.rpc("mark_chat_read", { chat: chatId }));
}

export async function muteChat(db: Db, chatId: string, mute: boolean): Promise<void> {
  unwrapRpcMaybe(await db.rpc("mute_chat", { chat: chatId, mute }));
}

/** A direct chat is hidden until the next message. A group's chat: this leaves the group. */
export async function leaveChat(db: Db, chatId: string): Promise<void> {
  unwrapRpcMaybe(await db.rpc("leave_chat", { chat: chatId }));
}

export async function reactToMessage(db: Db, messageId: string, reaction: Reaction, give: boolean): Promise<void> {
  unwrapRpcMaybe(await db.rpc("react_to_message", { message: messageId, reaction, give }));
}

/**
 * Live changes: new or removed messages, reactions and read receipts. The database's policies decide which reach the
 * member, so a blocked member's messages never arrive. Without a chat id, any message in any of the member's chats,
 * for the chat list and the tab's unread count. Returns a function that stops listening.
 */
export function watchChats(db: Db, onChange: (what: "message" | "reaction" | "read") => void, chatId?: string): () => void {
  const filter = chatId ? { filter: `chat_id=eq.${chatId}` } : {};
  let channel = db
    .channel(`chats:${chatId ?? "all"}:${Math.random().toString(36).slice(2)}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "messages", ...filter }, () => onChange("message"))
    .on("postgres_changes", { event: "*", schema: "public", table: "chat_members", ...filter }, () => onChange("read"));
  if (chatId) channel = channel.on("postgres_changes", { event: "*", schema: "public", table: "message_reactions" }, () => onChange("reaction"));
  channel.subscribe();
  return () => {
    void db.removeChannel(channel);
  };
}
