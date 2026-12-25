import { t } from "@/lib/i18n";
import { Trans } from "react-i18next";
import type { LeagueMember, MyLeague } from "@4core/api";
import { LEAGUE_TIERS, type LeagueTier, leagueTierName } from "@4core/core/game";
import { cutLines, freshResult, leagueEndsText, leagueNow, leagueResultText, placeText, sharedPlaces, spokenPlace, tierAfter, zoneAt, type LeagueZone, type Place } from "@4core/core/league-week";
import { router, useIsFocused } from "expo-router";
import { ArrowDown, ArrowUp, Share2, Trophy } from "lucide-react-native";
import { Pressable, useWindowDimensions, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import { HowLink } from "@/components/HowLink";
import { DOWN_COLOURS, LEAGUE_COLOURS } from "@/components/league/art";
import { LeagueBadge } from "@/components/league/LeagueBadge";
import { useSettings, useUpdateSettings } from "@/data/progress";
import { useGameState } from "@/data/queries";
import { useLastLeague, useLeague } from "@/data/squad";
import { leagueAloneLine } from "@4core/core/squad";
import { useReduceMotion } from "@/lib/motion";
import { Button, Card, EmptyState, radius, space, Text, useColours, useScheme, useToast } from "@/ui";
import { Avatar } from "./Avatar";
import { LeagueSkeleton } from "../Skeletons";
import { locale } from "@4core/core/i18n";

export function LeagueTab() {
  const c = useColours();
  const toast = useToast();
  const league = useLeague({ watch: useIsFocused() });
  const last = useLastLeague().data;
  const settings = useSettings().data;
  const update = useUpdateSettings();
  const game = useGameState().data;
  if (settings && !settings.leagues) {
    return <EmptyState icon={<Trophy size={40} color={c.accentText} />} title={t("screens:squad.leagueTab.leaguesAreOff")} body={t("screens:squad.leagueTab.turnThemOnToJoin")} action={{ label: t("screens:squad.leagueTab.turnOnLeagues"), onPress: () => update.mutate({ leagues: true }, { onError: () => toast(t("errors:squad.leagueTab.couldNotSaveCheckYour"), "error") }) }} />;
  }
  const now = Date.now();
  const mine = leagueNow({ gameTier: game?.league_tier ?? "Bronze", league: league.data, last, nowMs: now });
  const result = freshResult(last, now);
  const text = result ? leagueResultText(result) : null;
  return (
    <>
      {/* No badge until the league is known, so the wrong one never flashes. */}
      {game || mine.league ? <Header tier={mine.tier} league={mine.league} now={now} /> : null}
      {mine.league ? <Table league={mine.league} /> : league.isPending ? <LeagueSkeleton /> : league.isError ? (
        <EmptyState title={t("screens:squad.leagueTab.couldNotLoadYourLeague")} body={t("screens:squad.leagueTab.checkYourConnection")} action={{ label: t("screens:squad.leagueTab.tryAgain"), onPress: () => void league.refetch() }} />
      ) : (
        <EmptyState title={t("screens:squad.leagueTab.earnXpToJoinThis")} body={t("screens:squad.leagueTab.logAMealOrFinish")} />
      )}
      {text ? (
        <Card style={{ gap: space.xs, padding: space.lg }}>
          <Text variant="label" tone="muted">{t("screens:squad.leagueTab.lastWeek")}</Text>
          <Text variant="heading">{text.title}</Text>
          <Text tone="muted">{text.body}</Text>
          <Button label={t("screens:squad.leagueTab.share")} variant="secondary" icon={<Share2 size={18} color={c.text} />} onPress={() => router.push("/share/league")} style={{ marginTop: space.sm, alignSelf: "flex-start" }} />
        </Card>
      ) : null}
      <HowLink topic="leagues" centred />
    </>
  );
}

/** The league, its badge, how long is left and the member's place. */
function Header({ tier, league, now }: { tier: LeagueTier; league: MyLeague | null; now: number }) {
  const c = useColours();
  const look = LEAGUE_COLOURS[tier][useScheme()];
  const places = sharedPlaces(league?.members.map((m) => m.weeklyXp) ?? []);
  const me = league?.members.findIndex((m) => m.isMe) ?? -1;
  const place = me >= 0 ? places[me]! : null;
  return (
    <Card style={{ alignItems: "center", gap: space.sm, borderRadius: radius.hero, backgroundColor: look.soft }}>
      <LeagueBadge tier={tier} size={128} sheen />
      <Text variant="display" align="center" accessibilityRole="header">{t("screens:squad.leagueTab.league", { tier: leagueTierName(tier) })}</Text>
      {league ? <Text variant="label" align="center" style={{ color: look.text }}>{leagueEndsText(league.endsAt, now)}</Text> : null}
      {place && league && leagueAloneLine(league.size) ? (
        // Only the member so far: a place of “1 of 1” says nothing, so say how the league fills (leagueAloneLine in core).
        <View style={{ marginTop: space.xs, paddingHorizontal: space.xl, paddingVertical: space.sm, borderRadius: radius.pill, backgroundColor: c.surface }}>
          <Text tone="muted" align="center">{leagueAloneLine(league.size)}</Text>
        </View>
      ) : place && league ? (
        <View accessible accessibilityLabel={t("screens:squad.leagueTab.youReOf", { spokenPlace: spokenPlace(place).toLowerCase(), league: league.size })} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "center", columnGap: space.xs, marginTop: space.xs, paddingHorizontal: space.xl, paddingVertical: space.sm, borderRadius: radius.pill, backgroundColor: c.surface }}>
          {/* One line of text, so the spaces grow with the text size. */}
          <Text tone="muted" align="center">
            <Trans i18nKey="screens:squad.leagueTab.yourPlaceOf" values={{ place: placeText(place), size: league.size }} components={{ b: <Text variant="heading" /> }} />
          </Text>
        </View>
      ) : null}
    </Card>
  );
}

function Table({ league }: { league: MyLeague }) {
  const scheme = useScheme();
  const still = useReduceMotion();
  const lines = cutLines(league.size, league.tier);
  const zones = league.members.map((m) => zoneAt(m, league.size, league.startsAt, league.tier));
  const places = sharedPlaces(league.members.map((m) => m.weeklyXp));
  const next = tierAfter(league.tier, "up");
  const up = LEAGUE_COLOURS[next][scheme];
  const down = DOWN_COLOURS[scheme];
  const firstDown = zones.indexOf("down");
  // With nobody on the way up yet the line still says what is there to win.
  const lastUp = zones.lastIndexOf("up");
  const move = still ? {} : { layout: LinearTransition.duration(450) };
  // One flat list, so a row slides from one zone to another rather than leaving and coming back.
  return (
    <Card style={{ padding: 0, gap: 0, overflow: "hidden" }}>
      {lines.up ? (
        <Animated.View key="up" {...move}>
          <ZoneLine up text={lines.up} colour={up.text} ground={up.soft} tier={league.tier === LEAGUE_TIERS.at(-1) ? null : next} />
        </Animated.View>
      ) : null}
      {league.members.flatMap((m, i) => [
        i === firstDown && lines.down ? <Animated.View key="down" {...move}><ZoneLine text={lines.down} colour={down.text} ground={down.soft} tier={tierAfter(league.tier, "down")} /></Animated.View> : null,
        <Animated.View key={m.key} {...move} style={{ zIndex: m.isMe ? 1 : 0 }}>
          <Row m={m} place={places[i]!} zone={zones[i]!} ground={zones[i] === "up" ? up.soft : zones[i] === "down" ? down.soft : null} colour={zones[i] === "up" ? up.text : zones[i] === "down" ? down.text : null} last={i === lastUp} />
        </Animated.View>,
      ])}
    </Card>
  );
}

function ZoneLine({ text, colour, ground, tier, up = false }: { text: string; colour: string; ground: string; tier: LeagueTier | null; up?: boolean }) {
  const Arrow = up ? ArrowUp : ArrowDown;
  return (
    <View accessible accessibilityLabel={tier ? t("screens:squad.leagueTab.to", { text, tier: leagueTierName(tier) }) : text} style={{ flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.md, backgroundColor: ground, borderTopWidth: up ? 0 : 2, borderTopColor: colour }}>
      <Arrow size={18} strokeWidth={2.5} color={colour} />
      <Text variant="label" style={{ color: colour, flex: 1 }}>{text}</Text>
      {tier ? <LeagueBadge tier={tier} size={26} /> : null}
    </View>
  );
}

function Row({ m, place, zone, ground, colour, last }: { m: LeagueMember; place: Place; zone: LeagueZone; ground: string | null; colour: string | null; /** The last one going up: the line is under them. */ last: boolean }) {
  const c = useColours();
  const large = useWindowDimensions().fontScale >= 1.35;
  const known = m.firstName ?? m.username;
  const name = m.isMe ? t("common:people.you") : (known ?? t("common:people.member"));
  const open = m.isFriend && m.userId ? m.userId : null;
  const xp = <Text variant="data">{t("screens:squad.leagueTab.xp", { weeklyXp: m.weeklyXp.toLocaleString(locale()) })}</Text>;
  return (
    <Pressable
      onPress={open ? () => router.push({ pathname: "/squad/member/[id]", params: { id: open } }) : undefined}
      // No disabled prop: a row that opens nothing is plain text, not a dimmed button.
      accessible
      accessibilityRole={open ? "button" : "text"}
      accessibilityLabel={(zone === "up" ? t("screens:squad.leagueTab.xp2MovingUp", { spokenPlace: spokenPlace(place), name, weeklyXp: m.weeklyXp }) : zone === "down" ? t("screens:squad.leagueTab.xp2MovingDown", { spokenPlace: spokenPlace(place), name, weeklyXp: m.weeklyXp }) : t("screens:squad.leagueTab.xp2None", { spokenPlace: spokenPlace(place), name, weeklyXp: m.weeklyXp }))}
      style={({ pressed }) => ({ backgroundColor: ground ?? c.surface, borderBottomWidth: last && colour ? 2 : 0, borderBottomColor: colour ?? "transparent", paddingHorizontal: space.sm, paddingVertical: space.xxs, opacity: pressed && open ? 0.7 : 1 })}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 52, paddingHorizontal: space.sm, paddingVertical: space.xs, borderRadius: radius.inner, borderWidth: 2, borderColor: m.isMe ? c.accentText : "transparent", backgroundColor: m.isMe ? c.surface : "transparent" }}>
        <Text variant="data" align="center" numberOfLines={1} style={{ minWidth: large ? 52 : 34, color: colour ?? c.textMuted }}>{placeText(place)}</Text>
        <Avatar name={known} username={m.username} path={m.avatarPath} size={36} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="bodyStrong" tone={known || m.isMe ? "default" : "muted"} numberOfLines={large ? 2 : 1}>{name}</Text>
          {large ? xp : null}
        </View>
        {large ? null : xp}
      </View>
    </Pressable>
  );
}
