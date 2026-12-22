import { t as tx } from "@/lib/i18n";
import { memberMessage, type Member } from "@4core/api";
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

  if (on === false) return <SheetScreen title={tx("screens:squad.add.addFriends")}><SquadOff /></SheetScreen>;
  return (
    <SheetScreen title={tx("screens:squad.add.addFriends")}>
      <TextField label={tx("screens:squad.add.usernameOrFriendCode")} value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} autoComplete="off" returnKeyType="search" placeholder={tx("screens:squad.add.search")} />
      {ready && found.isError ? <Text tone="muted">{tx("screens:squad.add.couldNotSearchCheckYour")}</Text> : null}
      {ready && found.data?.length === 0 ? <Text tone="muted">{tx("screens:squad.add.noOneFoundCheckThe")}</Text> : null}
      {ready ? found.data?.map((m) => <Found key={m.id} m={m} />) : null}
      {code ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>{tx("screens:squad.add.yourFriendCode")}</SectionLabel>
          <Card style={{ backgroundColor: c.surface2 }}>
            <Text variant="title" align="center" selectable accessibilityLabel={tx("screens:squad.add.yourFriendCode2", { split: code.split("").join(" ") })}>{formatFriendCode(code)}</Text>
            <Button label={tx("screens:squad.add.sendAnInvite")} icon={<Share2 size={18} color={c.onAccent} />} onPress={() => void Share.share({ message: inviteMessage(code) }).catch(() => undefined)} />
          </Card>
          <Text variant="caption" tone="muted">{tx("screens:squad.add.friendsSeeYourFirstName")}</Text>
        </View>
      ) : null}
    </SheetScreen>
  );
}

function Found({ m }: { m: Member }) {
  const c = useColours();
  const toast = useToast();
  const { ask, accept } = useFriendActions();
  const failed = (e: Error) => toast(memberMessage(e), "error");
  return (
    <Card style={{ padding: space.lg, backgroundColor: c.surface2 }}>
      <Person p={m} />
      {m.relation === "none" ? <Button label={tx("screens:squad.add.addFriend")} loading={ask.isPending} onPress={() => ask.mutate(m.id, { onSuccess: (s) => toast(s === "accepted" ? tx("screens:squad.add.youAndAreFriends", { firstName: m.firstName }) : tx("screens:squad.add.requestSent")), onError: failed })} /> : null}
      {m.relation === "incoming" ? <Button label={tx("screens:squad.add.acceptRequest")} loading={accept.isPending} onPress={() => accept.mutate(m.id, { onSuccess: () => toast(tx("screens:squad.add.youAndAreFriends", { firstName: m.firstName })), onError: failed })} /> : null}
      {m.relation === "outgoing" ? <Text tone="muted">{tx("screens:squad.add.requestSent2")}</Text> : null}
      {m.relation === "friend" ? <Button label={tx("screens:squad.add.viewFriend")} onPress={() => router.push({ pathname: "/squad/member/[id]", params: { id: m.id } })} /> : null}
      {m.relation === "self" ? <Text tone="muted">{tx("screens:squad.add.thatSYou")}</Text> : null}
    </Card>
  );
}
