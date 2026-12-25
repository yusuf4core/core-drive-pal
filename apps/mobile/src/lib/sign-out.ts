// Sign out, after asking. Used at the bottom of Profile.
import { t } from "@/lib/i18n";
import { Alert } from "react-native";
import { signOutOfProviders } from "@/lib/social-sign-in";
import { forgetThisPhone } from "@/lib/push";
import { stopPurchases } from "@/lib/purchases";
import { forgetPlusPrompts } from "@/lib/plus-offers";
import { db } from "@/lib/supabase";

export function confirmSignOut(failed: () => void) {
  Alert.alert(t("screens:lib.signOut.signOutOf4core"), t("screens:lib.signOut.yourDataStaysInYour"), [
    { text: t("screens:lib.signOut.cancel"), style: "cancel" },
    {
      text: t("screens:lib.signOut.signOut"),
      style: "destructive",
      onPress: async () => {
        await signOutOfProviders();
        // This phone stops getting their pushes, while the session can still say so.
        await forgetThisPhone();
        // The store forgets them on this phone too (does nothing while 4Core Plus is off).
        await stopPurchases();
        // Their 4Core Plus prompt list (entry point names and dates only) leaves this phone with them.
        await forgetPlusPrompts((await db.auth.getSession()).data.session?.user.id ?? null);
        const { error } = await db.auth.signOut();
        if (error) failed();
      },
    },
  ], { cancelable: true });
}
