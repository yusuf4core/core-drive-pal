import { router, useLocalSearchParams } from "expo-router";
import { Alert, View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { Avatar } from "@/components/squad/Avatar";
import { LeagueBadge } from "@/components/league/LeagueBadge";
import { confirmBlock } from "@/components/squad/PostCard";
import { useFriendActions, useSquadPeople } from "@/data/squad";
import { useMyTogether, useTogetherActions } from "@/data/together";
import { Button, EmptyState, ListGroup, ListRow, radius, space, Text, useColours, useToast } from "@/ui";

/** A friend's card: first name, username, photo, streak, level, league and weekly XP. Nothing else. A 1v1 and training together start here. */
export default function FriendCard() {
  const c = useColours();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const people = useSquadPeople();
  const { nudge, remove, block } = useFriendActions();
  const p = people.data?.find((x) => x.id === id && x.relation === "friend");
  const { current } = useMyTogether();
  const { invite } = useTogetherActions();
  const failed = () => toast("That didn’t work. Check your connection.", "error");
  if (!p) return <SheetScreen title="Friend">{people.isPending ? null : <EmptyState title="Not in your friends" body="They may have left Squad." />}</SheetScreen>;

  const stats = [["Streak", p.streak === 1 ? "1 day" : `${p.streak ?? 0} days`], ["Level", String(p.level ?? 1)], ["This week", `${(p.weeklyXp ?? 0).toLocaleString("en-GB")} XP`]] as const;
  return (
    <SheetScreen title={p.firstName} {...(p.username ? { subtitle: `@${p.username}` } : {})}>
      <View style={{ alignItems: "center", gap: space.md }}>
        <Avatar name={p.firstName} username={p.username} path={p.avatarPath} size={96} />
        {p.leagueTier ? (
          <View accessible accessibilityLabel={`${p.leagueTier} league`} style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <LeagueBadge tier={p.leagueTier} size={44} sheen />
            <Text variant="subheading">{p.leagueTier} league</Text>
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {stats.map(([label, value]) => (
          <View key={label} accessible accessibilityLabel={`${label}: ${value}`} style={{ flexGrow: 1, flexBasis: "28%", backgroundColor: c.surface2, borderRadius: radius.inner, padding: space.md, gap: 2, alignItems: "center" }}>
            <Text variant="caption" tone="muted" align="center">{label}</Text>
            <Text variant="heading" align="center">{value}</Text>
          </View>
        ))}
      </View>
      <Button label={`Message ${p.firstName}`} onPress={() => { router.back(); router.push({ pathname: "/squad/chat/[id]", params: { id: "new", friend: p.id } }); }} />
      <Button
        variant="secondary"
        label={`Challenge ${p.firstName} to a 1v1`}
        onPress={() => { router.back(); router.push({ pathname: "/squad/challenge/new", params: { kind: "one-on-one", friendId: p.id } }); }}
      />
      <Button
        variant="secondary"
        label={current ? `Invite ${p.firstName} to train together` : `Train together with ${p.firstName}`}
        loading={invite.isPending}
        onPress={() => {
          if (!current) { router.back(); router.push({ pathname: "/together", params: { invite: p.id } }); return; }
          invite.mutate({ sessionId: current.id, friendId: p.id }, { onSuccess: (r) => toast(r.ok ? `${p.firstName} is invited.` : r.reason, r.ok ? undefined : "error"), onError: failed });
        }}
      />
      <Button
        variant="secondary"
        label={p.nudged ? "Nudged today" : `Nudge ${p.firstName}`}
        disabled={p.nudged || nudge.isPending}
        onPress={() => nudge.mutate(p.id, { onSuccess: (sent) => toast(sent ? `You nudged ${p.firstName}.` : "One nudge a day."), onError: failed })}
      />
      <ListGroup>
        <ListRow
          label="Remove friend"
          onPress={() => Alert.alert(`Remove ${p.firstName}?`, "You won’t see each other’s posts or progress.", [
            { text: "Cancel", style: "cancel" },
            { text: "Remove", style: "destructive", onPress: () => remove.mutate(p.id, { onSuccess: () => { toast("Friend removed."); router.back(); }, onError: failed }) },
          ])}
        />
        <ListRow label="Report" destructive onPress={() => router.push({ pathname: "/squad/report", params: { kind: "member", id: p.id } })} />
        <ListRow label="Block" destructive onPress={() => confirmBlock(p.firstName, () => block.mutate(p.id, { onSuccess: () => { toast(`${p.firstName} is blocked.`); router.back(); }, onError: failed }))} />
      </ListGroup>
    </SheetScreen>
  );
}
