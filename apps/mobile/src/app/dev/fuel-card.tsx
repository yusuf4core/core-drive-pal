// Development only: the 4Core Fuel card in both states, to check light, dark and the largest text size before the
// waitlist table is live. Open fourcore://dev/fuel-card in a development build. The buttons and the link do nothing.
// The card as it looks with FEATURES.fuelBrandFrom16 on (the logo and the link), without turning the flag on:
// fourcore://dev/fuel-card?brand=1. Without it, the card follows the flag as it is.
import { Redirect, useLocalSearchParams } from "expo-router";
import { FuelCardView } from "@/components/fuel/FuelCardView";
import { FEATURES } from "@/lib/features";
import { Screen } from "@/ui";

export default function FuelCardPreview() {
  const params = useLocalSearchParams<{ brand?: string }>();
  // A made-up address: a preview never reads the signed-in account.
  const email = "sam@example.com";
  const brand = params.brand === undefined ? FEATURES.fuelBrandFrom16 : params.brand === "1";
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <Screen>
      <FuelCardView joined={false} email={email} onPress={() => undefined} brand={brand} onOpenSite={() => undefined} />
      <FuelCardView joined email={email} onPress={() => undefined} brand={brand} onOpenSite={() => undefined} />
    </Screen>
  );
}
