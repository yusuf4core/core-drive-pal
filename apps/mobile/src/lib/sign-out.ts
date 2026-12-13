// Sign out, after asking. Used at the bottom of Profile.
import { Alert } from "react-native";
import { signOutOfProviders } from "@/lib/social-sign-in";
import { db } from "@/lib/supabase";

export function confirmSignOut(failed: () => void) {
  Alert.alert("Sign out of 4Core?", "Your data stays in your account. Sign in again to pick up where you left off.", [
    { text: "Cancel", style: "cancel" },
    {
      text: "Sign out",
      style: "destructive",
      onPress: async () => {
        await signOutOfProviders();
        const { error } = await db.auth.signOut();
        if (error) failed();
      },
    },
  ]);
}
