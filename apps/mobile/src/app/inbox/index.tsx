// Notifications: what 4Core sent this member, newest first, opened from the bell on Today. Behind
// FEATURES.notificationsInbox: with it off this screen sends the member to Today. Rules: packages/core/src/inbox.ts.
//
// Rows are seen only while the member is looking: this screen focused and the app in the foreground (inboxLookStep in
// core). A refetch while it is behind another screen, or while the app is in the background, marks nothing, so the
// bell lights when the app comes back. Rows that arrive while the member reads show as new, and are seen when they leave.
import { INBOX_LOOK_START, inboxLookStep, type InboxLook, type InboxRow } from "@4core/core/inbox";
import { Redirect, router, Stack, useIsFocused } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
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

/** Whether the app is in the foreground. */
function useAppActive(): boolean {
  const [active, setActive] = useState(AppState.currentState === "active");
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => setActive(state === "active"));
    return () => sub.remove();
  }, []);
  return active;
}

function Inbox() {
  const uid = useAuth().session?.user.id ?? null;
  const inbox = useInbox();
  const focused = useIsFocused();
  const active = useAppActive();
  const looking = focused && active;
  const [look, setLook] = useState<InboxLook>(INBOX_LOOK_START);
  const lookRef = useRef(look);
  lookRef.current = look;

  useEffect(() => {
    const next = inboxLookStep(lookRef.current, { looking, ready: !inbox.pending, rows: inbox.rows, seenAt: inbox.seenAt });
    if (next.look !== lookRef.current) setLook(next.look);
    if (uid && next.mark !== null) void markInboxSeen(uid, next.mark);
  }, [uid, looking, inbox.pending, inbox.rows, inbox.seenAt]);

  // Leaving by unmounting (Back) ends the look too.
  const latest = useRef({ uid, rows: inbox.rows, seenAt: inbox.seenAt, pending: inbox.pending });
  latest.current = { uid, rows: inbox.rows, seenAt: inbox.seenAt, pending: inbox.pending };
  useEffect(
    () => () => {
      const l = latest.current;
      const end = inboxLookStep(lookRef.current, { looking: false, ready: !l.pending, rows: l.rows, seenAt: l.seenAt });
      if (l.uid && end.mark !== null) void markInboxSeen(l.uid, end.mark);
    },
    [],
  );

  const state = inbox.pending || look.before === undefined ? "loading" : inbox.error ? "failed" : "ready";
  return (
    <Screen nativeHeader refreshing={inbox.refreshing} onRefresh={inbox.retry}>
      <Stack.Screen options={{ title: t("inbox:title") }} />
      <InboxList
        state={state}
        rows={inbox.rows}
        seenBefore={look.before ?? null}
        unreadChats={inbox.unreadChats}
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
