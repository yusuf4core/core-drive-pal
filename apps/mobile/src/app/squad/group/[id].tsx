import { t } from "@/lib/i18n";
import type { GroupPerson } from "@4core/api";
import { groupInviteMessage, groupPowers, groupSize, groupTable } from "@4core/core/groups";
import { placeText, spokenPlace } from "@4core/core/league-week";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Crown, Ellipsis, Flag, MessageCircle, UserPlus } from "lucide-react-native";
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, Share, View } from "react-native";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { Avatar } from "@/components/squad/Avatar";
import { ChallengeCard } from "@/components/squad/ChallengeCard";
import { GroupDot } from "@/components/squad/GroupsTab";
import { useChallenges } from "@/data/challenges";
import { useChats } from "@/data/chats";
import { useGroup, useGroupActions, useGroupMembers } from "@/data/groups";
import { choose, type Choice } from "@/lib/choose";
import { Button, Card, EmptyState, IconButton, radius, space, Text, textLinkSlop, useColours, useToast } from "@/ui";
import { locale } from "@4core/core/i18n";

/** A group: who is in it, this week's table, its Group leader, its challenges, and the way into its chat. */
export default function GroupScreen() {
  const c = useColours();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const group = useGroup(id);
  const members = useGroupMembers(id);
  const chats = useChats();
  const challenges = useChallenges();
  const { leave, remove } = useGroupActions();
  const g = group.data;
  if (!g) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: "center" }}>
        <Stack.Screen options={{ title: t("screens:squad.groupId.group") }} />
        {group.isPending ? <ActivityIndicator color={c.accentText} /> : <EmptyState title={t("screens:squad.groupId.youReNotInThis")} body={t("screens:squad.groupId.itMayHaveClosedOr")} />}
      </View>
    );
  }
  const powers = groupPowers(g.role === "owner" ? "owner" : "member");
  const table = groupTable(members.data ?? []);
  const leader = table.find((m) => m.isLeader);
  const chat = chats.data?.find((x) => x.groupId === g.id);
  const theirs = (challenges.data ?? []).filter((x) => x.groupId === g.id);
  const failed = () => toast(t("errors:squad.groupId.thatDidnTWorkCheck"), "error");
  const share = () => g.inviteCode && void Share.share({ message: groupInviteMessage(g.name, g.inviteCode) }).catch(() => undefined);

  const confirmLeave = () => {
    const alone = (members.data?.length ?? 1) <= 1;
    Alert.alert(t("screens:squad.groupId.leave", { name: g.name }), alone ? t("screens:squad.groupId.youReTheLastOne") : g.role === "owner" ? t("screens:squad.groupId.theLongestStandingMemberRuns") : t("screens:squad.groupId.youCanJoinAgainWith"), [
      { text: t("screens:squad.groupId.stay"), style: "cancel" },
      { text: t("screens:squad.groupId.leave2"), style: "destructive", onPress: () => leave.mutate(g.id, { onSuccess: () => { toast(t("screens:squad.groupId.youLeft", { name: g.name })); router.back(); }, onError: failed }) },
    ], { cancelable: true });
  };
  const menu = () => {
    const choices: Choice[] = [{ label: t("screens:squad.groupId.shareInviteLink"), onPress: share }];
    if (powers.rename) choices.push({ label: t("screens:squad.groupId.editGroup"), onPress: () => router.push({ pathname: "/squad/group/new", params: { id: g.id } }) });
    else choices.push({ label: t("screens:squad.groupId.reportGroup"), destructive: true, onPress: () => router.push({ pathname: "/squad/report", params: { kind: "group", id: g.id } }) });
    choices.push({ label: t("screens:squad.groupId.leaveGroup"), destructive: true, onPress: confirmLeave });
    choose(undefined, choices);
  };
  const memberMenu = (m: GroupPerson) => {
    if (m.isMe) return;
    const choices: Choice[] = [];
    if (m.isFriend) choices.push({ label: t("screens:squad.groupId.see", { firstName: m.firstName }), onPress: () => router.push({ pathname: "/squad/member/[id]", params: { id: m.userId } }) });
    if (powers.removeMembers) {
      choices.push({
        label: t("screens:squad.groupId.remove", { firstName: m.firstName }),
        destructive: true,
        onPress: () => Alert.alert(t("screens:squad.groupId.remove2", { firstName: m.firstName }), t("screens:squad.groupId.theyCanJoinAgainIf"), [
          { text: t("screens:squad.groupId.cancel"), style: "cancel" },
          { text: t("screens:squad.groupId.remove3"), style: "destructive", onPress: () => remove.mutate({ groupId: g.id, memberId: m.userId }, { onSuccess: () => toast(t("screens:squad.groupId.isOutOfTheGroup", { firstName: m.firstName })), onError: failed }) },
        ], { cancelable: true }),
      });
    }
    choices.push({ label: t("screens:squad.groupId.report", { firstName: m.firstName }), destructive: true, onPress: () => router.push({ pathname: "/squad/report", params: { kind: "member", id: m.userId } }) });
    choose(undefined, choices);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: g.name, headerRight: () => <IconButton icon={<Ellipsis size={20} color={c.text} />} label={t("screens:squad.groupId.groupOptions")} variant="plain" size={36} onPress={menu} /> }} />
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.huge }} refreshControl={<RefreshControl refreshing={false} onRefresh={() => { void members.refetch(); void group.refetch(); void challenges.refetch(); }} />}>
        <View style={{ alignItems: "center", gap: space.sm }}>
          <GroupDot colour={g.colour} name={g.name} size={72} />
          <Text variant="title" align="center">{g.name}</Text>
          {g.description ? <Text tone="muted" align="center">{g.description}</Text> : null}
          <Text variant="label" tone="muted">{t("screens:squad.groupId.members", { groupSize: groupSize(g.members) })}</Text>
          {leader ? (
            <View accessible accessibilityLabel={t("screens:squad.groupId.groupLeader", { value: leader.isMe ? t("screens:squad.groupId.youLower") : leader.firstName })} style={{ flexDirection: "row", alignItems: "center", gap: space.xs, paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.pill, backgroundColor: c.accentSoft }}>
              <Crown size={14} color={c.accentText} />
              <Text variant="label" tone="accent">{t("screens:squad.groupId.groupLeader", { value: leader.isMe ? t("screens:squad.groupId.you") : leader.firstName })}</Text>
            </View>
          ) : null}
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          <Button label={t("screens:squad.groupId.chat")} icon={<MessageCircle size={18} color={c.onAccent} />} style={{ flexGrow: 1 }} disabled={!chat} onPress={() => chat && router.push({ pathname: "/squad/chat/[id]", params: { id: chat.id } })} />
          <Button label={t("screens:squad.groupId.invite")} variant="secondary" icon={<UserPlus size={18} color={c.text} />} style={{ flexGrow: 1 }} onPress={() => router.push({ pathname: "/squad/group/invite", params: { id: g.id } })} />
        </View>

        <Card style={{ padding: space.lg, gap: space.xs }}>
          <Text variant="heading">{t("screens:squad.groupId.thisWeek")}</Text>
          <Text variant="caption" tone="muted">{t("screens:squad.groupId.byWeeklyXpGroupLeader")}</Text>
          {members.isPending ? <ActivityIndicator color={c.accentText} /> : table.map((m) => (
            <Pressable
              key={m.userId}
              onPress={() => memberMenu(m)}
              disabled={m.isMe}
              accessibilityRole={m.isMe ? undefined : "button"}
              accessibilityLabel={(m.role === "owner" ? (m.isLeader ? t("screens:squad.groupId.xpRunsTheGroupGroupLeader", { spokenPlace: spokenPlace(m), value: m.isMe ? t("common:people.you") : m.firstName, weeklyXp: m.weeklyXp }) : t("screens:squad.groupId.xpRunsTheGroupNone", { spokenPlace: spokenPlace(m), value: m.isMe ? t("common:people.you") : m.firstName, weeklyXp: m.weeklyXp })) : (m.isLeader ? t("screens:squad.groupId.xpNoneGroupLeader", { spokenPlace: spokenPlace(m), value: m.isMe ? t("common:people.you") : m.firstName, weeklyXp: m.weeklyXp }) : t("screens:squad.groupId.xpNoneNone", { spokenPlace: spokenPlace(m), value: m.isMe ? t("common:people.you") : m.firstName, weeklyXp: m.weeklyXp })))}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 56, paddingVertical: space.sm, paddingHorizontal: space.sm, borderRadius: radius.inner, backgroundColor: m.isMe ? c.accentSoft : pressed ? c.pressed : "transparent" })}
            >
              <Text variant="data" tone="muted" style={{ minWidth: 20 }} align="center">{placeText(m)}</Text>
              <Avatar name={m.firstName} username={m.username} path={m.avatarPath} size={36} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="bodyStrong" numberOfLines={2}>{m.isMe ? t("screens:squad.groupId.you") : m.firstName}</Text>
                <Text variant="caption" tone="muted">{[t("screens:squad.groupId.level", { level: m.level }), m.role === "owner" ? t("screens:squad.groupId.runsTheGroup") : null].filter(Boolean).join(" · ")}</Text>
                {m.isLeader ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
                    <Crown size={12} color={c.accentText} />
                    <Text variant="caption" tone="accent">{t("screens:squad.groupId.groupLeader3")}</Text>
                  </View>
                ) : null}
              </View>
              <Text variant="data">{t("screens:squad.groupId.xp2", { weeklyXp: m.weeklyXp.toLocaleString(locale()) })}</Text>
            </Pressable>
          ))}
        </Card>

        <View style={{ gap: space.sm }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm }}>
            <SectionLabel>{t("screens:squad.groupId.challenges")}</SectionLabel>
            <Pressable onPress={() => router.push({ pathname: "/squad/challenge/new", params: { groupId: g.id } })} accessibilityRole="button" hitSlop={textLinkSlop} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
              <Text variant="label" tone="accent">{t("screens:squad.groupId.startOne")}</Text>
            </Pressable>
          </View>
          {theirs.length ? theirs.map((x) => <ChallengeCard key={x.id} challenge={x} />) : (
            <Card style={{ padding: space.lg, flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <Flag size={18} color={c.accentText} />
              <Text tone="muted" style={{ flex: 1 }}>{t("screens:squad.groupId.noChallengeThisWeekStart")}</Text>
            </Card>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
