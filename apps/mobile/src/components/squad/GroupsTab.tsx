import { listParts, t } from "@/lib/i18n";
import type { GroupSummary } from "@4core/api";
import { groupSize } from "@4core/core/groups";
import { router } from "expo-router";
import { Crown, Flag, Plus, Ticket, Users } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { useChallenges } from "@/data/challenges";
import { useOneOnOnes } from "@/data/one-on-ones";
import { useGroupActions, useGroups } from "@/data/groups";
import { usePlayFairFirst } from "@/data/play-fair";
import { Button, Card, fixed, EmptyState, radius, space, useColours, useToast, Text } from "@/ui";
import { ChallengeCard } from "./ChallengeCard";
import { OneOnOneCard } from "./OneOnOneCard";

/** Groups: invites first, then challenges on now (1v1s first), then the member's groups. */
export function GroupsTab() {
  const c = useColours();
  const groups = useGroups();
  const challenges = useChallenges();
  const invites = (groups.data ?? []).filter((g) => g.role === "invited");
  const mine = (groups.data ?? []).filter((g) => g.role !== "invited");
  const live = challenges.data ?? [];
  const duels = useOneOnOnes().data ?? [];

  return (
    <>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <Button label={t("screens:squad.groupsTab.newGroup")} icon={<Plus size={18} color={c.onAccent} />} style={{ flexGrow: 1 }} onPress={() => router.push("/squad/group/new")} />
        <Button label={t("screens:squad.groupsTab.joinWithACode")} variant="secondary" icon={<Ticket size={18} color={c.text} />} style={{ flexGrow: 1 }} onPress={() => router.push("/squad/group/join")} />
      </View>
      {invites.length ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>{t("screens:squad.groupsTab.invites")}</SectionLabel>
          {invites.map((g) => <Invite key={g.id} group={g} />)}
        </View>
      ) : null}
      <View style={{ gap: space.sm }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm }}>
          <SectionLabel>{t("screens:squad.groupsTab.challenges")}</SectionLabel>
          <Pressable onPress={() => router.push("/squad/challenge/new")} accessibilityRole="button" hitSlop={8} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
            <Text variant="label" tone="accent">{t("screens:squad.groupsTab.startOne")}</Text>
          </Pressable>
        </View>
        {duels.map((x) => <OneOnOneCard key={x.id} item={x} />)}
        {live.length ? live.map((x) => <ChallengeCard key={x.id} challenge={x} />) : duels.length ? null : (
          <Card style={{ padding: space.lg, gap: space.xs }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <Flag size={18} color={c.accentText} />
              <Text variant="bodyStrong">{t("screens:squad.groupsTab.aWeekAGoalTogether")}</Text>
            </View>
            <Text tone="muted">{t("screens:squad.groupsTab.startAChallengeWithA")}</Text>
          </Card>
        )}
      </View>
      <View style={{ gap: space.sm }}>
        <SectionLabel>{t("screens:squad.groupsTab.yourGroups")}</SectionLabel>
        {mine.length ? mine.map((g) => <GroupRow key={g.id} group={g} />) : groups.isPending ? null : groups.isError ? (
          <EmptyState title={t("screens:squad.groupsTab.couldNotLoadYourGroups")} body={t("screens:squad.groupsTab.checkYourConnection")} action={{ label: t("screens:squad.groupsTab.tryAgain"), onPress: () => void groups.refetch() }} />
        ) : (
          <EmptyState icon={<Users size={40} color={c.accentText} />} title={t("screens:squad.groupsTab.noGroupsYet")} body={t("screens:squad.groupsTab.makeOneForYourGym")} />
        )}
      </View>
    </>
  );
}

export function GroupDot({ colour, size = 44, name }: { colour: string; size?: number; name: string }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, borderRadius: radius.inner * (size / 56), backgroundColor: colour, alignItems: "center", justifyContent: "center" }}>
      <Text variant="subheading" maxFontSizeMultiplier={1.2} style={{ color: fixed.white, fontSize: size * 0.42, lineHeight: size * 0.53 }}>{name.trim().charAt(0).toUpperCase()}</Text>
    </View>
  );
}

function GroupRow({ group: g }: { group: GroupSummary }) {
  const c = useColours();
  return (
    <Card onPress={() => router.push({ pathname: "/squad/group/[id]", params: { id: g.id } })} accessibilityLabel={(g.leaderName ? t("screens:squad.groupsTab.membersLedBy", { name: g.name, groupSize: groupSize(g.members), leaderName: g.leaderName }) : t("screens:squad.groupsTab.membersNone", { name: g.name, groupSize: groupSize(g.members) }))} style={{ padding: space.lg, flexDirection: "row", alignItems: "center", gap: space.md }}>
      <GroupDot colour={g.colour} name={g.name} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text variant="bodyStrong" numberOfLines={2}>{g.name}</Text>
        <Text variant="caption" tone="muted">{listParts([groupSize(g.members), g.role === "owner" && t("screens:squad.groupsTab.youRunIt")])}</Text>
        {g.leaderName ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
            <Crown size={13} color={c.accentText} />
            <Text variant="caption" tone="accent" style={{ flexShrink: 1 }}>{t("screens:squad.groupsTab.groupLeader", { leaderName: g.leaderName })}</Text>
          </View>
        ) : null}
      </View>
    </Card>
  );
}

function Invite({ group: g }: { group: GroupSummary }) {
  const toast = useToast();
  const { accept, decline } = useGroupActions();
  const playFairFirst = usePlayFairFirst();
  const busy = accept.isPending || decline.isPending;
  const failed = () => toast(t("errors:squad.groupsTab.thatDidnTWorkCheck"), "error");
  return (
    <Card style={{ padding: space.lg, gap: space.md }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <GroupDot colour={g.colour} name={g.name} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="bodyStrong">{g.name}</Text>
          <Text variant="caption" tone="muted">{listParts([g.invitedBy ? t("screens:squad.groupsTab.askedYouIn", { invitedBy: g.invitedBy }) : t("screens:squad.groupsTab.youReInvited"), groupSize(g.members)])}</Text>
        </View>
      </View>
      {g.description ? <Text tone="muted">{g.description}</Text> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <Button label={t("screens:squad.groupsTab.join")} style={{ flexGrow: 1 }} disabled={busy} onPress={() => playFairFirst("squad", () => accept.mutate(g.id, { onSuccess: (r) => (r.ok ? toast(t("screens:squad.groupsTab.youReIn", { name: g.name })) : toast(r.reason, "error")), onError: failed }))} />
        <Button label={t("screens:squad.groupsTab.decline")} variant="secondary" style={{ flexGrow: 1 }} disabled={busy} onPress={() => decline.mutate(g.id, { onError: failed })} />
      </View>
    </Card>
  );
}
