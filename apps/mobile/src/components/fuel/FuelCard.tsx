// The “coming soon” 4Core Fuel card at the foot of the Fuel tab, with the one-tap waitlist. Adults only while
// FEATURES.fuelBrandFrom16 is off; from 16, with the logo and the link to 4corefuel.com, once it is on.
// Every word and the age rule come from packages/core (fuel-waitlist.ts). No money is taken here.
import { fuelCardShown, fuelWaitlistErrorToast, FUEL_WAITLIST_TOASTS } from "@4core/core/fuel-waitlist";
import { ageOn } from "@4core/core/game-replay";
import type { ComponentRef, Ref } from "react";
import type { View } from "react-native";
import { FuelCardView } from "@/components/fuel/FuelCardView";
import { openFuelSite } from "@/components/fuel/open-fuel-site";
import { useFuelWaitlist } from "@/data/fuel-waitlist";
import { useProfile } from "@/data/queries";
import { useAuth } from "@/lib/auth";
import { FEATURES } from "@/lib/features";
import { haptic } from "@/lib/haptics";
import { useToast } from "@/ui";

export function FuelCard({ buttonRef }: { buttonRef?: Ref<ComponentRef<typeof View>> } = {}) {
  const toast = useToast();
  const email = useAuth().session?.user.email ?? "";
  const profile = useProfile();
  const dob = profile.data?.date_of_birth;
  const brand = FEATURES.fuelBrandFrom16;
  const shown = dob ? fuelCardShown(ageOn(dob, Date.now()), brand) : false;
  const waitlist = useFuelWaitlist(shown);
  if (!shown || !waitlist.loaded) return null;
  const joined = waitlist.joinedAt !== null;
  const press = () => {
    (joined ? waitlist.leave : waitlist.join).mutate(undefined, {
      onSuccess: () => {
        haptic.success();
        toast(joined ? FUEL_WAITLIST_TOASTS.left : FUEL_WAITLIST_TOASTS.joined);
      },
      // A refusal by the database's rule (a 16 or 17 year old before the waitlist migration is live) gets its own line,
      // not the connection one (fuelWaitlistErrorToast in core). The card stays as it was.
      onError: (error) => toast(fuelWaitlistErrorToast(error).message, "error"),
    });
  };
  return (
    <FuelCardView
      joined={joined}
      email={email}
      busy={waitlist.join.isPending || waitlist.leave.isPending}
      onPress={press}
      buttonRef={buttonRef}
      brand={brand}
      onOpenSite={() => void openFuelSite(toast)}
    />
  );
}
