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
import { Button, Card, EmptyState, IconButton, radius, space, Text, useColours, useToast } from "@/ui";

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
        <Stack.Screen options={{ title: "Group" }} />
        {group.isPending ? <ActivityIndicator color={c.accentText} /> : <EmptyState title="You’re not in this group" body="It may have closed, or you left." />}
      </View>
    );
  }
  const powers = groupPowers(g.role === "owner" ? "owner" : "member");
  const table = groupTable(members.data ?? []);
  const leader = table.find((m) => m.isLeader);
  const chat = chats.data?.find((x) => x.groupId === g.id);
  const theirs = (challenges.data ?? []).filter((x) => x.groupId === g.id);
  const failed = () => toast("That didn’t work. Check your connection.", "error");
  const share = () => g.inviteCode && void Share.share({ message: groupInviteMessage(g.name, g.inviteCode) }).catch(() => undefined);

  const confirmLeave = () => {
    const alone = (members.data?.length ?? 1) <= 1;
    Alert.alert(`Leave ${g.name}?`, alone ? "You’re the last one in, so the group closes." : g.role === "owner" ? "The longest-standing member runs it after you." : "You can join again with its code.", [
      { text: "Stay", style: "cancel" },
      { text: "Leave", style: "destructive", onPress: () => leave.mutate(g.id, { onSuccess: () => { toast(`You left ${g.name}.`); router.back(); }, onError: failed }) },
    ]);
  };
  const menu = () => {
    const choices: Choice[] = [{ label: "Share invite link", onPress: share }];
    if (powers.rename) choices.push({ label: "Edit group", onPress: () => router.push({ pathname: "/squad/group/new", params: { id: g.id } }) });
    else choices.push({ label: "Report group", destructive: true, onPress: () => router.push({ pathname: "/squad/report", params: { kind: "group", id: g.id } }) });
    choices.push({ label: "Leave group", destructive: true, onPress: confirmLeave });
    choose(undefined, choices);
  };
  const memberMenu = (m: GroupPerson) => {
    if (m.isMe) return;
    const choices: Choice[] = [];
    if (m.isFriend) choices.push({ label: `See ${m.firstName}`, onPress: () => router.push({ pathname: "/squad/member/[id]", params: { id: m.userId } }) });
    if (powers.removeMembers) {
      choices.push({
        label: `Remove ${m.firstName}`,
        destructive: true,
        onPress: () => Alert.alert(`Remove ${m.firstName}?`, "They can join again if someone shares the code with them.", [
          { text: "Cancel", style: "cancel" },
          { text: "Remove", style: "destructive", onPress: () => remove.mutate({ groupId: g.id, memberId: m.userId }, { onSuccess: () => toast(`${m.firstName} is out of the group.`), onError: failed }) },
        ]),
      });
    }
    choices.push({ label: `Report ${m.firstName}`, destructive: true, onPress: () => router.push({ pathname: "/squad/report", params: { kind: "member", id: m.userId } }) });
    choose(undefined, choices);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: g.name, headerRight: () => <IconButton icon={<Ellipsis size={20} color={c.text} />} label="Group options" variant="plain" size={36} onPress={menu} /> }} />
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.huge }} refreshControl={<RefreshControl refreshing={false} onRefresh={() => { void members.refetch(); void group.refetch(); void challenges.refetch(); }} />}>
        <View style={{ alignItems: "center", gap: space.sm }}>
          <GroupDot colour={g.colour} name={g.name} size={72} />
          <Text variant="title" align="center">{g.name}</Text>
          {g.description ? <Text tone="muted" align="center">{g.description}</Text> : null}
          <Text variant="label" tone="muted">{groupSize(g.members)} members</Text>
          {leader ? (
            <View accessible accessibilityLabel={`Group leader: ${leader.isMe ? "you" : leader.firstName}`} style={{ flexDirection: "row", alignItems: "center", gap: space.xs, paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.pill, backgroundColor: c.accentSoft }}>
              <Crown size={14} color={c.accentText} />
              <Text variant="label" tone="accent">Group leader: {leader.isMe ? "You" : leader.firstName}</Text>
            </View>
          ) : null}
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          <Button label="Chat" icon={<MessageCircle size={18} color={c.onAccent} />} style={{ flexGrow: 1 }} disabled={!chat} onPress={() => chat && router.push({ pathname: "/squad/chat/[id]", params: { id: chat.id } })} />
          <Button label="Invite" variant="secondary" icon={<UserPlus size={18} color={c.text} />} style={{ flexGrow: 1 }} onPress={() => router.push({ pathname: "/squad/group/invite", params: { id: g.id } })} />
        </View>

        <Card style={{ padding: space.lg, gap: space.xs }}>
          <Text variant="heading">This week</Text>
          <Text variant="caption" tone="muted">By weekly XP. Group leader goes to the most XP in each 48 hours.</Text>
          {members.isPending ? <ActivityIndicator color={c.accentText} /> : table.map((m) => (
            <Pressable
              key={m.userId}
              onPress={() => memberMenu(m)}
              disabled={m.isMe}
              accessibilityRole={m.isMe ? undefined : "button"}
              accessibilityLabel={`${spokenPlace(m)}. ${m.isMe ? "You" : m.firstName}${m.role === "owner" ? ", runs the group" : ""}${m.isLeader ? ", Group leader" : ""}, ${m.weeklyXp} XP`}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 56, paddingVertical: space.sm, paddingHorizontal: space.sm, borderRadius: radius.inner, backgroundColor: m.isMe ? c.accentSoft : pressed ? c.pressed : "transparent" })}
            >
              <Text variant="data" tone="muted" style={{ minWidth: 20 }} align="center">{placeText(m)}</Text>
              <Avatar name={m.firstName} username={m.username} path={m.avatarPath} size={36} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="bodyStrong" numberOfLines={2}>{m.isMe ? "You" : m.firstName}</Text>
                <Text variant="caption" tone="muted">{[`Level ${m.level}`, m.role === "owner" ? "Runs the group" : null].filter(Boolean).join(" · ")}</Text>
                {m.isLeader ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
                    <Crown size={12} color={c.accentText} />
                    <Text variant="caption" tone="accent">Group leader</Text>
                  </View>
                ) : null}
              </View>
              <Text variant="data">{m.weeklyXp.toLocaleString("en-GB")} XP</Text>
            </Pressable>
          ))}
        </Card>

        <View style={{ gap: space.sm }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm }}>
            <SectionLabel>Challenges</SectionLabel>
            <Pressable onPress={() => router.push({ pathname: "/squad/challenge/new", params: { groupId: g.id } })} accessibilityRole="button" hitSlop={8} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
              <Text variant="label" tone="accent">Start one</Text>
            </Pressable>
          </View>
          {theirs.length ? theirs.map((x) => <ChallengeCard key={x.id} challenge={x} />) : (
            <Card style={{ padding: space.lg, flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <Flag size={18} color={c.accentText} />
              <Text tone="muted" style={{ flex: 1 }}>No challenge this week. Start one for the group.</Text>
            </Card>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
