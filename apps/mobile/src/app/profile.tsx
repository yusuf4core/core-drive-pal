import { signOutOfProviders } from "@/lib/social-sign-in";
import { router } from "expo-router";
import { useState } from "react";
import { ChevronLeft } from "lucide-react-native";
import { levelFromXp } from "@4core/core/game";
import { HOW_TITLE } from "@4core/core/how-worked-out";
import { LOG_BUTTON_SIDE_LABEL } from "@4core/core/display";
import { leagueNow } from "@4core/core/league-week";
import { LeagueBadge } from "@/components/league/LeagueBadge";
import { useGameState, useProfile } from "@/data/queries";
import { ProfileSkeleton } from "@/components/Skeletons";
import { useLastLeague } from "@/data/squad";
import { useAdvancedMode } from "@/lib/advanced-mode";
import { useDisplay } from "@/lib/display";
import { db } from "@/lib/supabase";
import { Header, IconButton, ListGroup, ListRow, Screen, useColours, useToast } from "@/ui";

export default function ProfileScreen() {
  const c = useColours();
  const toast = useToast();
  const profileQuery = useProfile();
  const gameQuery = useGameState();
  const profile = profileQuery.data;
  const game = gameQuery.data;
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    const results = await Promise.all([profileQuery.refetch(), gameQuery.refetch()]);
    setRefreshing(false);
    if (results.some((r) => r.isError)) toast("Could not refresh. Check your connection.", "error");
  };
  const last = useLastLeague().data;
  const tier = leagueNow({ gameTier: game?.league_tier ?? "Bronze", league: null, last, nowMs: Date.now() }).tier;
  const level = levelFromXp(game?.xp ?? 0).title;
  const { logButtonSide } = useDisplay();
  const advanced = useAdvancedMode();

  const signOut = async () => {
    await signOutOfProviders();
    const { error } = await db.auth.signOut();
    if (error) toast("Could not sign out. Try again.", "error");
  };

  return (
    <Screen header={<Header title="Profile" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />} refreshing={refreshing} onRefresh={refresh}>
      {!profile ? <ProfileSkeleton /> : null}
      {profile ? <ListGroup title="Account">
        <ListRow label="Name" value={profile?.first_name ?? ""} />
        <ListRow label="Username" value={profile?.username ? `@${profile.username}` : "Not set"} />
      </ListGroup> : null}
      {game ? (
        <ListGroup title="Level and league">
          <ListRow label={`Level ${game.level}, ${level}`} detail={HOW_TITLE} value={`${game.xp.toLocaleString("en-GB")} XP`} onPress={() => router.push({ pathname: "/how/[topic]", params: { topic: "xp" } })} />
          <ListRow icon={<LeagueBadge tier={tier} size={40} />} label={`${tier} league`} detail={HOW_TITLE} value={`${game.weekly_xp.toLocaleString("en-GB")} XP this week`} onPress={() => router.push({ pathname: "/how/[topic]", params: { topic: "leagues" } })} />
        </ListGroup>
      ) : null}
      <ListGroup title="Progress">
        <ListRow label="Muscle map" detail="Your level for each muscle" onPress={() => router.push({ pathname: "/progress", params: { tab: "map" } })} />
        <ListRow label="Progress photos" detail="Private to you" onPress={() => router.push({ pathname: "/progress", params: { tab: "photos" } })} />
      </ListGroup>
      <ListGroup title="Settings">
        <ListRow label="Display and sound" detail={`Log button on the ${LOG_BUTTON_SIDE_LABEL[logButtonSide].toLowerCase()}`} onPress={() => router.push("/settings/display")} />
        <ListRow label="Training" detail={advanced ? "Advanced mode on" : "Advanced mode off"} onPress={() => router.push("/settings/training")} />
        <ListRow label="Your body" detail="How it usually responds" onPress={() => router.push("/settings/body")} />
        <ListRow label="Connected apps" detail="Strava, Google Health" onPress={() => router.push("/settings/connected")} />
        <ListRow label="Squad" detail="Friends, posts and leagues" onPress={() => router.push("/settings/squad")} />
        <ListRow label="Progress" detail="Body diagram, photos and reminders" onPress={() => router.push("/settings/progress")} />
        <ListRow label="Privacy" detail="Export my data" onPress={() => router.push("/settings/privacy")} />
        <ListRow label="Account" detail="Delete account" onPress={() => router.push("/settings/account")} />
      </ListGroup>
      <ListGroup>
        <ListRow label="Sign out" destructive onPress={signOut} />
      </ListGroup>
    </Screen>
  );
}
