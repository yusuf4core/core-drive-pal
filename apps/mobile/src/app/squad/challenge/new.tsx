import { availableChallenges, CHALLENGE_FRIENDS_MAX, type ChallengeId } from "@4core/core/challenges";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { useChallengeActions } from "@/data/challenges";
import { useGroups } from "@/data/groups";
import { useSquadPeople } from "@/data/squad";
import { Button, ListGroup, ListRow, space, Text, useToast } from "@/ui";

type Who = { groupId: string } | { friendIds: string[] };

/** Start a week-long challenge, for a group or for up to 5 friends. */
export default function NewChallenge() {
  const toast = useToast();
  const params = useLocalSearchParams<{ groupId?: string }>();
  const groups = (useGroups().data ?? []).filter((g) => g.role !== "invited");
  const friends = (useSquadPeople().data ?? []).filter((p) => p.relation === "friend");
  const { start } = useChallengeActions();
  const [what, setWhat] = useState<ChallengeId>("hydration-5");
  const [who, setWho] = useState<Who | null>(params.groupId ? { groupId: params.groupId } : null);
  const picked = who && "friendIds" in who ? who.friendIds : [];
  const toggleFriend = (id: string) => {
    const next = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id];
    if (next.length > CHALLENGE_FRIENDS_MAX) return toast(`Up to ${CHALLENGE_FRIENDS_MAX} friends in a challenge.`, "error");
    setWho(next.length ? { friendIds: next } : null);
  };
  const ready = who !== null && ("groupId" in who || who.friendIds.length > 0);
  const go = () => {
    if (!who) return;
    start.mutate({ challenge: what, to: who }, {
      onSuccess: (r) => {
        if (!r.ok) return toast(r.reason, "error");
        toast("Challenge on. It runs for 7 days from today.");
        router.back();
      },
      onError: (e) => toast(e.message, "error"),
    });
  };
  return (
    <SheetScreen title="Start a challenge" footer={<Button label="Start" disabled={!ready} loading={start.isPending} onPress={go} />}>
      <ListGroup title="Challenge">
        {availableChallenges(false).map((x) => <ListRow key={x.id} label={x.title} detail={x.how} selected={what === x.id} onPress={() => setWhat(x.id)} />)}
      </ListGroup>
      <Text variant="caption" tone="muted">10,000 steps a day comes with Google Health and Health Connect. Finish a challenge for 20 XP. It doesn’t count towards leagues.</Text>
      {groups.length ? (
        <ListGroup title="With a group">
          {groups.map((g) => <ListRow key={g.id} label={g.name} detail="Everyone in it is asked" selected={!!who && "groupId" in who && who.groupId === g.id} onPress={() => setWho({ groupId: g.id })} />)}
        </ListGroup>
      ) : null}
      {friends.length ? (
        <View style={{ gap: space.sm }}>
          <ListGroup title={`Or with friends, up to ${CHALLENGE_FRIENDS_MAX}`}>
            {friends.map((p) => <ListRow key={p.id} label={p.firstName} {...(p.username ? { detail: `@${p.username}` } : {})} selected={picked.includes(p.id)} onPress={() => toggleFriend(p.id)} />)}
          </ListGroup>
        </View>
      ) : null}
      {!groups.length && !friends.length ? <Text tone="muted">Add a friend or join a group first.</Text> : null}
    </SheetScreen>
  );
}
