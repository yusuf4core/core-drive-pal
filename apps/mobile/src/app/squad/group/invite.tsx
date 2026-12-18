import { t } from "@/lib/i18n";
import { groupInviteMessage, groupLink } from "@4core/core/groups";
import { useLocalSearchParams } from "expo-router";
import { Share2 } from "lucide-react-native";
import { useState } from "react";
import { Share, View } from "react-native";
import { SectionLabel, SheetScreen } from "@/components/fuel/SheetScreen";
import { Person } from "@/components/squad/FriendsTab";
import { useGroup, useGroupActions, useGroupMembers } from "@/data/groups";
import { useSquadPeople } from "@/data/squad";
import { Button, Card, EmptyState, radius, space, Text, useColours, useToast } from "@/ui";

/** Ask friends in, or share the group's link and code with anyone. */
export default function InviteToGroup() {
  const c = useColours();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const g = useGroup(id).data;
  const members = useGroupMembers(id).data ?? [];
  const friends = (useSquadPeople().data ?? []).filter((p) => p.relation === "friend" && !members.some((m) => m.userId === p.id));
  const { invite } = useGroupActions();
  const [asked, setAsked] = useState<string[]>([]);
  if (!g) return <SheetScreen title={t("screens:squad.groupInvite.invite")}><EmptyState title={t("screens:squad.groupInvite.youReNotInThis")} /></SheetScreen>;
  const code = g.inviteCode ?? "";
  return (
    <SheetScreen title={t("screens:squad.groupInvite.inviteTo", { name: g.name })}>
      <Card style={{ padding: space.lg, gap: space.md }}>
        <Text variant="caption" tone="muted">{t("screens:squad.groupInvite.inviteCode")}</Text>
        <Text variant="title" accessibilityLabel={t("screens:squad.groupInvite.code", { split: code.split("").join(" ") })} style={{ letterSpacing: 2 }}>{code.slice(0, 4)}-{code.slice(4)}</Text>
        <Text variant="caption" tone="muted" selectable>{groupLink(code)}</Text>
        <Button label={t("screens:squad.groupInvite.shareLink")} icon={<Share2 size={18} color={c.onAccent} />} onPress={() => void Share.share({ message: groupInviteMessage(g.name, code) }).catch(() => undefined)} />
      </Card>
      <View style={{ gap: space.sm }}>
        <SectionLabel>{t("screens:squad.groupInvite.friends")}</SectionLabel>
        {friends.length ? friends.map((p) => {
          const done = asked.includes(p.id);
          return (
            <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderRadius: radius.inner, backgroundColor: c.surface2 }}>
              <View style={{ flex: 1, minWidth: 0 }}><Person p={p} /></View>
              <Button
                label={done ? t("screens:squad.groupInvite.asked") : t("screens:squad.groupInvite.invite")}
                variant={done ? "secondary" : "primary"}
                disabled={done || invite.isPending}
                onPress={() => invite.mutate({ groupId: g.id, friendId: p.id }, {
                  onSuccess: (r) => (r.ok ? (setAsked((a) => [...a, p.id]), toast(t("screens:squad.groupInvite.inviteSentTo", { firstName: p.firstName }))) : toast(r.reason, "error")),
                  onError: () => toast(t("errors:squad.groupInvite.thatDidnTWorkCheck"), "error"),
                })}
              />
            </View>
          );
        }) : <Text tone="muted">{t("screens:squad.groupInvite.allYourFriendsAreIn")}</Text>}
      </View>
    </SheetScreen>
  );
}
