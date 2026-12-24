import { t } from "@/lib/i18n";
import { memberMessage } from "@4core/api";
import { parseFriendCode } from "@4core/core/squad";
import { View } from "react-native";
import { InfoNote, LinkButton, StepFrame, Sub, Title } from "@/components/onboarding/parts";
import { Person } from "@/components/squad/FriendsTab";
import { useFindMembers, useFriendActions, useSquadOn } from "@/data/squad";
import { useUpdateSettings } from "@/data/progress";
import { useOnboarding } from "@/lib/onboarding";
import { Button, radius, space, Text, useColours, useToast } from "@/ui";

/** After the username, a member who arrived from a friend's invite is offered that friend. */
export default function JoinScreen() {
  const c = useColours();
  const toast = useToast();
  const { pendingInvite, clearInvite } = useOnboarding();
  const code = parseFriendCode(pendingInvite ?? "");
  const found = useFindMembers(code ?? "");
  const on = useSquadOn();
  const update = useUpdateSettings();
  const { ask } = useFriendActions();
  if (!code) return null;
  const friend = found.data?.[0];
  const missing = found.isError || (found.isSuccess && !friend);

  const add = async () => {
    if (!friend) return;
    try {
      // A member who starts with Squad off is turning it on by choosing to add a friend, as the note says.
      if (on === false) await update.mutateAsync({ squad_on: true });
      const status = await ask.mutateAsync(friend.id);
      toast(status === "accepted" ? t("screens:onboarding.join.youAndAreFriends", { firstName: friend.firstName }) : t("screens:onboarding.join.requestSent"));
      clearInvite();
    } catch (e) {
      toast(memberMessage(e, t("errors:onboarding.join.thatDidnTWorkTry")), "error");
    }
  };

  return (
    <StepFrame
      progress={null}
      footer={
        <>
          {friend ? <Button label={t("screens:onboarding.join.add", { firstName: friend.firstName })} loading={ask.isPending || update.isPending} onPress={() => void add()} /> : null}
          <LinkButton label={missing ? t("screens:onboarding.join.carryOn") : t("screens:onboarding.join.notNow")} onPress={clearInvite} />
        </>
      }
    >
      <View style={{ gap: 6 }}>
        <Title>{friend ? t("screens:onboarding.join.addAsAFriend", { firstName: friend.firstName }) : missing ? t("screens:onboarding.join.weCouldnTFindThat") : t("screens:onboarding.join.findingYourFriend")}</Title>
        <Sub>{missing ? t("screens:onboarding.join.youCanAddFriendsAny") : t("screens:onboarding.join.trainTogetherAndSeeEach")}</Sub>
      </View>
      {friend ? (
        <View style={{ backgroundColor: c.surface, borderRadius: radius.card, padding: space.lg }}>
          <Person p={friend} />
        </View>
      ) : null}
      {friend ? <InfoNote plain>{on === false ? t("screens:onboarding.join.thisTurnsSquadOn") : ""}{t("screens:onboarding.join.friendsSeeYourFirstName")}</InfoNote> : null}
      {found.isPending ? <Text tone="muted">{t("screens:onboarding.join.oneMoment")}</Text> : null}
    </StepFrame>
  );
}
