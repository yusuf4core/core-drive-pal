// The “coming soon” 4Core Fuel card at the foot of the Fuel tab, with the one-tap waitlist. Adults only.
// Every word and the age rule come from packages/core (fuel-waitlist.ts). No money is taken here.
import { fuelCardCopy, fuelCardShown, FUEL_WAITLIST_TOASTS } from "@4core/core/fuel-waitlist";
import { ageOn } from "@4core/core/game-replay";
import type { ComponentRef, Ref } from "react";
import { View } from "react-native";
import { FourMark } from "@/components/FourMark";
import { useFuelWaitlist } from "@/data/fuel-waitlist";
import { useProfile } from "@/data/queries";
import { useAuth } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { Button, Card, space, Text, useColours, useToast } from "@/ui";

export function FuelCard({ buttonRef }: { buttonRef?: Ref<ComponentRef<typeof View>> } = {}) {
  const toast = useToast();
  const email = useAuth().session?.user.email ?? "";
  const profile = useProfile();
  const dob = profile.data?.date_of_birth;
  const shown = dob ? fuelCardShown(ageOn(dob, Date.now())) : false;
  const waitlist = useFuelWaitlist(shown);
  if (!shown || !waitlist.loaded) return null;
  const joined = waitlist.joinedAt !== null;
  const press = () => {
    (joined ? waitlist.leave : waitlist.join).mutate(undefined, {
      onSuccess: () => {
        haptic.success();
        toast(joined ? FUEL_WAITLIST_TOASTS.left : FUEL_WAITLIST_TOASTS.joined);
      },
      onError: () => toast(FUEL_WAITLIST_TOASTS.failed, "error"),
    });
  };
  return <FuelCardView joined={joined} email={email} busy={waitlist.join.isPending || waitlist.leave.isPending} onPress={press} buttonRef={buttonRef} />;
}

/** The card itself. Also drawn by the development preview (fourcore://dev/fuel-card), which makes no calls. */
export function FuelCardView({ joined, email, busy = false, onPress, buttonRef }: { joined: boolean; email: string; busy?: boolean; onPress: () => void; buttonRef?: Ref<ComponentRef<typeof View>> }) {
  const c = useColours();
  const copy = fuelCardCopy({ joined, email });
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.surface2, alignItems: "center", justifyContent: "center" }}>
          <FourMark size={24} color={c.text} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="label" tone="accent">{copy.eyebrow}</Text>
          <Text variant="heading">{copy.title}</Text>
        </View>
      </View>
      <Text>{copy.body}</Text>
      <Text variant="bodyStrong">{copy.status}</Text>
      <Text variant="caption" tone="muted">{copy.note}</Text>
      {/* Measured by Fuel (buttonRef), so a water message keeps clear of the button. */}
      <View ref={buttonRef}><Button label={copy.button} variant={joined ? "secondary" : "primary"} onPress={onPress} loading={busy} /></View>
    </Card>
  );
}
