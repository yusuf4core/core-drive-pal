import { t } from "@/lib/i18n";
import { router, useLocalSearchParams } from "expo-router";
import { Alert, View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { Avatar } from "@/components/squad/Avatar";
import { LeagueBadge } from "@/components/league/LeagueBadge";
import { confirmBlock } from "@/components/squad/PostCard";
import { useFriendActions, useSquadPeople } from "@/data/squad";
import { useMyTogether, useTogetherActions } from "@/data/together";
import { Button, EmptyState, ListGroup, ListRow, radius, space, Text, useColours, useToast } from "@/ui";
import { locale } from "@4core/core/i18n";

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
  const failed = () => toast(t("errors:squad.memberId.thatDidnTWorkCheck"), "error");
  if (!p) return <SheetScreen title={t("screens:squad.memberId.friend")}>{people.isPending ? null : <EmptyState title={t("screens:squad.memberId.notInYourFriends")} body={t("screens:squad.memberId.theyMayHaveLeftSquad")} />}</SheetScreen>;

  const stats = [[t("screens:squad.memberId.streak"), t("screens:squad.memberId.n1Day", { count: p.streak, value: p.streak ?? 0 })], [t("screens:squad.memberId.level"), (p.level ?? 1).toLocaleString(locale())], [t("screens:squad.memberId.thisWeek"), t("screens:squad.memberId.xp", { value: (p.weeklyXp ?? 0).toLocaleString(locale()) })]] as const;
  return (
    <SheetScreen title={p.firstName} {...(p.username ? { subtitle: `@${p.username}` } : {})}>
      <View style={{ alignItems: "center", gap: space.md }}>
        <Avatar name={p.firstName} username={p.username} path={p.avatarPath} size={96} />
        {p.leagueTier ? (
          <View accessible accessibilityLabel={t("screens:squad.memberId.league", { leagueTier: p.leagueTier })} style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <LeagueBadge tier={p.leagueTier} size={44} sheen />
            <Text variant="subheading">{t("screens:squad.memberId.league", { leagueTier: p.leagueTier })}</Text>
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
      <Button label={t("screens:squad.memberId.message", { firstName: p.firstName })} onPress={() => { router.back(); router.push({ pathname: "/squad/chat/[id]", params: { id: "new", friend: p.id } }); }} />
      <Button
        variant="secondary"
        label={t("screens:squad.memberId.challengeToA1v1", { firstName: p.firstName })}
        onPress={() => { router.back(); router.push({ pathname: "/squad/challenge/new", params: { kind: "one-on-one", friendId: p.id } }); }}
      />
      <Button
        variant="secondary"
        label={current ? t("screens:squad.memberId.inviteToTrainTogether", { firstName: p.firstName }) : t("screens:squad.memberId.trainTogetherWith", { firstName: p.firstName })}
        loading={invite.isPending}
        onPress={() => {
          if (!current) { router.back(); router.push({ pathname: "/together", params: { invite: p.id } }); return; }
          invite.mutate({ sessionId: current.id, friendId: p.id }, { onSuccess: (r) => toast(r.ok ? t("screens:squad.memberId.isInvited", { firstName: p.firstName }) : r.reason, r.ok ? undefined : "error"), onError: failed });
        }}
      />
      <Button
        variant="secondary"
        label={p.nudged ? t("screens:squad.memberId.nudgedToday") : t("screens:squad.memberId.nudge", { firstName: p.firstName })}
        disabled={p.nudged || nudge.isPending}
        onPress={() => nudge.mutate(p.id, { onSuccess: (sent) => toast(sent ? t("screens:squad.memberId.youNudged", { firstName: p.firstName }) : t("screens:squad.memberId.oneNudgeADay")), onError: failed })}
      />
      <ListGroup>
        <ListRow
          label={t("screens:squad.memberId.removeFriend")}
          onPress={() => Alert.alert(t("screens:squad.memberId.remove", { firstName: p.firstName }), t("screens:squad.memberId.youWonTSeeEach"), [
            { text: t("screens:squad.memberId.cancel"), style: "cancel" },
            { text: t("screens:squad.memberId.remove2"), style: "destructive", onPress: () => remove.mutate(p.id, { onSuccess: () => { toast(t("screens:squad.memberId.friendRemoved")); router.back(); }, onError: failed }) },
          ], { cancelable: true })}
        />
        <ListRow label={t("screens:squad.memberId.report")} destructive onPress={() => router.push({ pathname: "/squad/report", params: { kind: "member", id: p.id } })} />
        <ListRow label={t("screens:squad.memberId.block")} destructive onPress={() => confirmBlock(p.firstName, () => block.mutate(p.id, { onSuccess: () => { toast(t("screens:squad.memberId.isBlocked", { firstName: p.firstName })); router.back(); }, onError: failed }))} />
      </ListGroup>
    </SheetScreen>
  );
}
