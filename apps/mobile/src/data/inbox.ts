// The notifications inbox for the signed-in member: read through packages/api, rows and the new marker from
// packages/core/src/inbox.ts. Only used while FEATURES.notificationsInbox is on.
import { getInbox } from "@4core/api";
import { currentLanguage } from "@4core/core/i18n";
import { inboxHasNew, inboxReach, inboxRows, unreadChatIds, type InboxRow } from "@4core/core/inbox";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import { useEffect, useMemo } from "react";
import { AppState, Platform } from "react-native";
import { useAuth } from "@/lib/auth";
import { useInboxSeenAt } from "@/lib/inbox-seen";
import { usePrefs } from "@/lib/prefs";
import { db } from "@/lib/supabase";
import { useLanguage } from "@/lib/i18n";
import { useChats } from "./chats";
import { useProfile } from "./queries";
import { useSquadOn } from "./squad";

export const inboxKey = (uid: string) => [uid, "inbox"] as const;

export type InboxView = {
  rows: InboxRow[];
  /** Chats with unread messages, as Squad's badge counts them (live, from the same query); null until known. */
  unreadChats: ReadonlySet<string> | null;
  /** The last look, null if never, undefined while it is read from the phone. */
  seenAt: number | null | undefined;
  timeZone: string;
  /** What the inbox can hold for this member, for the hint and the empty state. */
  reach: "social" | "quiet";
  pending: boolean;
  error: boolean;
  refreshing: boolean;
  retry: () => void;
};

export function useInbox(): InboxView {
  const uid = useAuth().session?.user.id ?? null;
  const profile = useProfile().data;
  const prefs = usePrefs().notifications;
  const lang = useLanguage();
  const query = useQuery({ queryKey: inboxKey(uid ?? "-"), queryFn: () => getInbox(db), enabled: uid !== null, staleTime: 60_000 });
  const seenAt = useInboxSeenAt(uid);
  const squadOn = useSquadOn();
  // An age not known yet counts as under 18, so nothing shows (or lights the bell) that an under 18 would not see.
  const minor = !profile || profile.age_band === "16-17";
  const rows = useMemo(() => {
    const d = query.data;
    if (!d) return [];
    return inboxRows(d.items, {
      lang: currentLanguage(), minor, prefs, blocked: new Set(d.blocked), names: new Map(Object.entries(d.names)), groups: new Map(Object.entries(d.groups)),
      myGroups: d.myGroups ? new Set(d.myGroups) : null, chats: d.chats ? new Set(d.chats) : null, friends: d.friends ? new Set(d.friends) : null,
      chatGroups: new Map(Object.entries(d.chatGroups)),
    });
    // lang: the words follow a language change.
  }, [query.data, minor, prefs, lang]);
  const chatList = useChats().data;
  const unreadChats = useMemo(() => (chatList ? unreadChatIds(chatList) : null), [chatList]);
  return {
    rows, unreadChats, seenAt, timeZone: profile?.time_zone ?? "Europe/London", reach: inboxReach({ minor, squadOn, socialChosen: prefs.socialChosen }),
    pending: query.isPending || !profile, error: query.isError && !query.data, refreshing: query.isRefetching,
    retry: () => void query.refetch(),
  };
}

/**
 * Whether the bell shows its dot: something arrived since the last look. Never while the last look or the profile is
 * still loading. A chat already read in Squad does not light it, so the bell and Squad's badge agree.
 */
export function useInboxNew(): boolean {
  const { rows, seenAt, pending, unreadChats } = useInbox();
  return !pending && seenAt !== undefined && inboxHasNew(rows, seenAt, unreadChats);
}

/**
 * Keeps the bell's dot current: reads the inbox again when a push arrives while the app is open, and when the app comes
 * back to the front. Used only by Today's header with the inbox on, so lib/push.ts stays as it was.
 */
export function useInboxLive(): void {
  const uid = useAuth().session?.user.id ?? null;
  const client = useQueryClient();
  useEffect(() => {
    if (!uid) return;
    const refresh = () => void client.invalidateQueries({ queryKey: inboxKey(uid) });
    const native = Platform.OS === "ios" || Platform.OS === "android";
    const received = native ? Notifications.addNotificationReceivedListener(refresh) : null;
    const active = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => {
      received?.remove();
      active.remove();
    };
  }, [uid, client]);
}
