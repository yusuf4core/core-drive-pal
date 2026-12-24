// Profile, opened from the profile picture: who you are, your progress, and every setting. There is no separate
// Settings screen. Each row opens the same page it always did.
import { t } from "@/lib/i18n";
import { levelFromXp, leagueTierName } from "@4core/core/game";
import { HOW_TITLE } from "@4core/core/how-worked-out";
import { leagueNow } from "@4core/core/league-week";
import { THEME_LABEL } from "@4core/core/preferences";
import { notificationsOnCount } from "@4core/core/notification-count";
import { notificationsRowValue } from "@4core/core/outside-app";
import { useCoachPushes } from "@/data/coach-pushes";
import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { Bell, Bug, CircleHelp, CreditCard, Dumbbell, Info, Palette, Ruler, ShieldCheck, User, Utensils, Languages } from "lucide-react-native";
import { LeagueBadge } from "@/components/league/LeagueBadge";
import { SettingsIcon } from "@/components/settings/SettingsIcon";
import { ProfileSkeleton } from "@/components/Skeletons";
import { Avatar } from "@/components/squad/Avatar";
import { useGameState, useProfile } from "@/data/queries";
import { FEATURES } from "@/lib/features";
import { usePlusOffer } from "@/lib/plus-offers";
import { openPaywall } from "@/components/plus/PlusOffers";
import { ProfilePlusCard } from "@/components/plus/PlusOfferCard";
import { isAdultOn } from "@4core/core/plus";
import { useLastLeague } from "@/data/squad";
import { useAdvancedMode } from "@/lib/advanced-mode";
import { useAuth } from "@/lib/auth";
import { monitoringOn, testCrash } from "@/lib/monitoring";
import { usePrefs } from "@/lib/prefs";
import { sendMeATestPush, usePushPermission } from "@/lib/push";
import { useProfilePhoto } from "@/lib/profile-photo";
import { confirmSignOut } from "@/lib/sign-out";
import { ChevronLeft, Header, IconButton, ListGroup, ListRow, Screen, space, Text, useColours, useToast } from "@/ui";
import { locale } from "@4core/core/i18n";
import { badgeProgress } from "@4core/core/badge-list";
import { useBadgeSections } from "@/data/badges";
import { MetricsListRow } from "@/components/today/MetricsRow";
import { languagePickerShown, useLanguageName } from "@/components/LanguageList";
import { bodyRowDetail } from "@4core/core/body-metrics";
import { useAge } from "@/data/body";
import { usePullRefresh } from "@/lib/pull-refresh";

export default function ProfileScreen() {
  const c = useColours();
  // Under 18s (and anyone until the profile is read) see only what they can log.
  const age = useAge();
  const toast = useToast();
  const profileQuery = useProfile();
  const gameQuery = useGameState();
  const profile = profileQuery.data;
  const game = gameQuery.data;
  const email = useAuth().session?.user.email ?? "";
  const photo = useProfilePhoto();
  // With 4Core Plus on, an under 18 sees no Plus words anywhere, this row included.
  const plusWords = !FEATURES.plus || isAdultOn(profileQuery.data?.date_of_birth, Date.now());
  const plusCard = usePlusOffer("profileCard");
  const prefs = usePrefs();
  const coach = useCoachPushes().data;
  const languageName = useLanguageName();
  const advanced = useAdvancedMode();
  const badges = useBadgeSections();
  // Pull to refresh: the spinner, its time limit and the one message if it fails (lib/pull-refresh.ts).
  const { refreshing, refresh } = usePullRefresh(() => [profileQuery.refetch(), gameQuery.refetch(), badges.refetch()], () => t("errors:app.profile.couldNotRefreshCheckYour"));
  const last = useLastLeague().data;
  const tier = leagueNow({ gameTier: game?.league_tier ?? "Bronze", league: null, last, nowMs: Date.now() }).tier;
  const levelTitle = levelFromXp(game?.xp ?? 0).title;
  const u = prefs.units;
  // What the Notifications screen shows as on: the coach switches in place of the rows they replace, once the account has them.
  const notificationsOn = notificationsOnCount(prefs.notifications, profile?.age_band === "16-17", coach?.available ? coach : null);
  // While the phone has notifications off for 4Core, the row says so rather than counting switches that cannot deliver.
  const { permission: pushPermission } = usePushPermission();
  const editProfile = () => router.push("/settings/profile");

  return (
    <Screen header={<Header title={t("screens:app.profile.profile")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:app.profile.back")} onPress={() => router.back()} />} />} refreshing={refreshing} onRefresh={refresh}>
      {!profile ? <ProfileSkeleton /> : (
        <View style={{ alignItems: "center", gap: space.xs, paddingTop: space.sm, paddingBottom: space.md }}>
          <Pressable
            onPress={photo.options}
            disabled={photo.busy}
            accessibilityRole="button"
            accessibilityLabel={profile.avatar_path ? t("screens:app.profile.profilePhotoChangeOrRemove") : t("screens:app.profile.addAProfilePhoto")}
            style={({ pressed }) => ({ opacity: pressed || photo.busy ? 0.6 : 1, marginBottom: space.sm })}
          >
            <Avatar name={profile.first_name} username={profile.username} path={profile.avatar_status === "approved" ? (profile.avatar_path ?? null) : null} size={104} />
          </Pressable>
          <Pressable
            onPress={editProfile}
            accessibilityRole="button"
            accessibilityHint={t("screens:app.profile.editYourPhotoNameUsername")}
            style={({ pressed }) => ({ alignItems: "center", gap: space.xxs, opacity: pressed ? 0.6 : 1 })}
          >
            <Text variant="title" align="center">{profile.first_name}</Text>
            {profile.username ? <Text tone="muted" align="center">@{profile.username}</Text> : null}
            {game ? <Text variant="caption" tone="muted" align="center">{t("screens:app.profile.levelLeague", { level: game.level, levelTitle, tier: leagueTierName(tier) })}</Text> : null}
            <Text variant="label" tone="accent" align="center" style={{ marginTop: space.xs }}>{t("screens:app.profile.editProfile")}</Text>
          </Pressable>
        </View>
      )}

      <ListGroup title={t("screens:app.profile.progress")}>
        <ListRow label={t("screens:app.profile.muscleMap")} detail={t("screens:app.profile.yourLevelForEachMuscle")} onPress={() => router.push({ pathname: "/progress", params: { tab: "map" } })} />
        <ListRow label={t("screens:app.profile.progressPhotos")} detail={t("screens:app.profile.privateToYou")} onPress={() => router.push({ pathname: "/progress", params: { tab: "photos" } })} />
        <MetricsListRow />
        {prefs.bodyOnProfile ? <ListRow label={t("screens:body.profileRow")} detail={bodyRowDetail(age)} onPress={() => router.push("/body")} /> : null}
        {game ? <ListRow label={t("screens:app.profile.level", { level: game.level, levelTitle })} detail={HOW_TITLE()} value={t("screens:app.profile.xp", { xp: game.xp.toLocaleString(locale()) })} onPress={() => router.push({ pathname: "/how/[topic]", params: { topic: "xp" } })} /> : null}
        <ListRow label={t("game:badgeList.title")} {...(badges.data ? { value: badgeProgress(badges.data).line } : {})} onPress={() => router.push("/badges")} />
        {game ? <ListRow icon={<LeagueBadge tier={tier} size={40} />} label={t("screens:app.profile.league", { tier: leagueTierName(tier) })} detail={HOW_TITLE()} value={t("screens:app.profile.xpThisWeek", { weekly_xp: game.weekly_xp.toLocaleString(locale()) })} onPress={() => router.push({ pathname: "/how/[topic]", params: { topic: "leagues" } })} /> : null}
        <ListRow label={t("recap:screen.recapRow")} detail={t("recap:screen.recapRowDetail")} onPress={() => router.push("/recap")} />
        <ListRow label={t("recap:screen.wrappedRow")} detail={t("recap:screen.wrappedRowDetail")} onPress={() => router.push("/wrapped")} />
      </ListGroup>

      <ListGroup title={t("screens:app.profile.settings")}>
        <ListRow icon={<SettingsIcon icon={User} />} label={t("screens:app.profile.account")} detail={email || t("screens:app.profile.emailPasswordAndYourData")} onPress={() => router.push("/settings/account")} />
        <ListRow icon={<SettingsIcon icon={Palette} />} label={t("screens:app.profile.appearance")} value={THEME_LABEL[prefs.theme]} onPress={() => router.push("/settings/appearance")} />
        {languagePickerShown() ? <ListRow icon={<SettingsIcon icon={Languages} />} label={t("screens:language.row")} value={languageName} onPress={() => router.push("/settings/language")} /> : null}
        <ListRow icon={<SettingsIcon icon={Ruler} />} label={t("screens:app.profile.unitsAndFormats")} value={`${u.weight}, ${u.distance}`} onPress={() => router.push("/settings/units")} />
        <ListRow icon={<SettingsIcon icon={Dumbbell} />} label={t("screens:app.profile.training")} detail={advanced ? t("screens:app.profile.advancedModeOn") : t("screens:app.profile.planRestAndWarmUps")} onPress={() => router.push("/settings/training")} />
        <ListRow icon={<SettingsIcon icon={Utensils} />} label={t("screens:app.profile.nutrition")} detail={t("screens:app.profile.targetsAndWater")} onPress={() => router.push("/settings/nutrition")} />
        <ListRow icon={<SettingsIcon icon={Bell} />} label={t("screens:app.profile.notifications")} value={notificationsRowValue(notificationsOn, pushPermission)} onPress={() => router.push("/settings/notifications")} />
        <ListRow icon={<SettingsIcon icon={ShieldCheck} />} label={t("screens:app.profile.privacyAndSafety")} detail={t("screens:app.profile.squadMessagesBlockedConsent")} onPress={() => router.push("/settings/privacy")} />
      </ListGroup>

      {/* 4Core Plus, for a free adult with Plus on (plus-offers.ts). A Plus member manages it from Subscription below. */}
      {plusCard.show ? <ProfilePlusCard onSeePlus={() => openPaywall()} /> : null}
      <ListGroup>
        <ListRow icon={<SettingsIcon icon={CircleHelp} />} label={t("screens:app.profile.helpAndFeedback")} detail={t("screens:app.profile.reportABugIdeasContact")} onPress={() => router.push("/settings/help")} />
        <ListRow icon={<SettingsIcon icon={CreditCard} />} label={t("screens:app.profile.subscription")} detail={plusWords ? t("screens:app.profile.n4corePlus") : undefined} onPress={() => router.push("/settings/subscription")} />
        <ListRow icon={<SettingsIcon icon={Info} />} label={t("screens:app.profile.about")} detail={t("screens:app.profile.versionTermsAndLicences")} onPress={() => router.push("/settings/about")} />
      </ListGroup>

      {__DEV__ ? (
        <ListGroup title={t("screens:dev.developer")}>
          <ListRow icon={<SettingsIcon icon={Languages} />} label={t("screens:dev.languageTools")} detail={t("screens:dev.languageToolsDetail")} onPress={() => router.push("/dev/language")} />
          <ListRow icon={<SettingsIcon icon={Bug} />} label={t("screens:dev.testCrash")} detail={monitoringOn ? t("screens:dev.testCrashDetail") : t("screens:dev.testCrashNoDsn")} destructive onPress={testCrash} />
          <ListRow icon={<SettingsIcon icon={Bell} />} label={t("notifications:testPush.label")} detail={t("notifications:testPush.detail")} onPress={() => void sendMeATestPush().then((ok) => toast(t(ok ? "notifications:testPush.queued" : "notifications:testPush.failed"), ok ? undefined : "error"))} />
        </ListGroup>
      ) : null}

      <ListGroup>
        <ListRow label={t("screens:app.profile.signOut")} destructive onPress={() => confirmSignOut(() => toast(t("errors:app.profile.couldNotSignOutTry"), "error"))} />
      </ListGroup>
    </Screen>
  );
}
