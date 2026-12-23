// Notifications: what 4Core sent this member, newest first, opened from the bell on Today. Behind
// FEATURES.notificationsInbox: with it off this screen sends the member to Today. Rules: packages/core/src/inbox.ts.
import { inboxSeenAt, type InboxRow } from "@4core/core/inbox";
import { Redirect, router, Stack } from "expo-router";
import { useEffect, useState } from "react";
import { InboxList } from "@/components/inbox/InboxList";
import { useInbox } from "@/data/inbox";
import { useAuth } from "@/lib/auth";
import { FEATURES } from "@/lib/features";
import { t } from "@/lib/i18n";
import { markInboxSeen } from "@/lib/inbox-seen";
import { openInboxLink } from "@/lib/inbox-open";
import { Screen } from "@/ui";

export default function InboxScreen() {
  if (!FEATURES.notificationsInbox) return <Redirect href="/" />;
  return <Inbox />;
}

function Inbox() {
  const uid = useAuth().session?.user.id ?? null;
  const inbox = useInbox();
  // The last look as it was when this screen opened, so what is new stays marked while the member reads.
  const [before, setBefore] = useState<number | null | undefined>(undefined);
  useEffect(() => {
    if (before === undefined && inbox.seenAt !== undefined) setBefore(inbox.seenAt);
  }, [before, inbox.seenAt]);
  useEffect(() => {
    if (uid && before !== undefined && !inbox.pending) void markInboxSeen(uid, inboxSeenAt(inbox.rows, before));
  }, [uid, before, inbox.pending, inbox.rows]);

  const state = inbox.pending || before === undefined ? "loading" : inbox.error ? "failed" : "ready";
  return (
    <Screen nativeHeader refreshing={inbox.refreshing} onRefresh={inbox.retry}>
      <Stack.Screen options={{ title: t("inbox:title") }} />
      <InboxList
        state={state}
        rows={inbox.rows}
        seenBefore={before ?? null}
        now={Date.now()}
        timeZone={inbox.timeZone}
        reach={inbox.reach}
        onOpen={(row: InboxRow) => openInboxLink(row.link)}
        onSettings={() => router.push("/settings/notifications")}
        onRetry={inbox.retry}
      />
    </Screen>
  );
}
