import { t } from "@/lib/i18n";
import { SUSPENDED_NOTE, WARNING_NOTE } from "@4core/core/moderation";
import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { MessagesSquare } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { HeaderActions } from "@/components/TabStack";
import { GroupsTab } from "@/components/squad/GroupsTab";
import { useChallenges } from "@/data/challenges";
import { useOneOnOnes } from "@/data/one-on-ones";
import { useUnreadBadge } from "@/data/chats";
import { useGroups } from "@/data/groups";
import { useSquadNotices } from "@/data/moderation";
import { useSettings } from "@/data/progress";
import { useGameState } from "@/data/queries";
import { useFeed, useLastLeague, useLeague, useSquadOn, useSquadPeople } from "@/data/squad";
import { FeedTab } from "@/components/squad/FeedTab";
import { FriendsTab } from "@/components/squad/FriendsTab";
import { LeagueTab } from "@/components/squad/LeagueTab";
import { SquadOff } from "@/components/squad/SquadOff";
import { useInboxSquadSection } from "@/lib/squad-section";
import { useOnePush } from "@/lib/use-one-push";
import { Button, Card, radius, Screen, SegmentedControl, space, useColours, Text } from "@/ui";
import { locale } from "@4core/core/i18n";
import { usePullRefresh } from "@/lib/pull-refresh";

type Segment = "feed" | "league" | "friends" | "groups";

export default function SquadScreen() {
  const [segment, setSegment] = useState<Segment>("feed");
  // A tapped push opens a section (friend requests, the league, groups and challenges).
  const opened = useLocalSearchParams<{ segment?: string }>().segment;
  useEffect(() => {
    if (opened === "feed" || opened === "league" || opened === "friends" || opened === "groups") setSegment(opened);
  }, [opened]);
  // With the notifications inbox on, the section comes from lib/squad-section.ts instead; with it off, this is null and
  // the state above works as it always has.
  const inbox = useInboxSquadSection(opened);
  const shown = inbox ? inbox.segment : segment;
  const settings = useSettings();
  const on = useSquadOn();
  const feed = useFeed();
  const league = useLeague();
  const lastLeague = useLastLeague();
  const people = useSquadPeople();
  const game = useGameState();
  const groups = useGroups();
  const challenges = useChallenges();
  const duels = useOneOnOnes();
  const notices = useSquadNotices();
  const requests = (people.data ?? []).filter((p) => p.relation === "incoming").length;
  const asked = (groups.data ?? []).filter((g) => g.role === "invited").length + (challenges.data ?? []).filter((x) => x.status === "invited").length + (duels.data ?? []).filter((x) => x.status === "invited" && !x.sent && x.expiresAt > Date.now()).length;

  const load = { settings: settings.refetch, feed: feed.refetch, league: league.refetch, lastLeague: lastLeague.refetch, people: people.refetch, game: game.refetch, groups: groups.refetch, challenges: challenges.refetch, duels: duels.refetch, notices: notices.refetch };
  const { feed: loadFeed, league: loadLeague, people: loadPeople, lastLeague: loadLast, game: loadGame, groups: loadGroups, challenges: loadChallenges, duels: loadDuels, notices: loadNotices } = load;
  // Friends post while this tab is in the background, so it looks again each time it opens.
  useFocusEffect(
    useCallback(() => {
      void loadFeed();
      void loadLeague();
      void loadLast();
      void loadPeople();
      // The league the member is in: it changes with the Monday reset, not only with their own logs.
      void loadGame();
      void loadGroups();
      void loadChallenges();
      void loadDuels();
      void loadNotices();
    }, [loadFeed, loadLeague, loadLast, loadPeople, loadGame, loadGroups, loadChallenges, loadDuels, loadNotices]),
  );

  // Pull to refresh: the spinner, its time limit and the one message if it fails (lib/pull-refresh.ts).
  const { refreshing, refresh } = usePullRefresh(() => Object.values(load).map((f) => f()), () => t("errors:tabs.squad.couldNotRefreshCheckYour"));

  return (
    <Screen nativeHeader logButton refreshing={refreshing} onRefresh={refresh}>
      <Stack.Screen options={{ headerRight: () => <HeaderActions>{on ? <ChatsButton /> : null}</HeaderActions> }} />
      {on === null ? null : !on ? <SquadOff /> : (
        <>
          <Notices />
          <SegmentedControl
            options={[{ value: "feed", label: t("screens:tabs.squad.feed") }, { value: "league", label: t("screens:tabs.squad.league") }, { value: "friends", label: requests ? t("screens:tabs.squad.friends", { requests }) : t("screens:tabs.squad.friends2") }, { value: "groups", label: asked ? t("screens:tabs.squad.groups", { asked }) : t("screens:tabs.squad.groups2") }]}
            value={shown}
            onChange={inbox ? inbox.pick : setSegment}
          />
          {shown === "feed" ? <FeedTab /> : shown === "league" ? <LeagueTab /> : shown === "friends" ? <FriendsTab /> : <GroupsTab />}
        </>
      )}
    </Screen>
  );
}

/** Chats, with the unread count, in the header. */
function ChatsButton() {
  const c = useColours();
  const badge = useUnreadBadge();
  const go = useOnePush();
  return (
    <Pressable onPress={() => go("/squad/chats")} accessibilityRole="button" accessibilityLabel={badge ? t("screens:tabs.squad.chatsUnread", { badge }) : t("screens:tabs.squad.chats")} hitSlop={6} style={({ pressed }) => ({ width: 36, height: 36, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
      {/* Two bubbles: conversations. The coach button beside it is one bubble with a question mark. */}
      <MessagesSquare size={22} color={c.text} />
      {badge ? (
        // White on dangerSolid reads in both modes. 12 pt at least, growing a little with the text size, and the badge
        // grows with it.
        <View style={{ position: "absolute", top: -2, end: -4, minWidth: 20, minHeight: 20, paddingHorizontal: 5, borderRadius: radius.pill, backgroundColor: c.dangerSolid, alignItems: "center", justifyContent: "center" }}>
          <Text variant="caption" maxFontSizeMultiplier={1.3} style={{ color: c.onDanger, fontSize: 12, lineHeight: 16 }}>{badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** A moderator’s warning, once, and a pause while it lasts. */
function Notices() {
  const c = useColours();
  const notices = useSquadNotices();
  const n = notices.data;
  if (!n || (!n.warningId && !n.suspendedUntil)) return null;
  const until = n.suspendedUntil ? new Intl.DateTimeFormat(locale(), { day: "numeric", month: "long", timeZone: "Europe/London" }).format(n.suspendedUntil) : null;
  return (
    <Card style={{ padding: space.lg, gap: space.sm, backgroundColor: c.dangerBg }}>
      {until ? <Text variant="bodyStrong">{SUSPENDED_NOTE(until)}</Text> : null}
      {n.warningId ? (
        <>
          <Text variant="heading">{WARNING_NOTE.title}</Text>
          <Text>{WARNING_NOTE.body}</Text>
          <Button label={t("screens:tabs.squad.gotIt")} variant="secondary" loading={notices.seen.isPending} onPress={() => notices.seen.mutate(n.warningId!)} />
        </>
      ) : null}
    </Card>
  );
}
