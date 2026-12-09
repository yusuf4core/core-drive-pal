import { inviteByCode } from "@4core/core/onboarding";
import { View } from "react-native";
import { LinkButton, StepFrame, Sub, Title, InfoNote } from "@/components/onboarding/parts";
import { StreakBadge } from "@/components/StreakBadge";
import { useOnboarding } from "@/lib/onboarding";
import { Button, radius, space, Text, useColours, useToast } from "@/ui";

const GROUP_LIMIT = 20;

/** After the username, a member who arrived from an invite is offered the group, as the web InvitePostSignupStep. */
export default function JoinScreen() {
  const c = useColours();
  const toast = useToast();
  const { pendingInvite, clearInvite } = useOnboarding();
  const invite = inviteByCode(pendingInvite);
  if (!invite) return null;
  const count = invite.memberCount ?? invite.members.length;
  const full = count >= GROUP_LIMIT;

  return (
    <StepFrame
      progress={null}
      footer={
        <>
          {full ? <Text align="center">This group is full</Text> : null}
          <Button
            label="Accept invite"
            disabled={full}
            onPress={() => {
              // Groups are not on the back end yet, so joining waits for Squad.
              toast("Groups open with Squad. We will ask again then.");
              clearInvite();
            }}
          />
          <LinkButton label="Decline" onPress={clearInvite} />
        </>
      }
    >
      <View style={{ gap: 6 }}>
        <Title>Join {invite.inviterName}’s group?</Title>
        <Sub>Train together, see each other’s streaks and take on weekly challenges.</Sub>
      </View>
      <View style={{ backgroundColor: c.surface, borderRadius: radius.card, padding: space.lg, gap: 10 }}>
        <Text variant="subheading">{invite.squadName}</Text>
        <Text variant="caption" tone="muted">{count} of {GROUP_LIMIT}</Text>
        {invite.members.map((m) => (
          <View key={m.id} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, paddingVertical: 4 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 }}>
              <View style={{ width: 34, height: 34, borderRadius: radius.pill, backgroundColor: c.surface2, alignItems: "center", justifyContent: "center" }}>
                <Text variant="label" maxFontSizeMultiplier={1.2}>{m.initials}</Text>
              </View>
              <Text variant="bodyStrong">{m.name}</Text>
            </View>
            <StreakBadge days={m.streak} />
          </View>
        ))}
      </View>
      <InfoNote plain>Group members see your first name, streak and XP. Nothing else.</InfoNote>
    </StepFrame>
  );
}
