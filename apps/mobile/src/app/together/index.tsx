// Training together: start a session (QR code and 6-character code for friends to join), or the session the member is
// in: who is there, invite friends, start your own activity, leave or end it. Rules are packages/core/src/together.ts.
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
  if (mine.isPending) return <SheetScreen title="Train together"><View /></SheetScreen>;
  return mine.current ? <Session id={mine.current.id} code={mine.current.code} /> : <Start />;
}

/** Pick your activity, then start. Strength can share your planned workout and a rest timer. */
function Start() {
  const toast = useToast();
  // Opened from a friend's card: they are invited once the session starts.
  const { invite: friendId } = useLocalSearchParams<{ invite?: string }>();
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
        if (friendId) invite.mutate({ sessionId: r.id, friendId }, { onSuccess: (x) => toast(x.ok ? "Invite sent." : x.reason, x.ok ? undefined : "error") });
      },
      onError: () => toast("Couldn’t start. Check your connection.", "error"),
    });
  return (
    <SheetScreen title="Train together" subtitle={`Up to ${TOGETHER_MAX} friends. Each of you logs on your own phone.`}
      footer={<Button label="Start session" onPress={go} loading={start.isPending} />}>
      {invites.map((i) => (
        <Card key={i.id} style={{ gap: space.sm }}>
          <Text variant="bodyStrong">{i.hostName} asked you to train together</Text>
          <Button label="Join" onPress={() => router.push({ pathname: "/together/join", params: { code: i.code } })} />
        </Card>
      ))}
      <Button label="Join with a code" variant="secondary" icon={<QrIcon size={18} />} onPress={() => router.push("/together/join")} />
      <ActivityPicker value={activity} onChange={setActivity} />
      {strength ? (
        <ListGroup title="Options">
          <ListRow label="Follow my workout" detail={next ? `Everyone gets ${next.day.title}, with their own weights and reps` : "Friends get the same exercises as you"} toggle={{ value: follow && next !== null, onChange: setFollow }} />
          <ListRow label="Shared rest timer" detail="One rest timer for everyone" toggle={{ value: rest, onChange: setRest }} />
        </ListGroup>
      ) : null}
      <Text variant="caption" tone="muted">Finish {TOGETHER_MIN_MINUTES} minutes or more and you each get {TOGETHER_XP} XP, once a day. Joining by code or QR is how 4Core knows you trained together. Location isn’t used for this.</Text>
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
    Alert.alert(me?.host ? "End the session?" : "Leave the session?", me?.host ? "It ends for everyone. Workouts already logged are kept." : "Your workout is kept.", [
      { text: "Cancel", style: "cancel" },
      { text: me?.host ? "End" : "Leave", style: "destructive", onPress: () => leave.mutate({ sessionId: id, endForAll: me?.host ?? false }, { onSuccess: () => router.back(), onError: () => toast("Couldn’t do that. Try again.", "error") }) },
    ]);
  return (
    <SheetScreen title="Train together" footer={<Button label={act?.track === "sets" ? "Start my workout" : `Start my ${act?.label.toLowerCase() ?? "session"}`} onPress={startMine} />}>
      <TogetherCode code={code} />
      <Button label="Invite friends" variant="secondary" icon={<UserPlus size={18} />} onPress={() => router.push({ pathname: "/together/invite", params: { id } })} />
      <ListGroup title={`In this session · ${members.filter((m) => !m.left).length} of ${TOGETHER_MAX}`}>
        {members.map((m) => (
          <ListRow key={m.userId} label={m.me ? "You" : m.firstName} detail={`${togetherActivity(m.activity)?.label ?? ""}${m.host ? " · Started it" : ""}${m.left ? " · Left" : ""}`}
            icon={<Avatar name={m.firstName} path={m.avatarPath} size={32} />}
            {...(m.me ? { value: m.workoutId ? "Added" : "Add from watch or app", onPress: () => router.push("/together/import"), accessibilityHint: "Adds a workout from a connected watch or app" } : {})} />
        ))}
      </ListGroup>
      <Button label="See the summary" variant="secondary" onPress={() => router.push({ pathname: "/together/summary", params: { id } })} />
      <Button label={me?.host ? "End session" : "Leave session"} variant="ghost" onPress={end} />
    </SheetScreen>
  );
}
