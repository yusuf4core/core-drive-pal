// Profile, opened from the profile picture: who you are, your progress, and every setting. There is no separate
// Settings screen. Each row opens the same page it always did.
import { levelFromXp } from "@4core/core/game";
import { HOW_TITLE } from "@4core/core/how-worked-out";
import { leagueNow } from "@4core/core/league-week";
import { THEME_LABEL } from "@4core/core/preferences";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Bell, ChevronLeft, CircleHelp, CreditCard, Dumbbell, Info, Palette, Ruler, ShieldCheck, User, Utensils } from "lucide-react-native";
import { LeagueBadge } from "@/components/league/LeagueBadge";
import { SettingsIcon } from "@/components/settings/SettingsIcon";
import { ProfileSkeleton } from "@/components/Skeletons";
import { Avatar } from "@/components/squad/Avatar";
import { useGameState, useProfile } from "@/data/queries";
import { useLastLeague } from "@/data/squad";
import { useAdvancedMode } from "@/lib/advanced-mode";
import { useAuth } from "@/lib/auth";
import { usePrefs } from "@/lib/prefs";
import { useProfilePhoto } from "@/lib/profile-photo";
import { confirmSignOut } from "@/lib/sign-out";
import { Header, IconButton, ListGroup, ListRow, Screen, Text, space, useColours, useToast } from "@/ui";

export default function ProfileScreen() {
  const c = useColours();
  const toast = useToast();
  const profileQuery = useProfile();
  const gameQuery = useGameState();
  const profile = profileQuery.data;
  const game = gameQuery.data;
  const email = useAuth().session?.user.email ?? "";
  const photo = useProfilePhoto();
  const prefs = usePrefs();
  const advanced = useAdvancedMode();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    const results = await Promise.all([profileQuery.refetch(), gameQuery.refetch()]);
    setRefreshing(false);
    if (results.some((r) => r.isError)) toast("Could not refresh. Check your connection.", "error");
  };
  const last = useLastLeague().data;
  const tier = leagueNow({ gameTier: game?.league_tier ?? "Bronze", league: null, last, nowMs: Date.now() }).tier;
  const levelTitle = levelFromXp(game?.xp ?? 0).title;
  const u = prefs.units;
  const notificationsOn = Object.values(prefs.notifications).filter((v) => v === true).length - (prefs.notifications.quietHours ? 1 : 0);
  const editProfile = () => router.push("/settings/profile");

  return (
    <Screen header={<Header title="Profile" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />} refreshing={refreshing} onRefresh={refresh}>
      {!profile ? <ProfileSkeleton /> : (
        <View style={{ alignItems: "center", gap: space.xs, paddingTop: space.sm, paddingBottom: space.md }}>
          <Pressable
            onPress={photo.options}
            disabled={photo.busy}
            accessibilityRole="button"
            accessibilityLabel={profile.avatar_path ? "Profile photo. Change or remove it" : "Add a profile photo"}
            style={({ pressed }) => ({ opacity: pressed || photo.busy ? 0.6 : 1, marginBottom: space.sm })}
          >
            <Avatar name={profile.first_name} username={profile.username} path={profile.avatar_status === "approved" ? (profile.avatar_path ?? null) : null} size={104} />
          </Pressable>
          <Pressable
            onPress={editProfile}
            accessibilityRole="button"
            accessibilityHint="Edit your photo, name, username and bio"
            style={({ pressed }) => ({ alignItems: "center", gap: space.xxs, opacity: pressed ? 0.6 : 1 })}
          >
            <Text variant="title" align="center">{profile.first_name}</Text>
            {profile.username ? <Text tone="muted" align="center">@{profile.username}</Text> : null}
            {game ? <Text variant="caption" tone="muted" align="center">{`Level ${game.level}, ${levelTitle} · ${tier} league`}</Text> : null}
            <Text variant="label" tone="accent" align="center" style={{ marginTop: space.xs }}>Edit profile</Text>
          </Pressable>
        </View>
      )}

      <ListGroup title="Progress">
        <ListRow label="Muscle map" detail="Your level for each muscle" onPress={() => router.push({ pathname: "/progress", params: { tab: "map" } })} />
        <ListRow label="Progress photos" detail="Private to you" onPress={() => router.push({ pathname: "/progress", params: { tab: "photos" } })} />
        {game ? <ListRow label={`Level ${game.level}, ${levelTitle}`} detail={HOW_TITLE} value={`${game.xp.toLocaleString("en-GB")} XP`} onPress={() => router.push({ pathname: "/how/[topic]", params: { topic: "xp" } })} /> : null}
        {game ? <ListRow icon={<LeagueBadge tier={tier} size={40} />} label={`${tier} league`} detail={HOW_TITLE} value={`${game.weekly_xp.toLocaleString("en-GB")} XP this week`} onPress={() => router.push({ pathname: "/how/[topic]", params: { topic: "leagues" } })} /> : null}
      </ListGroup>

      <ListGroup title="Settings">
        <ListRow icon={<SettingsIcon icon={User} />} label="Account" detail={email || "Email, password and your data"} onPress={() => router.push("/settings/account")} />
        <ListRow icon={<SettingsIcon icon={Palette} />} label="Appearance" value={THEME_LABEL[prefs.theme]} onPress={() => router.push("/settings/appearance")} />
        <ListRow icon={<SettingsIcon icon={Ruler} />} label="Units and formats" value={`${u.weight}, ${u.distance}`} onPress={() => router.push("/settings/units")} />
        <ListRow icon={<SettingsIcon icon={Dumbbell} />} label="Training" detail={advanced ? "Advanced mode on" : "Plan, rest and warm-ups"} onPress={() => router.push("/settings/training")} />
        <ListRow icon={<SettingsIcon icon={Utensils} />} label="Nutrition" detail="Targets and water" onPress={() => router.push("/settings/nutrition")} />
        <ListRow icon={<SettingsIcon icon={Bell} />} label="Notifications" value={`${notificationsOn} on`} onPress={() => router.push("/settings/notifications")} />
        <ListRow icon={<SettingsIcon icon={ShieldCheck} />} label="Privacy and safety" detail="Squad, messages, blocked, consent" onPress={() => router.push("/settings/privacy")} />
      </ListGroup>

      <ListGroup>
        <ListRow icon={<SettingsIcon icon={CircleHelp} />} label="Help and feedback" detail="Report a bug, ideas, contact us" onPress={() => router.push("/settings/help")} />
        <ListRow icon={<SettingsIcon icon={CreditCard} />} label="Subscription" detail="4Core Plus" onPress={() => router.push("/settings/subscription")} />
        <ListRow icon={<SettingsIcon icon={Info} />} label="About" detail="Version, terms and licences" onPress={() => router.push("/settings/about")} />
      </ListGroup>

      <ListGroup>
        <ListRow label="Sign out" destructive onPress={() => confirmSignOut(() => toast("Could not sign out. Try again.", "error"))} />
      </ListGroup>
    </Screen>
  );
}
