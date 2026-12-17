// Invite friends to the open session. They get a push (queued until push notifications are live) and see it on Train.
import { t } from "@/lib/i18n";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { Avatar } from "@/components/squad/Avatar";
import { useSquadPeople } from "@/data/squad";
import { useTogetherActions } from "@/data/together";
import { Button, ListGroup, ListRow, Text, useToast } from "@/ui";

export default function InviteTogether() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const friends = (useSquadPeople().data ?? []).filter((p) => p.relation === "friend");
  const { invite } = useTogetherActions();
  const [sent, setSent] = useState<string[]>([]);
  const ask = (friendId: string) =>
    invite.mutate({ sessionId: id, friendId }, {
      onSuccess: (r) => (r.ok ? setSent((s) => [...s, friendId]) : toast(r.reason, "error")),
      onError: () => toast(t("errors:together.invite.couldnTSendCheckYour"), "error"),
    });
  return (
    <SheetScreen title={t("screens:together.invite.inviteFriends")} footer={<Button label={t("screens:together.invite.done")} onPress={() => router.back()} />}>
      {friends.length === 0 ? <Text tone="muted">{t("screens:together.invite.addFriendsInSquadTo")}</Text> : null}
      <ListGroup>
        {friends.map((f) => (
          <ListRow key={f.id} label={f.firstName} icon={<Avatar name={f.firstName} username={f.username} path={f.avatarPath} size={32} />}
            value={sent.includes(f.id) ? t("screens:together.invite.invited") : undefined} onPress={sent.includes(f.id) ? undefined : () => ask(f.id)} />
        ))}
      </ListGroup>
    </SheetScreen>
  );
}
