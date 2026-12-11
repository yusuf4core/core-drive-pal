import type { Member } from "@4core/api";
import { formatFriendCode, inviteMessage, parseFriendCode, SEARCH_MIN, searchTerm } from "@4core/core/squad";
import { router, useLocalSearchParams } from "expo-router";
import { Share2 } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Share, View } from "react-native";
import { SectionLabel, SheetScreen } from "@/components/fuel/SheetScreen";
import { Person } from "@/components/squad/FriendsTab";
import { SquadOff } from "@/components/squad/SquadOff";
import { useProfile } from "@/data/queries";
import { useFindMembers, useFriendActions, useSquadOn } from "@/data/squad";
import { Button, Card, space, Text, TextField, useColours, useToast } from "@/ui";

/** Add a friend by username or friend code, or send your own. */
export default function AddFriends() {
  const c = useColours();
  const params = useLocalSearchParams<{ code?: string }>();
  const on = useSquadOn();
  const [text, setText] = useState(params.code ?? "");
  const [asked, setAsked] = useState(text);
  const profile = useProfile().data;
  // Waits for a pause in the typing.
  useEffect(() => {
    const t = setTimeout(() => setAsked(text), 300);
    return () => clearTimeout(t);
  }, [text]);
  const found = useFindMembers(asked);
  const ready = parseFriendCode(asked) !== null || searchTerm(asked).length >= SEARCH_MIN;
  const code = profile?.friend_code;

  if (on === false) return <SheetScreen title="Add friends"><SquadOff /></SheetScreen>;
  return (
    <SheetScreen title="Add friends">
      <TextField label="Username or friend code" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} autoComplete="off" returnKeyType="search" placeholder="Search" />
      {ready && found.isError ? <Text tone="muted">Could not search. Check your connection.</Text> : null}
      {ready && found.data?.length === 0 ? <Text tone="muted">No one found. Check the spelling.</Text> : null}
      {ready ? found.data?.map((m) => <Found key={m.id} m={m} />) : null}
      {code ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>Your friend code</SectionLabel>
          <Card style={{ backgroundColor: c.surface2 }}>
            <Text variant="title" align="center" selectable accessibilityLabel={`Your friend code: ${code.split("").join(" ")}`}>{formatFriendCode(code)}</Text>
            <Button label="Send an invite" icon={<Share2 size={18} color={c.onAccent} />} onPress={() => void Share.share({ message: inviteMessage(code) }).catch(() => undefined)} />
          </Card>
          <Text variant="caption" tone="muted">Friends see your first name, username, photo, streak, level, league and weekly XP, and any workouts you post.</Text>
        </View>
      ) : null}
    </SheetScreen>
  );
}

function Found({ m }: { m: Member }) {
  const c = useColours();
  const toast = useToast();
  const { ask, accept } = useFriendActions();
  const failed = (e: Error) => toast(e.message, "error");
  return (
    <Card style={{ padding: space.lg, backgroundColor: c.surface2 }}>
      <Person p={m} />
      {m.relation === "none" ? <Button label="Add friend" loading={ask.isPending} onPress={() => ask.mutate(m.id, { onSuccess: (s) => toast(s === "accepted" ? `You and ${m.firstName} are friends.` : "Request sent."), onError: failed })} /> : null}
      {m.relation === "incoming" ? <Button label="Accept request" loading={accept.isPending} onPress={() => accept.mutate(m.id, { onSuccess: () => toast(`You and ${m.firstName} are friends.`), onError: failed })} /> : null}
      {m.relation === "outgoing" ? <Text tone="muted">Request sent</Text> : null}
      {m.relation === "friend" ? <Button label="View friend" onPress={() => router.push({ pathname: "/squad/member/[id]", params: { id: m.id } })} /> : null}
      {m.relation === "self" ? <Text tone="muted">That’s you.</Text> : null}
    </Card>
  );
}
