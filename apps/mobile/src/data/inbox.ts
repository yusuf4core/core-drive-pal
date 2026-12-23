// The notifications inbox for the signed-in member: read through packages/api, rows and the new marker from
// packages/core/src/inbox.ts. Only used while FEATURES.notificationsInbox is on.
import { getInbox } from "@4core/api";
import { currentLanguage } from "@4core/core/i18n";
import { inboxHasNew, inboxRows, type InboxRow } from "@4core/core/inbox";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useAuth } from "@/lib/auth";
import { useInboxSeenAt } from "@/lib/inbox-seen";
import { usePrefs } from "@/lib/prefs";
import { db } from "@/lib/supabase";
import { useLanguage } from "@/lib/i18n";
import { useProfile } from "./queries";

export const inboxKey = (uid: string) => [uid, "inbox"] as const;

export type InboxView = {
  rows: InboxRow[];
  /** The last look, null if never, undefined while it is read from the phone. */
  seenAt: number | null | undefined;
  timeZone: string;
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
  const minor = profile?.age_band === "16-17";
  const rows = useMemo(() => {
    const d = query.data;
    if (!d) return [];
    return inboxRows(d.items, {
      lang: currentLanguage(), minor, prefs, blocked: new Set(d.blocked), names: new Map(Object.entries(d.names)), groups: new Map(Object.entries(d.groups)),
      myGroups: d.myGroups ? new Set(d.myGroups) : null, chats: d.chats ? new Set(d.chats) : null, friends: d.friends ? new Set(d.friends) : null,
    });
    // lang: the words follow a language change.
  }, [query.data, minor, prefs, lang]);
  return {
    rows, seenAt, timeZone: profile?.time_zone ?? "Europe/London",
    pending: query.isPending || !profile, error: query.isError && !query.data, refreshing: query.isRefetching,
    retry: () => void query.refetch(),
  };
}

/** Whether the bell shows its dot: something arrived since the last look. Never while the last look is still loading. */
export function useInboxNew(): boolean {
  const { rows, seenAt } = useInbox();
  return seenAt !== undefined && inboxHasNew(rows, seenAt);
}
