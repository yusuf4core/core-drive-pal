// Privacy and safety: who can find and message you, leagues, blocked members, connected apps, consent and the policy.
import { ANALYTICS_CONSENT, analyticsAllowed } from "@4core/core/account";
import { FIND_ME_OPTIONS } from "@4core/core/squad";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { Alert, Linking } from "react-native";
import { useConsents, useSetConsent } from "@/data/consents";
import { useIsAdmin } from "@/data/moderation";
import { useSettings, useUpdateSettings } from "@/data/progress";
import { useBlocked, useFriendActions } from "@/data/squad";
import { haptic } from "@/lib/haptics";
import { Header, IconButton, ListGroup, ListRow, Screen, Text, space, useColours, useToast } from "@/ui";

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
    update.mutate(patch, { onError: () => toast("Could not save. Check your connection.", "error") });
  };
  const consents = useConsents().data;
  const notSaved = () => toast("That didn’t save. Check your connection and try again.", "error");
  const marketing = useSetConsent("marketing");
  const analytics = useSetConsent("analytics");

  const withdrawHealth = () =>
    Alert.alert(
      "Withdraw health data consent?",
      "4Core can’t track food, body or training without it. To withdraw it, delete your account, and your data is deleted with it.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Go to Account", onPress: () => router.push("/settings/account") },
      ],
    );

  return (
    <Screen header={<Header title="Privacy and safety" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      {s ? (
        <>
          <ListGroup title="Squad">
            <ListRow
              label="Squad"
              detail="Friends, groups, chats and leagues"
              toggle={{ value: s.squad_on, onChange: (v) => change({ squad_on: v }) }}
            />
          </ListGroup>
          {s.squad_on ? (
            <>
              <ListGroup title="Who can find me">
                {FIND_ME_OPTIONS.map((o) => (
                  <ListRow key={o.label} label={o.label} detail={o.detail} selected={(s.findable ?? true) === o.findable} onPress={() => (s.findable ?? true) !== o.findable && change({ findable: o.findable })} />
                ))}
              </ListGroup>
              <ListGroup title="Who can message me">
                <ListRow label="Friends and my groups" selected={s.messages_on ?? true} onPress={() => !(s.messages_on ?? true) && change({ messages_on: true })} />
                <ListRow label="No one" selected={!(s.messages_on ?? true)} onPress={() => (s.messages_on ?? true) && change({ messages_on: false })} />
              </ListGroup>
              <ListGroup title="Sharing">
                <ListRow label="Posts and comments" detail="Friends see the workouts you post" toggle={{ value: s.posts_on, onChange: (v) => change({ posts_on: v }) }} />
                <ListRow label="Weekly leagues" detail="With members at your level" toggle={{ value: s.leagues, onChange: (v) => change({ leagues: v }) }} />
                {s.leagues ? <ListRow label="Hide me in leagues" detail="You show as Member, to friends too" toggle={{ value: s.hide_in_leagues ?? false, onChange: (v) => change({ hide_in_leagues: v }) }} /> : null}
              </ListGroup>
            </>
          ) : null}
        </>
      ) : null}
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>Friends see your first name, username, photo, streak, level, league and weekly XP, and the workouts you post. Others in your league see your username and weekly XP. Your food, body and health are never shown.</Text>

      <ListGroup title="Blocked members">
        {blocked.data?.length ? (
          blocked.data.map((p) => (
            <ListRow
              key={p.id}
              label={p.firstName}
              {...(p.username ? { detail: `@${p.username}` } : {})}
              value="Unblock"
              accessibilityHint={`Unblocks ${p.firstName}`}
              onPress={() => Alert.alert(`Unblock ${p.firstName}?`, "You can find each other again. You won’t be friends until one of you asks.", [
                { text: "Cancel", style: "cancel" },
                { text: "Unblock", onPress: () => unblock.mutate(p.id, { onSuccess: () => toast(`${p.firstName} is unblocked.`), onError: () => toast("Could not unblock. Check your connection.", "error") }) },
              ])}
            />
          ))
        ) : (
          <ListRow label="Nobody blocked" />
        )}
      </ListGroup>

      <ListGroup title="Apps and photos">
        <ListRow label="Connected apps" detail="Strava, Google Health, Health Connect and Spotify" onPress={() => router.push("/settings/connected")} />
        <ListRow label="Progress photos and body diagram" onPress={() => router.push("/settings/progress")} />
      </ListGroup>

      {consents ? (
        <ListGroup title="Your consent">
          {consents.health_data !== undefined ? <ListRow label="Health data" detail="Given at sign-up. Needed for 4Core to work." onPress={withdrawHealth} /> : null}
          {consents.marketing !== undefined ? (
            <ListRow label="News and offers" detail="By email, now and then" toggle={{ value: marketing.isPending ? (marketing.variables ?? false) : consents.marketing, onChange: (v: boolean) => marketing.mutate(v, { onError: notSaved }) }} />
          ) : null}
          <ListRow
            label={ANALYTICS_CONSENT.label}
            detail={ANALYTICS_CONSENT.detail}
            toggle={{ value: analytics.isPending ? (analytics.variables ?? false) : analyticsAllowed(consents), onChange: (v: boolean) => analytics.mutate(v, { onError: notSaved }) }}
          />
        </ListGroup>
      ) : null}
      <ListGroup>
        <ListRow label="Privacy policy" detail="What we collect and why" onPress={() => void Linking.openURL(PRIVACY_URL)} />
      </ListGroup>

      {admin ? (
        <ListGroup title="Team">
          <ListRow label="Moderation" detail="Held and reported items" onPress={() => router.push("/settings/moderation")} />
        </ListGroup>
      ) : null}
    </Screen>
  );
}
