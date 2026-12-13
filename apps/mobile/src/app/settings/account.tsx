// Account: profile, email, password, how they sign in, their data, and deleting the account.
import { deleteMyAccount } from "@4core/api";
import type { UserIdentity } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useState } from "react";
import { Alert, Linking } from "react-native";
import { useProfile } from "@/data/queries";
import { deleteLocalPhotos } from "@/data/progress";
import { useAuth } from "@/lib/auth";
import { shareExport } from "@/lib/export-data";
import { spotify } from "@/lib/music/spotify";
import { haptic } from "@/lib/haptics";
import { appleAvailable, googleAvailable } from "@/lib/social-sign-in";
import { db } from "@/lib/supabase";
import { Header, IconButton, ListGroup, ListRow, Screen, Text, space, useColours, useToast } from "@/ui";

const DELETE_URL = "https://app.4corefuel.com/delete-account";
const PROVIDER_LABEL: Record<string, string> = { email: "Email and password", google: "Google", apple: "Apple" };

export default function AccountScreen() {
  const c = useColours();
  const toast = useToast();
  const client = useQueryClient();
  const { session } = useAuth();
  const uid = session?.user.id ?? "-";
  const profile = useProfile().data;
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [lastExport, setLastExport] = useState<string | null>(null);
  const identities = useQuery({ queryKey: ["identities", uid], queryFn: async () => (await db.auth.getUserIdentities()).data?.identities ?? [] });
  const linked = identities.data ?? [];
  const has = (p: string) => linked.find((i) => i.provider === p);

  const unlink = (identity: UserIdentity) => {
    if (linked.length < 2) return Alert.alert("Can’t unlink", "You need at least one way to sign in.");
    Alert.alert(`Unlink ${PROVIDER_LABEL[identity.provider] ?? identity.provider}?`, "You can link it again by signing in with it using the same email.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Unlink",
        style: "destructive",
        onPress: async () => {
          const { error } = await db.auth.unlinkIdentity(identity);
          if (error) return toast("Could not unlink. Try again.", "error");
          void client.invalidateQueries({ queryKey: ["identities", uid] });
          toast("Unlinked.");
        },
      },
    ]);
  };
  const provider = (p: "google" | "apple") => {
    const found = has(p);
    if (found) return unlink(found);
    Alert.alert(`Link ${PROVIDER_LABEL[p]}`, `Sign out, then sign in with ${PROVIDER_LABEL[p]} using ${session?.user.email ?? "this email"}. It links to this account.`);
  };

  const exportData = async () => {
    setExporting(true);
    try {
      setLastExport(await shareExport());
      haptic.success();
    } catch (error) {
      toast(error instanceof Error ? error.message : "That didn’t work. Try again.", "error");
    } finally {
      setExporting(false);
    }
  };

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
        { text: "Export my data first", onPress: () => void exportData() },
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => void remove() },
      ],
    );
  };

  return (
    <Screen header={<Header title="Account" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      <ListGroup>
        <ListRow label="Profile" detail="Photo, name, username, bio" value={profile?.username ? `@${profile.username}` : undefined} onPress={() => router.push("/settings/profile")} />
        <ListRow label="Email" value={session?.user.email ?? ""} onPress={() => router.push("/settings/email")} accessibilityHint="Change your email" />
        <ListRow label={has("email") ? "Change password" : "Set a password"} onPress={() => router.push("/settings/password")} />
      </ListGroup>

      <ListGroup title="Sign in with">
        <ListRow label="Email and password" value={has("email") ? "On" : "Off"} />
        {googleAvailable || has("google") ? <ListRow label="Google" value={has("google") ? "Linked" : "Not linked"} onPress={() => provider("google")} accessibilityHint={has("google") ? "Unlinks Google" : "How to link Google"} /> : null}
        {appleAvailable || has("apple") ? <ListRow label="Apple" value={has("apple") ? "Linked" : "Not linked"} onPress={() => provider("apple")} /> : null}
      </ListGroup>

      <ListGroup title="Your data">
        <ListRow label="Export my data" detail={exporting ? "Getting your data" : lastExport ? `Last export: ${lastExport}` : "A file with everything in your account"} onPress={exporting ? undefined : () => void exportData()} />
        <ListRow label="What happens to your data" onPress={() => void Linking.openURL(DELETE_URL)} />
      </ListGroup>

      <ListGroup>
        <ListRow label={busy ? "Deleting your account" : "Delete account"} destructive onPress={busy ? undefined : confirm} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>
        Your account closes straight away and you’re signed out on every device.
      </Text>
    </Screen>
  );
}
