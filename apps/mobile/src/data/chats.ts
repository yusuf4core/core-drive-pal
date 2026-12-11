// Squad chats on the phone: the list with unread counts, a chat's messages, and live updates. Every message is sent
// through the squad edge function, which checks it first; the database decides who reads what.
import { getChat, getMessages, leaveChat, listChats, markChatRead, muteChat, openDirectChat, reactToMessage, sendMessage, watchChats, type ChatMessage } from "@4core/api";
import { tabBadge, type MessageKind, type Reaction } from "@4core/core/messages";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";

const useUid = () => useAuth().session?.user.id ?? null;
const PAGE = 40;

export const chatKeys = {
  all: (uid: string) => [uid, "squad", "chats"] as const,
  list: (uid: string) => [uid, "squad", "chats", "list"] as const,
  info: (uid: string, id: string) => [uid, "squad", "chats", "info", id] as const,
  messages: (uid: string, id: string) => [uid, "squad", "chats", "messages", id] as const,
};

export function useChats() {
  const uid = useUid();
  return useQuery({ queryKey: chatKeys.list(uid ?? "-"), queryFn: () => listChats(db), enabled: uid !== null });
}

/** The number on the Squad tab: unread messages in chats that are not muted. Kept live while the app is open. */
export function useUnreadBadge(): string | null {
  const uid = useUid();
  const client = useQueryClient();
  const chats = useChats();
  useEffect(() => {
    if (!uid) return;
    return watchChats(db, () => void client.invalidateQueries({ queryKey: chatKeys.list(uid) }));
  }, [uid, client]);
  return tabBadge(chats.data ?? []);
}

export function useChat(id: string) {
  const uid = useUid();
  return useQuery({ queryKey: chatKeys.info(uid ?? "-", id), queryFn: () => getChat(db, id), enabled: uid !== null && id !== "" });
}

type Pages = InfiniteData<ChatMessage[], number | null>;

/** A chat's messages, newest first, kept live while it is open. */
export function useMessages(id: string) {
  const uid = useUid();
  const client = useQueryClient();
  const query = useInfiniteQuery({
    queryKey: chatKeys.messages(uid ?? "-", id),
    queryFn: ({ pageParam }) => getMessages(db, id, pageParam ?? undefined, PAGE),
    initialPageParam: null as number | null,
    getNextPageParam: (last) => (last.length < PAGE ? undefined : last.at(-1)!.at),
    enabled: uid !== null && id !== "",
  });
  useEffect(() => {
    if (!uid || !id) return;
    return watchChats(db, (what) => {
      if (what === "read") void client.invalidateQueries({ queryKey: chatKeys.info(uid, id) });
      else void client.invalidateQueries({ queryKey: chatKeys.messages(uid, id) });
    }, id);
  }, [uid, id, client]);
  return query;
}

export function useChatActions(id: string) {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  const refresh = () => Promise.all([client.invalidateQueries({ queryKey: chatKeys.messages(uid, id) }), client.invalidateQueries({ queryKey: chatKeys.list(uid) })]);
  const setReaction = (messageId: string, reaction: Reaction, give: boolean) =>
    client.setQueryData<Pages>(chatKeys.messages(uid, id), (old) => old && {
      ...old,
      pages: old.pages.map((page) => page.map((m) => m.id !== messageId ? m : {
        ...m,
        reactions: give ? [...m.reactions.filter((r) => !(r.userId === uid && r.reaction === reaction)), { userId: uid, reaction }] : m.reactions.filter((r) => !(r.userId === uid && r.reaction === reaction)),
      })),
    });
  return {
    send: useMutation({ mutationFn: (m: { body: string; kind?: MessageKind }) => sendMessage(db, id, m.body, m.kind ?? "text"), onSuccess: refresh }),
    react: useMutation({
      mutationFn: (r: { messageId: string; reaction: Reaction; give: boolean }) => reactToMessage(db, r.messageId, r.reaction, r.give),
      onMutate: (r) => setReaction(r.messageId, r.reaction, r.give),
      onError: (_e, r) => setReaction(r.messageId, r.reaction, !r.give),
    }),
    read: useMutation({ mutationFn: () => markChatRead(db, id), onSuccess: () => client.invalidateQueries({ queryKey: chatKeys.list(uid) }) }),
    mute: useMutation({ mutationFn: (mute: boolean) => muteChat(db, id, mute), onSuccess: () => client.invalidateQueries({ queryKey: chatKeys.all(uid) }) }),
    leave: useMutation({ mutationFn: () => leaveChat(db, id), onSuccess: () => client.invalidateQueries({ queryKey: [uid, "squad"] }) }),
  };
}

export function useOpenDirectChat() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  return useMutation({ mutationFn: (friendId: string) => openDirectChat(db, friendId), onSuccess: () => client.invalidateQueries({ queryKey: chatKeys.list(uid) }) });
}
