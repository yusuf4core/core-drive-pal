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
      toast(status === "accepted" ? `You and ${friend.firstName} are friends.` : "Request sent.");
      clearInvite();
    } catch (e) {
      toast(e instanceof Error ? e.message : "That didn’t work. Try again.", "error");
    }
  };

  return (
    <StepFrame
      progress={null}
      footer={
        <>
          {friend ? <Button label={`Add ${friend.firstName}`} loading={ask.isPending || update.isPending} onPress={() => void add()} /> : null}
          <LinkButton label={missing ? "Carry on" : "Not now"} onPress={clearInvite} />
        </>
      }
    >
      <View style={{ gap: 6 }}>
        <Title>{friend ? `Add ${friend.firstName} as a friend?` : missing ? "We couldn’t find that friend" : "Finding your friend"}</Title>
        <Sub>{missing ? "You can add friends any time in Squad." : "Train together, and see each other’s streak and weekly XP."}</Sub>
      </View>
      {friend ? (
        <View style={{ backgroundColor: c.surface, borderRadius: radius.card, padding: space.lg }}>
          <Person p={friend} />
        </View>
      ) : null}
      {friend ? <InfoNote plain>{on === false ? "This turns Squad on. " : ""}Friends see your first name, username, photo, streak, level, league and weekly XP. Nothing else.</InfoNote> : null}
      {found.isPending ? <Text tone="muted">One moment.</Text> : null}
    </StepFrame>
  );
}
