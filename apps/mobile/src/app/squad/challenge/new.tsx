import { t } from "@/lib/i18n";
import { memberMessage } from "@4core/api";
import { availableChallenges, CHALLENGE_FRIENDS_MAX, type ChallengeId } from "@4core/core/challenges";
import { ONE_ON_ONE_ACTIVE_MAX, ONE_ON_ONE_XP, oneOnOneMetricsFor, type OneOnOneMetric } from "@4core/core/one-on-one";
import { stepsChallengeLine } from "@4core/core/health-app-names";
import { healthAppPhone } from "@/lib/health-connect";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { useChallengeActions } from "@/data/challenges";
import { useGroups } from "@/data/groups";
import { useHealthConnected, useOneOnOneActions } from "@/data/one-on-ones";
import { usePlayFairFirst } from "@/data/play-fair";
import { useSquadPeople } from "@/data/squad";
import { Button, ListGroup, ListRow, SegmentedControl, space, Text, useToast } from "@/ui";

type Who = { groupId: string } | { friendIds: string[] };
type Kind = "group" | "one-on-one";

/**
 * Start a challenge: a week-long one for a group or up to 5 friends, or a 1v1 against one friend. A friend's card opens
 * this on 1v1 with them picked (`kind=one-on-one&friendId=`).
 */
export default function NewChallenge() {
  const params = useLocalSearchParams<{ groupId?: string; kind?: Kind; friendId?: string }>();
  const [kind, setKind] = useState<Kind>(params.kind === "one-on-one" || params.friendId ? "one-on-one" : "group");
  return kind === "group" ? <GroupChallenge kind={kind} setKind={setKind} groupId={params.groupId} /> : <OneOnOne kind={kind} setKind={setKind} friendId={params.friendId} />;
}

function KindPicker({ kind, setKind }: { kind: Kind; setKind: (k: Kind) => void }) {
  return <SegmentedControl options={[{ value: "group", label: t("screens:squad.challengeNew.group") }, { value: "one-on-one", label: "1v1" }]} value={kind} onChange={setKind} />;
}

function GroupChallenge({ kind, setKind, groupId }: { kind: Kind; setKind: (k: Kind) => void; groupId: string | undefined }) {
  const toast = useToast();
  const groups = (useGroups().data ?? []).filter((g) => g.role !== "invited");
  const friends = (useSquadPeople().data ?? []).filter((p) => p.relation === "friend");
  const { start } = useChallengeActions();
  const [what, setWhat] = useState<ChallengeId>("hydration-5");
  const [who, setWho] = useState<Who | null>(groupId ? { groupId } : null);
  const picked = who && "friendIds" in who ? who.friendIds : [];
  const toggleFriend = (id: string) => {
    const next = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id];
    if (next.length > CHALLENGE_FRIENDS_MAX) return toast(t("errors:squad.challengeNew.upToFriendsInA", { CHALLENGE_FRIENDS_MAX }), "error");
    setWho(next.length ? { friendIds: next } : null);
  };
  const ready = who !== null && ("groupId" in who || who.friendIds.length > 0);
  const go = () => {
    if (!who) return;
    start.mutate({ challenge: what, to: who }, {
      onSuccess: (r) => {
        if (!r.ok) return toast(r.reason, "error");
        toast(t("screens:squad.challengeNew.challengeOnItRunsFor"));
        router.back();
      },
      onError: (e) => toast(memberMessage(e), "error"),
    });
  };
  return (
    <SheetScreen title={t("screens:squad.challengeNew.startAChallenge")} footer={<Button label={t("screens:squad.challengeNew.start")} disabled={!ready} loading={start.isPending} onPress={go} />}>
      <KindPicker kind={kind} setKind={setKind} />
      <ListGroup title={t("screens:squad.challengeNew.challenge")}>
        {availableChallenges(false).map((x) => <ListRow key={x.id} label={x.title} detail={x.how} selected={what === x.id} onPress={() => setWhat(x.id)} />)}
      </ListGroup>
      <Text variant="caption" tone="muted">{stepsChallengeLine(healthAppPhone())}</Text>
      {groups.length ? (
        <ListGroup title={t("screens:squad.challengeNew.withAGroup")}>
          {groups.map((g) => <ListRow key={g.id} label={g.name} detail={t("screens:squad.challengeNew.everyoneInItIsAsked")} selected={!!who && "groupId" in who && who.groupId === g.id} onPress={() => setWho({ groupId: g.id })} />)}
        </ListGroup>
      ) : null}
      {friends.length ? (
        <View style={{ gap: space.sm }}>
          <ListGroup title={t("screens:squad.challengeNew.orWithFriendsUpTo", { CHALLENGE_FRIENDS_MAX })}>
            {friends.map((p) => <ListRow key={p.id} label={p.firstName} {...(p.username ? { detail: `@${p.username}` } : {})} selected={picked.includes(p.id)} onPress={() => toggleFriend(p.id)} />)}
          </ListGroup>
        </View>
      ) : null}
      {!groups.length && !friends.length ? <Text tone="muted">{t("screens:squad.challengeNew.addAFriendOrJoin")}</Text> : null}
    </SheetScreen>
  );
}

/** One friend, one metric, 7 days from when they accept. Steps shows once this phone has a health app connected. */
function OneOnOne({ kind, setKind, friendId }: { kind: Kind; setKind: (k: Kind) => void; friendId: string | undefined }) {
  const toast = useToast();
  const friends = (useSquadPeople().data ?? []).filter((p) => p.relation === "friend");
  const health = useHealthConnected();
  const { start } = useOneOnOneActions();
  const playFairFirst = usePlayFairFirst();
  const [metric, setMetric] = useState<OneOnOneMetric>("cores");
  const [friend, setFriend] = useState<string | null>(friendId ?? null);
  const name = friends.find((p) => p.id === friend)?.firstName;
  const go = () => {
    if (!friend) return;
    playFairFirst("one-on-one", () => start.mutate({ friendId: friend, metric }, {
      onSuccess: (r) => {
        if (!r.ok) return toast(r.reason, "error");
        toast(t("screens:squad.challengeNew.sentHas48HoursTo", { value: name ?? t("screens:squad.challengeNew.sentHas48HoursToFallback") }));
        router.back();
      },
      onError: (e) => toast(memberMessage(e), "error"),
    }));
  };
  return (
    <SheetScreen title={t("screens:squad.challengeNew.startAChallenge")} footer={<Button label={name ? t("screens:squad.challengeNew.challenge2", { name }) : t("screens:squad.challengeNew.challenge")} disabled={!friend} loading={start.isPending} onPress={go} />}>
      <KindPicker kind={kind} setKind={setKind} />
      <ListGroup title={t("screens:squad.challengeNew.whatCounts")}>
        {oneOnOneMetricsFor(health).map((m) => <ListRow key={m.id} label={m.title} detail={m.needsHealth ? t("screens:squad.challengeNew.bothNeedAHealthApp", { how: m.how }) : m.how} selected={metric === m.id} onPress={() => setMetric(m.id)} />)}
      </ListGroup>
      <Text variant="caption" tone="muted">{t("screens:squad.challengeNew.n7DaysFromWhenThey", { finish: ONE_ON_ONE_XP.finish, win: ONE_ON_ONE_XP.win, ONE_ON_ONE_ACTIVE_MAX })}</Text>
      {friends.length ? (
        <ListGroup title={t("screens:squad.challengeNew.who")}>
          {friends.map((p) => <ListRow key={p.id} label={p.firstName} {...(p.username ? { detail: `@${p.username}` } : {})} selected={friend === p.id} onPress={() => setFriend(p.id)} />)}
        </ListGroup>
      ) : <Text tone="muted">{t("screens:squad.challengeNew.addAFriendFirst")}</Text>}
    </SheetScreen>
  );
}
