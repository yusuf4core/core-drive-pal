// Sign out, after asking. Used at the bottom of Profile.
import { t } from "@/lib/i18n";
import { Alert } from "react-native";
import { signOutOfProviders } from "@/lib/social-sign-in";
import { db } from "@/lib/supabase";

export function confirmSignOut(failed: () => void) {
  Alert.alert(t("screens:lib.signOut.signOutOf4core"), t("screens:lib.signOut.yourDataStaysInYour"), [
    { text: t("screens:lib.signOut.cancel"), style: "cancel" },
    {
      text: t("screens:lib.signOut.signOut"),
      style: "destructive",
      onPress: async () => {
        await signOutOfProviders();
        const { error } = await db.auth.signOut();
        if (error) failed();
      },
    },
  ]);
}
