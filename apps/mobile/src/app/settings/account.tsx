// Account: email, password, how they sign in, their data, and deleting the account.
import { discardSessionsOnSignOut } from "@/lib/session-sign-out";
import { t } from "@/lib/i18n";
import { deleteMyAccount, memberMessage } from "@4core/api";
import type { UserIdentity } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { Alert, Linking, Platform } from "react-native";
import { appleSubFromIdentities, type AppleRevokeCredential } from "@4core/core/apple-revoke";
import { deleteLocalPhotos } from "@/data/progress";
import { useAuth } from "@/lib/auth";
import { shareExport } from "@/lib/export-data";
import { clearExportFiles } from "@/lib/export-files";
import { secureStorage } from "@/lib/secure-storage";
import { forgetOldSpotify } from "@/lib/signed-out-steps";
import { haptic } from "@/lib/haptics";
import { afterAppleForDeletion, deleteAnywayWords, isPrivateRelayEmail, type AppleForDeletionKind } from "@4core/core/social-sign-in";
import { heldWorkouts } from "@/lib/held-workouts";
import { appleAsksOnDeletion, appleAvailable, appleForDeletion, googleAvailable, signOutOfProviders } from "@/lib/social-sign-in";
import { clearThisPhone } from "@/lib/push";
import { db } from "@/lib/supabase";
import { PlusDeleteNote } from "@/components/plus/PlusManage";
import { ChevronLeft, Header, IconButton, ListGroup, ListRow, Screen, space, Text, useColours, useToast } from "@/ui";

type DeleteAnywayWhy = Exclude<AppleForDeletionKind, "none" | "ready">;

const DELETE_URL ="https://app.4corefuel.com/delete-account";
const PROVIDER_LABEL: Record<string, string> = {
  get email() {
    return t("screens:settings.account.providerEmail");
  },
  google: "Google",
  apple: "Apple",
};

export default function AccountScreen() {
  const c = useColours();
  const toast = useToast();
  const client = useQueryClient();
  const { session } = useAuth();
  const uid = session?.user.id ?? "-";
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [lastExport, setLastExport] = useState<string | null>(null);
  const identities = useQuery({ queryKey: ["identities", uid], queryFn: async () => (await db.auth.getUserIdentities()).data?.identities ?? [] });
  const linked = identities.data ?? [];
  const has = (p: string) => linked.find((i) => i.provider === p);

  const unlink = (identity: UserIdentity) => {
    if (linked.length < 2) return Alert.alert(t("screens:settings.account.canTUnlink"), t("screens:settings.account.youNeedAtLeastOne"));
    Alert.alert(t("screens:settings.account.unlink", { value: PROVIDER_LABEL[identity.provider] ?? identity.provider }), t("screens:settings.account.youCanLinkItAgain"), [
      { text: t("screens:settings.account.cancel"), style: "cancel" },
      {
        text: t("screens:settings.account.unlink2"),
        style: "destructive",
        onPress: async () => {
          const { error } = await db.auth.unlinkIdentity(identity);
          if (error) return toast(t("errors:settings.account.couldNotUnlinkTryAgain"), "error");
          void client.invalidateQueries({ queryKey: ["identities", uid] });
          toast(t("screens:settings.account.unlinked"));
        },
      },
    ], { cancelable: true });
  };
  const provider = (p: "google" | "apple") => {
    const found = has(p);
    if (found) return unlink(found);
    Alert.alert(t("screens:settings.account.link", { value: PROVIDER_LABEL[p] }), t("screens:settings.account.signOutThenSignIn", { value: PROVIDER_LABEL[p], value2: session?.user.email ?? t("screens:settings.account.signOutThenSignInFallback") }));
  };

  const exportData = async () => {
    setExporting(true);
    try {
      setLastExport(await shareExport());
      haptic.success();
    } catch (error) {
      toast(memberMessage(error, t("errors:settings.account.thatDidnTWorkTry")), "error");
    } finally {
      setExporting(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    // Sign in with Apple: Apple asks that its token is revoked too, so it is asked for a fresh code first. Deleting
    // never depends on Apple (afterAppleForDeletion in core): if Apple's sheet or page is closed, Apple fails, or it
    // answers for another Apple Account, the member can try again or delete anyway. Nothing is asked while Apple is off.
    const apple = await appleForDeletion(appleSubFromIdentities(linked));
    if (afterAppleForDeletion(apple.kind) === "offer-delete-anyway") {
      setBusy(false);
      return offerDeleteAnyway(apple.kind as DeleteAnywayWhy);
    }
    await deleteNow(apple.kind === "ready" ? apple.credential : null);
  };

  const offerDeleteAnyway = (why: DeleteAnywayWhy) => {
    haptic.warning();
    const words = deleteAnywayWords(why, Platform.OS === "ios" ? "ios" : "android");
    Alert.alert(words.title, words.body, [
      { text: t("screens:settings.account.tryAgainWithApple"), onPress: () => void remove() },
      { text: t("screens:settings.account.cancel"), style: "cancel" },
      {
        text: t("screens:settings.account.deleteAnyway"),
        style: "destructive",
        onPress: () => {
          setBusy(true);
          void deleteNow(null);
        },
      },
    ], { cancelable: true });
  };

  /** Deletes the account. `apple` is the fresh Apple code to revoke, or null to delete without Apple. */
  const deleteNow = async (apple: AppleRevokeCredential | null) => {
    try {
      await deleteMyAccount(db, { apple });
      // Google's grant to 4Core goes too, and the phone forgets the Google account.
      await signOutOfProviders({ revoke: true });
      // Nothing of theirs stays on this phone: progress photos kept here and the Spotify sign-in go too.
      deleteLocalPhotos();
      // And export files: the full-data and spreadsheet exports in the cache.
      clearExportFiles(true);
      // And workouts undone on this phone, which a sign-out keeps: the server has nothing left to delete.
      await heldWorkouts.clearUndone();
      // The server removed this phone with the account; forget its token here too.
      await clearThisPhone();
      // The account is gone, so a run in progress goes with it.
      await discardSessionsOnSignOut();
      // And a Spotify sign-in an older build kept on this phone.
      await forgetOldSpotify((key) => secureStorage.removeItem(key));
      haptic.success();
      // The account is gone on the server; this clears the session and cached data on this phone.
      await db.auth.signOut({ scope: "local" });
      // Shown as part of the sign-out, so it stays through it by design (toastEndsOnMemberChange in core).
      toast(t("screens:settings.account.yourAccountIsDeleted"), "default", { keepOnSignOut: true });
    } catch (error) {
      setBusy(false);
      toast(memberMessage(error, t("errors:settings.account.thatDidnTWorkTry")), "error");
    }
  };

  const confirm = () => {
    haptic.warning();
    Alert.alert(
      t("screens:settings.account.deleteYourAccount"),
      // An Apple account: say before Apple's sheet appears why Apple asks.
      appleAsksOnDeletion(Boolean(has("apple"))) ? `${t("screens:settings.account.thisDeletesYourWorkoutsFood")}\n\n${t("screens:settings.account.appleConfirmsNext")}` : t("screens:settings.account.thisDeletesYourWorkoutsFood"),
      [
        { text: t("screens:settings.account.exportMyDataFirst"), onPress: () => void exportData() },
        { text: t("screens:settings.account.cancel"), style: "cancel" },
        { text: t("screens:settings.account.delete"), style: "destructive", onPress: () => void remove() },
      ], { cancelable: true },
    );
  };

  return (
    <Screen header={<Header title={t("screens:settings.account.account")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.account.back")} onPress={() => router.back()} />} />}>
      <ListGroup>
        <ListRow label={t("screens:settings.account.email")} value={session?.user.email ?? ""} detail={isPrivateRelayEmail(session?.user.email) ? t("screens:settings.account.hiddenByApple") : undefined} onPress={() => router.push("/settings/email")} accessibilityHint={t("screens:settings.account.changeYourEmail")} />
        <ListRow label={has("email") ? t("screens:settings.account.changePassword") : t("screens:settings.account.setAPassword")} onPress={() => router.push("/settings/password")} />
      </ListGroup>

      <ListGroup title={t("screens:settings.account.signInWith")}>
        <ListRow label={t("screens:settings.account.emailAndPassword")} value={has("email") ? t("screens:settings.account.on") : t("screens:settings.account.off")} />
        {googleAvailable || has("google") ? <ListRow label={t("screens:settings.account.google")} value={has("google") ? t("screens:settings.account.linked") : t("screens:settings.account.notLinked")} onPress={() => provider("google")} accessibilityHint={has("google") ? t("screens:settings.account.unlinksGoogle") : t("screens:settings.account.howToLinkGoogle")} /> : null}
        {appleAvailable || has("apple") ? <ListRow label={t("screens:settings.account.apple")} value={has("apple") ? t("screens:settings.account.linked") : t("screens:settings.account.notLinked")} onPress={() => provider("apple")} accessibilityHint={has("apple") ? t("screens:settings.account.unlinksApple") : t("screens:settings.account.howToLinkApple")} /> : null}
      </ListGroup>

      <ListGroup title={t("screens:settings.account.yourData")}>
        <ListRow label={t("screens:settings.account.exportMyData")} detail={exporting ? t("screens:settings.account.gettingYourData") : lastExport ? t("screens:settings.account.lastExport", { lastExport }) : t("screens:settings.account.aFileWithEverythingIn")} onPress={exporting ? undefined : () => void exportData()} />
        <ListRow label={t("export:screen.rowLabel")} detail={t("export:screen.rowDetail")} onPress={() => router.push("/settings/export")} />
        <ListRow label={t("screens:settings.account.whatHappensToYourData")} onPress={() => void Linking.openURL(DELETE_URL)} />
      </ListGroup>

      {/* Above Delete account, so a member with Plus knows before the confirm alert (only while Plus is active). */}
      <PlusDeleteNote />
      <ListGroup>
        <ListRow label={busy ? t("screens:settings.account.deletingYourAccount") : t("screens:settings.account.deleteAccount")} destructive onPress={busy ? undefined : confirm} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>
        {t("screens:settings.account.yourAccountClosesStraightAway")}</Text>
    </Screen>
  );
}
