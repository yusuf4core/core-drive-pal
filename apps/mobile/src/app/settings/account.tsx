import { deleteMyAccount } from "@4core/api";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useState } from "react";
import { Alert, Linking } from "react-native";
import { deleteLocalPhotos } from "@/data/progress";
import { useAuth } from "@/lib/auth";
import { spotify } from "@/lib/music/spotify";
import { haptic } from "@/lib/haptics";
import { db } from "@/lib/supabase";
import { Header, IconButton, ListGroup, ListRow, Screen, Text, space, useColours, useToast } from "@/ui";

const DELETE_URL = "https://app.4corefuel.com/delete-account";

export default function AccountScreen() {
  const c = useColours();
  const toast = useToast();
  const { session } = useAuth();
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      await deleteMyAccount(db);
      // Nothing of theirs stays on this phone: progress photos kept here and the Spotify sign-in go too.
      deleteLocalPhotos();
      await spotify.disconnect().catch(() => undefined);
      haptic.success();
      // The account is gone on the server; this clears the session and cached data on this phone.
      await db.auth.signOut({ scope: "local" });
      toast("Your account is deleted.");
    } catch (error) {
      setBusy(false);
      toast(error instanceof Error ? error.message : "That didn’t work. Try again.", "error");
    }
  };

  const confirm = () => {
    haptic.warning();
    Alert.alert(
      "Delete your account?",
      "This deletes your workouts, food logs, body data, progress photos, posts and plans for good. It can’t be undone.\n\nIt doesn’t cancel a subscription. Cancel that in your App Store or Google Play settings.",
      [
        { text: "Export my data first", onPress: () => router.push("/settings/privacy") },
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => void remove() },
      ],
    );
  };

  return (
    <Screen header={<Header title="Account" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      <ListGroup title="Signed in as">
        <ListRow label={session?.user.email ?? ""} />
      </ListGroup>
      <ListGroup>
        <ListRow label={busy ? "Deleting your account" : "Delete account"} destructive onPress={busy ? undefined : confirm} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>
        Your account closes straight away and you’re signed out on every device.
      </Text>
      <ListGroup>
        <ListRow label="What happens to your data" onPress={() => void Linking.openURL(DELETE_URL)} />
      </ListGroup>
    </Screen>
  );
}
