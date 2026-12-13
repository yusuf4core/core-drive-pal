// Subscription: 4Core Plus is on its way. Restore purchases is here now because Apple requires it; it does the work
// once purchases arrive (RevenueCat).
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useState } from "react";
import { Linking, Platform } from "react-native";
import { restorePurchases } from "@/lib/purchases";
import { Header, IconButton, ListGroup, ListRow, Screen, Text, space, useColours, useToast } from "@/ui";

const MANAGE_URL = Platform.OS === "ios" ? "https://apps.apple.com/account/subscriptions" : "https://play.google.com/store/account/subscriptions";

export default function SubscriptionScreen() {
  const c = useColours();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const restore = async () => {
    setBusy(true);
    try {
      const r = await restorePurchases();
      toast(r === "restored" ? "Your purchases are restored." : "No purchases to restore.");
    } catch {
      toast("Could not reach the store. Try again.", "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen header={<Header title="Subscription" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      <ListGroup title="Your plan">
        <ListRow label="4Core" value="Free" />
        <ListRow label="4Core Plus" detail="Coming soon" />
      </ListGroup>
      <ListGroup>
        <ListRow label={busy ? "Restoring" : "Restore purchases"} onPress={busy ? undefined : () => void restore()} accessibilityHint="Checks the store for anything you’ve bought" />
        <ListRow label="Manage subscriptions" onPress={() => void Linking.openURL(MANAGE_URL)} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>Subscriptions are billed and cancelled through your {Platform.OS === "ios" ? "App Store" : "Google Play"} account.</Text>
    </Screen>
  );
}
