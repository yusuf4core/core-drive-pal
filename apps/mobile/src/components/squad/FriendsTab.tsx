import { listParts, t } from "@/lib/i18n";
import type { SquadPerson } from "@4core/api";
import { placeText, spokenPlace, type Place } from "@4core/core/league-week";
import { friendsTable } from "@4core/core/squad";
import { isoWeekKey } from "@4core/core/game";
import { ukDate } from "@4core/core/time-zones";
import { router } from "expo-router";
import { Flame, UserPlus, Users } from "lucide-react-native";
import { Pressable, useWindowDimensions, View } from "react-native";
import { useGameState, useProfile } from "@/data/queries";
import { useFriendActions, useSquadPeople } from "@/data/squad";
import { Button, Card, EmptyState, radius, space, Text, useColours, useToast } from "@/ui";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { Avatar } from "./Avatar";
import { formatNumber, locale } from "@4core/core/i18n";

export function FriendsTab() {
  const c = useColours();
  const people = useSquadPeople();
  const profile = useProfile().data;
  const game = useGameState().data;
  const of = (relation: SquadPerson["relation"]) => (people.data ?? []).filter((p) => p.relation === relation);
  const friends = of("friend");
  const incoming = of("incoming");
  const outgoing = of("outgoing");
  // Last week's XP never counts as this week's.
  const thisWeek = game?.week_key === isoWeekKey(ukDate(Date.now()));
  const table = friendsTable([
    ...friends.map((p) => ({ id: p.id, firstName: p.firstName, username: p.username, avatarPath: p.avatarPath, streak: p.streak ?? 0, weeklyXp: p.weeklyXp ?? 0, nudgedMe: p.nudgedMeAt !== null, me: false })),
    { id: "me", firstName: profile?.first_name || t("common:people.you"), username: profile?.username ?? null, avatarPath: null, streak: game?.streak_days ?? 0, weeklyXp: thisWeek ? (game?.weekly_xp ?? 0) : 0, nudgedMe: false, me: true },
  ]);

  return (
    <>
      <Button label={t("screens:squad.friendsTab.addFriends")} icon={<UserPlus size={18} color={c.onAccent} />} onPress={() => router.push("/squad/add")} />
      {incoming.length ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>{t("screens:squad.friendsTab.friendRequests")}</SectionLabel>
          {incoming.map((p) => <Request key={p.id} person={p} />)}
        </View>
      ) : null}
      {friends.length ? (
        <Card style={{ padding: space.lg, gap: space.xs }}>
          <Text variant="heading">{t("screens:squad.friendsTab.thisWeek")}</Text>
          <Text variant="caption" tone="muted">{t("screens:squad.friendsTab.byWeeklyXp")}</Text>
          {table.map((p) => <Row key={p.id} p={p} />)}
        </Card>
      ) : people.isPending || incoming.length ? null : people.isError ? (
        <EmptyState title={t("screens:squad.friendsTab.couldNotLoadYourFriends")} body={t("screens:squad.friendsTab.checkYourConnection")} action={{ label: t("screens:squad.friendsTab.tryAgain"), onPress: () => void people.refetch() }} />
      ) : (
        <EmptyState icon={<Users size={40} color={c.accentText} />} title={t("screens:squad.friendsTab.noFriendsYet")} body={t("screens:squad.friendsTab.addSomeoneByTheirUsername")} />
      )}
      {outgoing.length ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>{t("screens:squad.friendsTab.waitingForAReply")}</SectionLabel>
          {outgoing.map((p) => <Waiting key={p.id} person={p} />)}
        </View>
      ) : null}
    </>
  );
}

type TableRow = { id: string; firstName: string; username: string | null; avatarPath: string | null; streak: number; weeklyXp: number; nudgedMe: boolean; me: boolean } & Place;

function Row({ p }: { p: TableRow }) {
  const c = useColours();
  const large = useWindowDimensions().fontScale >= 1.35;
  const xp = <Text variant="data">{t("screens:squad.friendsTab.xp", { weeklyXp: p.weeklyXp.toLocaleString(locale()) })}</Text>;
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/squad/member/[id]", params: { id: p.id } })}
      disabled={p.me}
      accessibilityRole={p.me ? undefined : "button"}
      accessibilityLabel={(p.nudgedMe ? t("screens:squad.friendsTab.xpDayStreakNudgedYou", { spokenPlace: spokenPlace(p), value: p.me ? t("common:people.you") : p.firstName, weeklyXp: p.weeklyXp, streak: p.streak }) : t("screens:squad.friendsTab.xpDayStreakNone", { spokenPlace: spokenPlace(p), value: p.me ? t("common:people.you") : p.firstName, weeklyXp: p.weeklyXp, streak: p.streak }))}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 60, paddingVertical: space.sm, paddingHorizontal: space.sm, borderRadius: radius.inner, backgroundColor: p.me ? c.accentSoft : pressed ? c.pressed : "transparent" })}
    >
      <Text variant="data" tone="muted" style={{ minWidth: 20 }} align="center">{placeText(p)}</Text>
      <Avatar name={p.firstName} username={p.username} path={p.avatarPath} size={40} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="bodyStrong" numberOfLines={large ? 2 : 1}>{p.me ? t("screens:squad.friendsTab.you") : p.firstName}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
          <Flame size={14} color={p.streak ? c.core.energy : c.textMuted} fill={p.streak ? c.core.energy : "transparent"} />
          <Text variant="caption" tone="muted" style={{ flexShrink: 1 }}>{listParts([formatNumber(p.streak), p.nudgedMe && t("screens:squad.friendsTab.nudgedYou")])}</Text>
        </View>
        {large ? xp : null}
      </View>
      {large ? null : xp}
    </Pressable>
  );
}

function Request({ person: p }: { person: SquadPerson }) {
  const toast = useToast();
  const { accept, remove } = useFriendActions();
  const busy = accept.isPending || remove.isPending;
  const failed = () => toast(t("errors:squad.friendsTab.thatDidnTWorkCheck"), "error");
  return (
    <Card style={{ padding: space.lg }}>
      <Person p={p} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <Button label={t("screens:squad.friendsTab.accept")} style={{ flexGrow: 1 }} disabled={busy} onPress={() => accept.mutate(p.id, { onSuccess: (ok) => toast(ok ? t("screens:squad.friendsTab.youAndAreFriends", { firstName: p.firstName }) : t("screens:squad.friendsTab.thatRequestHasGone")), onError: failed })} />
        <Button label={t("screens:squad.friendsTab.decline")} variant="secondary" style={{ flexGrow: 1 }} disabled={busy} onPress={() => remove.mutate(p.id, { onError: failed })} />
      </View>
    </Card>
  );
}

function Waiting({ person: p }: { person: SquadPerson }) {
  const toast = useToast();
  const { remove } = useFriendActions();
  return (
    <Card style={{ padding: space.lg }}>
      <Person p={p} />
      <Button label={t("screens:squad.friendsTab.cancelRequest")} variant="secondary" disabled={remove.isPending} onPress={() => remove.mutate(p.id, { onError: () => toast(t("errors:squad.friendsTab.thatDidnTWorkCheck"), "error") })} />
    </Card>
  );
}

export function Person({ p }: { p: { firstName: string; username: string | null; avatarPath: string | null } }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
      <Avatar name={p.firstName} username={p.username} path={p.avatarPath} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="bodyStrong">{p.firstName}</Text>
        {p.username ? <Text variant="caption" tone="muted">@{p.username}</Text> : null}
      </View>
    </View>
  );
}
