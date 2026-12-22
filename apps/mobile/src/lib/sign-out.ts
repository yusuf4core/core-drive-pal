// Sign out, after asking. Used at the bottom of Profile.
import { t } from "@/lib/i18n";
import { Alert } from "react-native";
import { signOutOfProviders } from "@/lib/social-sign-in";
import { forgetThisPhone } from "@/lib/push";
import { db } from "@/lib/supabase";
import { endGpsSession } from "@/lib/gps-recorder";
import { endRest, endRun } from "@/lib/outside-app";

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
        // Nothing of theirs stays on the lock screen or in the shade: a run stops, and the rest timer goes.
        await endGpsSession(null).catch(() => undefined);
        endRest();
        endRun();
        const { error } = await db.auth.signOut();
        if (error) failed();
      },
    },
  ]);
}
