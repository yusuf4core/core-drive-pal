import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { useSettings } from "@/data/progress";
import { useFeed, useLastLeague, useLeague, useSquadOn, useSquadPeople } from "@/data/squad";
import { FeedTab } from "@/components/squad/FeedTab";
import { FriendsTab } from "@/components/squad/FriendsTab";
import { LeagueTab } from "@/components/squad/LeagueTab";
import { SquadOff } from "@/components/squad/SquadOff";
import { Screen, SegmentedControl, useToast } from "@/ui";

type Segment = "feed" | "league" | "friends";

export default function SquadScreen() {
  const toast = useToast();
  const [segment, setSegment] = useState<Segment>("feed");
  const [refreshing, setRefreshing] = useState(false);
  const settings = useSettings();
  const on = useSquadOn();
  const feed = useFeed();
  const league = useLeague();
  const lastLeague = useLastLeague();
  const people = useSquadPeople();
  const requests = (people.data ?? []).filter((p) => p.relation === "incoming").length;

  const load = { settings: settings.refetch, feed: feed.refetch, league: league.refetch, lastLeague: lastLeague.refetch, people: people.refetch };
  const { feed: loadFeed, league: loadLeague, people: loadPeople, lastLeague: loadLast } = load;
  // Friends post while this tab is in the background, so it looks again each time it opens.
  useFocusEffect(
    useCallback(() => {
      void loadFeed();
      void loadLeague();
      void loadLast();
      void loadPeople();
    }, [loadFeed, loadLeague, loadLast, loadPeople]),
  );

  const refresh = async () => {
    setRefreshing(true);
    const results = await Promise.all(Object.values(load).map((f) => f()));
    setRefreshing(false);
    if (results.some((r) => r.isError)) toast("Could not refresh. Check your connection.", "error");
  };

  return (
    <Screen nativeHeader refreshing={refreshing} onRefresh={refresh}>
      {on === null ? null : !on ? <SquadOff /> : (
        <>
          <SegmentedControl options={[{ value: "feed", label: "Feed" }, { value: "league", label: "League" }, { value: "friends", label: requests ? `Friends (${requests})` : "Friends" }]} value={segment} onChange={setSegment} />
          {segment === "feed" ? <FeedTab /> : segment === "league" ? <LeagueTab /> : <FriendsTab />}
        </>
      )}
    </Screen>
  );
}
