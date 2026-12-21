// Development only: the 4Core Fuel card in both states, to check light, dark and the largest text size before the
// waitlist table is live. Open fourcore://dev/fuel-card in a development build. The buttons save nothing.
import { Redirect } from "expo-router";
import { FuelCardView } from "@/components/fuel/FuelCard";
import { useAuth } from "@/lib/auth";
import { Screen } from "@/ui";

export default function FuelCardPreview() {
  const email = useAuth().session?.user.email ?? "sam@example.com";
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <Screen>
      <FuelCardView joined={false} email={email} onPress={() => undefined} />
      <FuelCardView joined email={email} onPress={() => undefined} />
    </Screen>
  );
}
