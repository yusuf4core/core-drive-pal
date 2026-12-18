// Sending a chat message. Every message goes through here: who may write, the hourly limit, then the same checks as
// posts (the word filter, then AI moderation). Held messages are never saved where the chat can see them.
import { canSend, MESSAGE_MAX, MESSAGES_AN_HOUR, quickAction, TOO_MANY_MESSAGES, type MessageKind } from "../../../packages/core/src/messages.ts";
import { json } from "../_shared/http.ts";
import { checkWords, isUuid, member, no, raiseSupport, refuseWords, text, type Admin, type Body, type Me } from "./common.ts";
import type { SupportKind } from "../../../packages/core/src/moderation.ts";
import { t } from "../_shared/i18n.ts";

const KINDS: ReadonlyArray<MessageKind> = ["text", "nudge", "cheer", "train"];

export async function sendMessage(admin: Admin, me: Me, body: Body): Promise<Response> {
  const chatId = body.chat;
  if (!isUuid(chatId)) return no(t("errors:server.pickChat"));
  const kind = (KINDS as ReadonlyArray<unknown>).includes(body.kind) ? (body.kind as MessageKind) : "text";

  const [who, chat, membership] = await Promise.all([
    member(admin, me.id),
    admin.from("chats").select("id, kind, group_id, low_id, high_id").eq("id", chatId).maybeSingle(),
    admin.from("chat_members").select("user_id").eq("chat_id", chatId).eq("user_id", me.id).maybeSingle(),
  ]);
  if (chat.error) throw new Error(chat.error.message);
  if (!chat.data) return no(t("errors:server.chatGone"));
  if (!who.squadOn) return no(t("errors:server.turnSquadOnShort"));

  let friends: boolean | undefined;
  let blocked: boolean | undefined;
  let otherMessagingOn: boolean | undefined;
  if (chat.data.kind === "direct") {
    const other = chat.data.low_id === me.id ? chat.data.high_id : chat.data.low_id;
    const [friendship, b, s] = await Promise.all([
      admin
        .from("friendships")
        .select("status")
        .eq("status", "accepted")
        .or(`and(requester_id.eq.${me.id},addressee_id.eq.${other}),and(requester_id.eq.${other},addressee_id.eq.${me.id})`)
        .limit(1),
      admin.from("blocks").select("user_id").or(`and(user_id.eq.${me.id},blocked_id.eq.${other}),and(user_id.eq.${other},blocked_id.eq.${me.id})`).limit(1),
      admin.from("settings").select("messages_on, squad_on").eq("user_id", other).maybeSingle(),
    ]);
    friends = (friendship.data?.length ?? 0) > 0 && Boolean(s.data?.squad_on);
    blocked = (b.data?.length ?? 0) > 0;
    otherMessagingOn = Boolean(s.data?.messages_on);
  } else {
    const group = await admin.from("groups").select("removed_at").eq("id", chat.data.group_id).maybeSingle();
    if (!group.data || group.data.removed_at) return no(t("errors:server.groupGone"));
  }

  const allowed = canSend({ kind: chat.data.kind, member: Boolean(membership.data), friends, blocked, messagingOn: who.messagesOn, otherMessagingOn, suspended: who.suspended });
  if (!allowed.ok) return no(allowed.reason);

  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const sent = await admin.from("messages").select("id", { count: "exact", head: true }).eq("user_id", me.id).gte("created_at", hourAgo);
  if ((sent.count ?? 0) >= MESSAGES_AN_HOUR) return no(TOO_MANY_MESSAGES());

  let words: string;
  let mark: string;
  let support: SupportKind | null = null;
  if (kind === "text") {
    const raw = text(body.body).trim();
    if (!raw) return no(t("errors:server.writeMessage"));
    const checked = await checkWords(raw, MESSAGE_MAX, who.age, "message");
    if (!checked.ok) return await refuseWords(admin, me, checked, "message", chatId, { body: raw.slice(0, MESSAGE_MAX * 2), chat: chatId });
    words = checked.text;
    mark = checked.mark;
    support = checked.support;
  } else {
    // Quick actions are fixed words, so they need no checks.
    words = quickAction(kind)!.body;
    mark = "fixed";
  }

  const { data, error } = await admin
    .from("messages")
    .insert({ chat_id: chatId, user_id: me.id, kind, body: words, moderation: mark })
    .select("id, created_at")
    .single();
  if (error) throw new Error(error.message);
  // The words went through, but the sender may need help: they see where to find it, and the team is told.
  if (support) await raiseSupport(admin, "message", data.id, me.id, { body: words }, support);
  return json({ ok: true, id: data.id, createdAt: data.created_at, body: words, kind, ...(support ? { support } : {}) });
}
