import { groupSize, parseGroupCode } from "@4core/core/groups";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { GroupDot } from "@/components/squad/GroupsTab";
import { useGroupActions, useGroupByCode } from "@/data/groups";
import { usePlayFairFirst } from "@/data/play-fair";
import { Button, Card, EmptyState, space, Text, TextField, useToast } from "@/ui";

/** Join a group with its code or link. A link opens here with the code filled in. */
export default function JoinGroup() {
  const toast = useToast();
  const params = useLocalSearchParams<{ code?: string }>();
  const [typed, setTyped] = useState(params.code ?? "");
  const code = parseGroupCode(typed);
  const preview = useGroupByCode(code);
  const { joinByCode } = useGroupActions();
  const playFairFirst = usePlayFairFirst();
  const g = preview.data;
  const join = () => {
    if (!code) return;
    playFairFirst("squad", () => joinByCode.mutate(code, {
      onSuccess: (r) => {
        if (!r.ok) return toast(r.reason, "error");
        router.back();
        toast(`You’re in ${g?.name ?? "the group"}.`);
        setTimeout(() => router.push({ pathname: "/squad/group/[id]", params: { id: r.id } }), 350);
      },
      onError: (e) => toast(e.message, "error"),
    }));
  };
  return (
    <SheetScreen title="Join a group" footer={g && !g.isMember ? <Button label={`Join ${g.name}`} loading={joinByCode.isPending} onPress={join} /> : undefined}>
      <TextField label="Invite code or link" value={typed} onChangeText={setTyped} autoCapitalize="characters" autoCorrect={false} placeholder="ABCD2345" autoFocus={!params.code} />
      {g ? (
        <Card style={{ padding: space.lg, gap: space.md }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
            <GroupDot colour={g.colour} name={g.name} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text variant="bodyStrong">{g.name}</Text>
              <Text variant="caption" tone="muted">{groupSize(g.members)}</Text>
            </View>
          </View>
          {g.description ? <Text tone="muted">{g.description}</Text> : null}
          {g.isMember ? <Button label="Open group" variant="secondary" onPress={() => { router.back(); router.push({ pathname: "/squad/group/[id]", params: { id: g.id } }); }} /> : null}
        </Card>
      ) : code && preview.isSuccess ? (
        <EmptyState title="No group with that code" body="Check the code with whoever sent it." />
      ) : (
        <Text tone="muted">Ask someone in the group for its code or link.</Text>
      )}
    </SheetScreen>
  );
}
