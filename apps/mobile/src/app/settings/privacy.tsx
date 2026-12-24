// Privacy and safety: who can find and message you, leagues, blocked members, connected apps, consent and the policy.
import { t } from "@/lib/i18n";
import { ANALYTICS_CONSENT, analyticsAllowed, analyticsOffered, type AgeBand } from "@4core/core/account";
import { FIND_ME_OPTIONS } from "@4core/core/squad";
import { connectedAppsSummary } from "@4core/core/health-app-names";
import { healthAppPhone } from "@/lib/health-connect";
import { router } from "expo-router";
import { Alert, Linking } from "react-native";
import { AI_CONSENT_COPY } from "@4core/core/coach";
import { formatDate } from "@4core/core/i18n";
import { ageOn } from "@4core/core/game-replay";
import { mayMakePublicLink } from "@4core/core/share-links";
import { publicShareLinksOn } from "@/lib/features";
import { useAiConsent, useSetAiConsent } from "@/data/coach";
import { useConsents, useSetConsent } from "@/data/consents";
import { useIsAdmin } from "@/data/moderation";
import { useProfile } from "@/data/queries";
import { useSettings, useUpdateSettings } from "@/data/progress";
import { useBlocked, useFriendActions } from "@/data/squad";
import { haptic } from "@/lib/haptics";
import { ChevronLeft, Header, IconButton, ListGroup, ListRow, Screen, space, Text, useColours, useToast } from "@/ui";

const PRIVACY_URL = "https://app.4corefuel.com/privacy";

export default function PrivacyScreen() {
  const c = useColours();
  const toast = useToast();
  const s = useSettings().data;
  const update = useUpdateSettings();
  const blocked = useBlocked();
  const admin = useIsAdmin();
  const { unblock } = useFriendActions();
  const change = (patch: Parameters<typeof update.mutate>[0]) => {
    haptic.selection();
    update.mutate(patch, { onError: () => toast(t("errors:settings.privacy.couldNotSaveCheckYour"), "error") });
  };
  const consents = useConsents().data;
  const notSaved = () => toast(t("errors:settings.privacy.thatDidnTSaveCheck"), "error");
  const marketing = useSetConsent("marketing");
  const analytics = useSetConsent("analytics");
  const ai = useAiConsent().data;
  const setAi = useSetAiConsent();
  // Turning AI on goes through the screen that says what is sent; turning it off asks first, then stops at once.
  const toggleAi = (on: boolean) => {
    if (on) return router.push("/coach/consent");
    Alert.alert(t("coach:consent.turnOffTitle"), t("coach:consent.turnOffBody"), [
      { text: t("coach:consent.notNow"), style: "cancel" },
      { text: t("coach:consent.turnOff"), style: "destructive", onPress: () => setAi.mutate(false, { onError: notSaved }) },
    ], { cancelable: true });
  };
  // Usage analytics is for adults only: under 18s never see the switch.
  const profile = useProfile().data;
  const showAnalytics = analyticsOffered((profile?.age_band ?? null) as AgeBand | null);
  // Shared links: only for those who can make one (18+), once public links are on.
  const linksShown = publicShareLinksOn() && profile?.date_of_birth != null && mayMakePublicLink(ageOn(profile.date_of_birth, Date.now()));

  const withdrawHealth = () =>
    Alert.alert(
      t("screens:settings.privacy.withdrawHealthDataConsent"),
      t("screens:settings.privacy.n4coreCanTTrackFood"),
      [
        { text: t("screens:settings.privacy.cancel"), style: "cancel" },
        { text: t("screens:settings.privacy.goToAccount"), onPress: () => router.push("/settings/account") },
      ], { cancelable: true },
    );

  return (
    <Screen header={<Header title={t("screens:settings.privacy.privacyAndSafety")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.privacy.back")} onPress={() => router.back()} />} />}>
      {s ? (
        <>
          <ListGroup title={t("screens:settings.privacy.squad")}>
            <ListRow
              label={t("screens:settings.privacy.squad")}
              detail={t("screens:settings.privacy.friendsGroupsChatsAndLeagues")}
              toggle={{ value: s.squad_on, onChange: (v) => change({ squad_on: v }) }}
            />
          </ListGroup>
          {s.squad_on ? (
            <>
              <ListGroup title={t("screens:settings.privacy.whoCanFindMe")}>
                {FIND_ME_OPTIONS.map((o) => (
                  <ListRow key={o.label} label={o.label} detail={o.detail} selected={(s.findable ?? true) === o.findable} onPress={() => (s.findable ?? true) !== o.findable && change({ findable: o.findable })} />
                ))}
              </ListGroup>
              <ListGroup title={t("screens:settings.privacy.whoCanMessageMe")}>
                <ListRow label={t("screens:settings.privacy.friendsAndMyGroups")} selected={s.messages_on ?? true} onPress={() => !(s.messages_on ?? true) && change({ messages_on: true })} />
                <ListRow label={t("screens:settings.privacy.noOne")} selected={!(s.messages_on ?? true)} onPress={() => (s.messages_on ?? true) && change({ messages_on: false })} />
              </ListGroup>
              <ListGroup title={t("screens:settings.privacy.sharing")}>
                <ListRow label={t("screens:settings.privacy.postsAndComments")} detail={t("screens:settings.privacy.friendsSeeTheWorkoutsYou")} toggle={{ value: s.posts_on, onChange: (v) => change({ posts_on: v }) }} />
                <ListRow label={t("screens:settings.privacy.weeklyLeagues")} detail={t("screens:settings.privacy.withMembersAtYourLevel")} toggle={{ value: s.leagues, onChange: (v) => change({ leagues: v }) }} />
                {s.leagues ? <ListRow label={t("screens:settings.privacy.hideMeInLeagues")} detail={t("screens:settings.privacy.youShowAsMemberTo")} toggle={{ value: s.hide_in_leagues ?? false, onChange: (v) => change({ hide_in_leagues: v }) }} /> : null}
              </ListGroup>
            </>
          ) : null}
        </>
      ) : null}
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("screens:settings.privacy.friendsSeeYourFirstName")}</Text>

      <ListGroup title={t("screens:settings.privacy.blockedMembers")}>
        {blocked.data?.length ? (
          blocked.data.map((p) => (
            <ListRow
              key={p.id}
              label={p.firstName}
              {...(p.username ? { detail: `@${p.username}` } : {})}
              value={t("screens:settings.privacy.unblock")}
              accessibilityHint={t("screens:settings.privacy.unblocks", { firstName: p.firstName })}
              onPress={() => Alert.alert(t("screens:settings.privacy.unblock2", { firstName: p.firstName }), t("screens:settings.privacy.youCanFindEachOther"), [
                { text: t("screens:settings.privacy.cancel"), style: "cancel" },
                { text: t("screens:settings.privacy.unblock"), onPress: () => unblock.mutate(p.id, { onSuccess: () => toast(t("screens:settings.privacy.isUnblocked", { firstName: p.firstName })), onError: () => toast(t("errors:settings.privacy.couldNotUnblockCheckYour"), "error") }) },
              ], { cancelable: true })}
            />
          ))
        ) : (
          <ListRow label={t("screens:settings.privacy.nobodyBlocked")} />
        )}
      </ListGroup>

      <ListGroup title={t("screens:settings.privacy.appsAndPhotos")}>
        <ListRow label={t("screens:settings.privacy.connectedApps")} detail={connectedAppsSummary(healthAppPhone())} onPress={() => router.push("/settings/connected")} />
        <ListRow label={t("screens:settings.privacy.progressPhotosAndBodyDiagram")} onPress={() => router.push("/settings/progress")} />
        {linksShown ? <ListRow label={t("links:list.title")} detail={t("links:list.rowDetail")} onPress={() => router.push("/settings/shared-links")} /> : null}
      </ListGroup>

      {consents ? (
        <ListGroup title={t("screens:settings.privacy.yourConsent")}>
          {consents.health_data !== undefined ? <ListRow label={t("screens:settings.privacy.healthData")} detail={t("screens:settings.privacy.givenAtSignUpNeeded")} onPress={withdrawHealth} /> : null}
          {consents.marketing !== undefined ? (
            <ListRow label={t("screens:settings.privacy.newsAndOffers")} detail={t("screens:settings.privacy.byEmailNowAndThen")} toggle={{ value: marketing.isPending ? (marketing.variables ?? false) : consents.marketing, onChange: (v: boolean) => marketing.mutate(v, { onError: notSaved }) }} />
          ) : null}
          {showAnalytics ? (
            <ListRow
              label={ANALYTICS_CONSENT.label}
              detail={ANALYTICS_CONSENT.detail}
              toggle={{ value: analytics.isPending ? (analytics.variables ?? false) : analyticsAllowed(consents), onChange: (v: boolean) => analytics.mutate(v, { onError: notSaved }) }}
            />
          ) : null}
          <ListRow
            label={AI_CONSENT_COPY.switchLabel}
            detail={ai?.granted && ai.at ? `${AI_CONSENT_COPY.switchDetail} ${t("coach:consent.agreedOn", { date: formatDate(new Date(ai.at), { day: "numeric", month: "long", year: "numeric" }) })}` : AI_CONSENT_COPY.switchDetail}
            toggle={{ value: setAi.isPending ? (setAi.variables ?? false) : (ai?.granted ?? false), onChange: toggleAi }}
          />
        </ListGroup>
      ) : null}
      <ListGroup>
        <ListRow label={t("screens:settings.privacy.privacyPolicy")} detail={t("screens:settings.privacy.whatWeCollectAndWhy")} onPress={() => void Linking.openURL(PRIVACY_URL)} />
      </ListGroup>

      {admin ? (
        <ListGroup title={t("screens:settings.privacy.team")}>
          <ListRow label={t("screens:settings.privacy.moderation")} detail={t("screens:settings.privacy.heldAndReportedItems")} onPress={() => router.push("/settings/moderation")} />
        </ListGroup>
      ) : null}
    </Screen>
  );
}
