import { t } from "@/lib/i18n";
import { memberMessage } from "@4core/api";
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
        toast(t("screens:squad.groupJoin.youReIn", { value: g?.name ?? t("screens:squad.groupJoin.youReInFallback") }));
        setTimeout(() => router.push({ pathname: "/squad/group/[id]", params: { id: r.id } }), 350);
      },
      onError: (e) => toast(memberMessage(e), "error"),
    }));
  };
  return (
    <SheetScreen title={t("screens:squad.groupJoin.joinAGroup")} footer={g && !g.isMember ? <Button label={t("screens:squad.groupJoin.join", { name: g.name })} loading={joinByCode.isPending} onPress={join} /> : undefined}>
      <TextField label={t("screens:squad.groupJoin.inviteCodeOrLink")} value={typed} onChangeText={setTyped} autoCapitalize="characters" autoCorrect={false} placeholder="ABCD2345" autoFocus={!params.code} />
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
          {g.isMember ? <Button label={t("screens:squad.groupJoin.openGroup")} variant="secondary" onPress={() => { router.back(); router.push({ pathname: "/squad/group/[id]", params: { id: g.id } }); }} /> : null}
        </Card>
      ) : code && preview.isSuccess ? (
        <EmptyState title={t("screens:squad.groupJoin.noGroupWithThatCode")} body={t("screens:squad.groupJoin.checkTheCodeWithWhoever")} />
      ) : (
        <Text tone="muted">{t("screens:squad.groupJoin.askSomeoneInTheGroup")}</Text>
      )}
    </SheetScreen>
  );
}
