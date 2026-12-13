import { router } from "expo-router";
import { useState } from "react";
import { ChevronLeft } from "lucide-react-native";
import { levelFromXp } from "@4core/core/game";
import { HOW_TITLE } from "@4core/core/how-worked-out";
import { leagueNow } from "@4core/core/league-week";
import { LeagueBadge } from "@/components/league/LeagueBadge";
import { useGameState, useProfile } from "@/data/queries";
import { ProfileSkeleton } from "@/components/Skeletons";
import { useLastLeague } from "@/data/squad";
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
      <ListGroup>
        <ListRow label="Settings" detail="Account, appearance, units, notifications and more" onPress={() => router.push("/settings")} />
      </ListGroup>
    </Screen>
  );
}
