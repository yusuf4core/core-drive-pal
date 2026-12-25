// Training together: start a session (QR code and 6-character code for friends to join), or the session the member is
// in: who is there, invite friends, start your own activity, leave or end it. Rules are packages/core/src/together.ts.
import { t } from "@/lib/i18n";
import { nextUpSession } from "@4core/core/next-up";
import { TOGETHER_MAX, TOGETHER_MIN_MINUTES, togetherActivity, TOGETHER_XP } from "@4core/core/together";
import { EMPTY_DAY, FREE_PROGRAMME } from "@4core/core/workout-templates";
import { router, useLocalSearchParams } from "expo-router";
import { QrCode as QrIcon, UserPlus } from "lucide-react-native";
import { useState } from "react";
import { Alert, View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { Avatar } from "@/components/squad/Avatar";
import { ActivityPicker, TogetherCode } from "@/components/together/Pieces";
import { useBeginWorkout } from "@/components/train/useBeginWorkout";
import { useActivePlan, useWeekWorkouts } from "@/data/queries";
import { useMyTogether, useTogetherActions, useTogetherMembers } from "@/data/together";
import { useWeekSetting } from "@/lib/prefs";
import { Button, Card, ListGroup, ListRow, space, Text, useToast } from "@/ui";

export default function Together() {
  const mine = useMyTogether();
  if (mine.isPending) return <SheetScreen title={t("screens:together.index.trainTogether")}><View /></SheetScreen>;
  return mine.current ? <Session id={mine.current.id} code={mine.current.code} /> : <Start />;
}

/** Pick your activity, then start. Strength can share your planned workout and a rest timer. */
function Start() {
  const toast = useToast();
  // Opened from a friend's card: they are invited once the session starts.
  // Or from a push for a session that has since ended (lib/push.ts): a short note says so.
  const { invite: friendId, ended } = useLocalSearchParams<{ invite?: string; ended?: string }>();
  const { start, invite } = useTogetherActions();
  const { invites } = useMyTogether();
  const plan = useActivePlan();
  const week = useWeekWorkouts();
  const weekSetting = useWeekSetting();
  const programme = plan.data?.programme ?? null;
  const next = programme ? nextUpSession(programme, week.data ?? [], new Date(), plan.data?.plan.created_at, weekSetting) : null;
  const [activity, setActivity] = useState("strength");
  const [follow, setFollow] = useState(false);
  const [rest, setRest] = useState(true);
  const strength = activity === "strength";
  const go = () =>
    start.mutate({ activity, sharedRest: strength && rest, follow: strength && follow && next ? next.day : null }, {
      onSuccess: (r) => {
        if (!r.ok) return toast(r.reason, "error");
        if (friendId) invite.mutate({ sessionId: r.id, friendId }, { onSuccess: (x) => toast(x.ok ? t("screens:together.index.inviteSent") : x.reason, x.ok ? undefined : "error") });
      },
      onError: () => toast(t("errors:together.index.couldnTStartCheckYour"), "error"),
    });
  return (
    <SheetScreen title={t("screens:together.index.trainTogether")} subtitle={t("screens:together.index.upToFriendsEachOf", { TOGETHER_MAX })}
      footer={<Button label={t("screens:together.index.startSession")} onPress={go} loading={start.isPending} />}>
      {ended === "1" ? (
        <Card>
          <Text variant="bodyStrong">{t("notifications:sessionEnded")}</Text>
        </Card>
      ) : null}
      {invites.map((i) => (
        <Card key={i.id} style={{ gap: space.sm }}>
          <Text variant="bodyStrong">{t("screens:together.index.askedYouToTrainTogether", { hostName: i.hostName })}</Text>
          <Button label={t("screens:together.index.join")} onPress={() => router.push({ pathname: "/together/join", params: { code: i.code } })} />
        </Card>
      ))}
      <Button label={t("screens:together.index.joinWithACode")} variant="secondary" icon={<QrIcon size={18} />} onPress={() => router.push("/together/join")} />
      <ActivityPicker value={activity} onChange={setActivity} />
      {strength ? (
        <ListGroup title={t("screens:together.index.options")}>
          <ListRow label={t("screens:together.index.followMyWorkout")} detail={next ? t("screens:together.index.everyoneGetsWithTheirOwn", { title: next.day.title }) : t("screens:together.index.friendsGetTheSameExercises")} toggle={{ value: follow && next !== null, onChange: setFollow }} />
          <ListRow label={t("screens:together.index.sharedRestTimer")} detail={t("screens:together.index.oneRestTimerForEveryone")} toggle={{ value: rest, onChange: setRest }} />
        </ListGroup>
      ) : null}
      <Text variant="caption" tone="muted">{t("screens:together.index.finishMinutesOrMoreAnd", { TOGETHER_MIN_MINUTES, TOGETHER_XP })}</Text>
    </SheetScreen>
  );
}

/** The open session: the code to join, who is in, and your own activity. */
function Session({ id, code }: { id: string; code: string }) {
  const toast = useToast();
  const members = useTogetherMembers(id).data ?? [];
  const me = members.find((m) => m.me);
  const { leave } = useTogetherActions();
  const begin = useBeginWorkout();
  const mine = useMyTogether().current;
  const programme = useActivePlan().data?.programme ?? null;
  const act = togetherActivity(me?.activity ?? "strength");
  const startMine = () => {
    if (!act) return;
    if (act.track === "sets") {
      // The host's own plan day counts for their plan; friends following it log it as a free workout.
      const ownDay = mine?.follow && programme?.days.some((d) => d.id === mine.follow!.id) ? programme.id : FREE_PROGRAMME;
      begin(mine?.follow ?? EMPTY_DAY, ownDay);
    }
    else if (act.track === "gps") router.push({ pathname: "/run", params: { kind: act.gps } });
    else router.push("/together/indoor");
  };
  const end = () =>
    Alert.alert(me?.host ? t("screens:together.index.endTheSession") : t("screens:together.index.leaveTheSession"), me?.host ? t("screens:together.index.itEndsForEveryoneWorkouts") : t("screens:together.index.yourWorkoutIsKept"), [
      { text: t("screens:together.index.cancel"), style: "cancel" },
      { text: me?.host ? t("screens:together.index.end") : t("screens:together.index.leave"), style: "destructive", onPress: () => leave.mutate({ sessionId: id, endForAll: me?.host ?? false }, { onSuccess: () => router.back(), onError: () => toast(t("errors:together.index.couldnTDoThatTry"), "error") }) },
    ], { cancelable: true });
  return (
    <SheetScreen title={t("screens:together.index.trainTogether")} footer={<Button label={act?.track === "sets" ? t("screens:together.index.startMyWorkout") : t("screens:together.index.startMy", { value: act?.label.toLowerCase() ?? t("screens:together.index.startMyFallback") })} onPress={startMine} />}>
      <TogetherCode code={code} />
      <Button label={t("screens:together.index.inviteFriends")} variant="secondary" icon={<UserPlus size={18} />} onPress={() => router.push({ pathname: "/together/invite", params: { id } })} />
      <ListGroup title={t("screens:together.index.inThisSessionOf", { length: members.filter((m) => !m.left).length, TOGETHER_MAX })}>
        {members.map((m) => (
          <ListRow key={m.userId} label={m.me ? t("screens:together.index.you") : m.firstName} detail={`${togetherActivity(m.activity)?.label ?? ""}${m.host ? " · Started it" : ""}${m.left ? " · Left" : ""}`}
            icon={<Avatar name={m.firstName} path={m.avatarPath} size={32} />}
            {...(m.me ? { value: m.workoutId ? t("screens:together.index.added") : t("screens:together.index.addFromWatchOrApp"), onPress: () => router.push("/together/import"), accessibilityHint: t("screens:together.index.addsAWorkoutFromA") } : {})} />
        ))}
      </ListGroup>
      <Button label={t("screens:together.index.seeTheSummary")} variant="secondary" onPress={() => router.push({ pathname: "/together/summary", params: { id } })} />
      <Button label={me?.host ? t("screens:together.index.endSession") : t("screens:together.index.leaveSession")} variant="ghost" onPress={end} />
    </SheetScreen>
  );
}
