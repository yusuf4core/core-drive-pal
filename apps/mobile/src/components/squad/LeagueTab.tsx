import type { LeagueMember, MyLeague } from "@4core/api";
import { isoWeekKey, LEAGUE_TIERS } from "@4core/core/game";
import { leagueCuts, leagueEndsText, leagueResultText, ordinal, tierAfter, zoneAt } from "@4core/core/league-week";
import { ukDate } from "@4core/core/time-zones";
import { router } from "expo-router";
import { ChevronDown, ChevronUp, Trophy } from "lucide-react-native";
import { Fragment } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
import { HowLink } from "@/components/HowLink";
import { useSettings, useUpdateSettings } from "@/data/progress";
import { useGameState } from "@/data/queries";
import { useLastLeague, useLeague } from "@/data/squad";
import { Card, EmptyState, radius, space, Text, useColours, useToast } from "@/ui";
import { Avatar } from "./Avatar";

const WEEK = 7 * 86_400_000;

export function LeagueTab() {
  const c = useColours();
  const toast = useToast();
  const league = useLeague();
  const last = useLastLeague().data;
  const settings = useSettings().data;
  const update = useUpdateSettings();
  const tier = useGameState().data?.league_tier ?? "Bronze";
  if (settings && !settings.leagues) {
    return <EmptyState icon={<Trophy size={40} color={c.accentText} />} title="Leagues are off" body="Turn them on to join a weekly league with members at your level." action={{ label: "Turn on leagues", onPress: () => update.mutate({ leagues: true }, { onError: () => toast("Could not save. Check your connection.", "error") }) }} />;
  }
  // Last week's result, for this week only.
  const result = last && last.weekKey === isoWeekKey(ukDate(Date.now() - WEEK)) ? leagueResultText(last) : null;
  return (
    <>
      {result ? (
        <Card style={{ backgroundColor: c.accentSoft, gap: space.xs, padding: space.lg }}>
          <Text variant="label" tone="accent">Last week</Text>
          <Text variant="heading">{result.title}</Text>
          <Text>{result.body}</Text>
        </Card>
      ) : null}
      {league.data ? <Table league={league.data} /> : league.isPending ? null : league.isError ? (
        <EmptyState title="Could not load your league" body="Check your connection." action={{ label: "Try again", onPress: () => void league.refetch() }} />
      ) : (
        <EmptyState icon={<Trophy size={40} color={c.accentText} />} title={`${tier} league`} body="Earn XP and you’ll join this week’s league. It starts again every Monday." />
      )}
      <HowLink topic="leagues" centred />
    </>
  );
}

function Table({ league }: { league: MyLeague }) {
  const c = useColours();
  const me = league.members.find((m) => m.isMe);
  const cuts = leagueCuts(league.size);
  const zones = league.members.map((m) => zoneAt(m, league.size, league.startsAt, league.tier));
  const upTo = league.tier !== LEAGUE_TIERS.at(-1) && cuts.up > 0 ? cuts.up : 0;
  const firstDown = zones.indexOf("down");
  return (
    <Card style={{ padding: space.lg, gap: space.sm }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: space.md }}>
        <Text variant="title">{league.tier} league</Text>
        <Text variant="label" tone="muted">{leagueEndsText(league.endsAt, Date.now())}</Text>
      </View>
      {me ? <Text tone="muted">You’re {ordinal(me.rank)} of {league.size}.</Text> : null}
      {upTo ? <ZoneLine up text={upTo === 1 ? `1st moves up to ${tierAfter(league.tier, "up")}` : `Top ${upTo} move up to ${tierAfter(league.tier, "up")}`} /> : null}
      {league.members.map((m, i) => (
        <Fragment key={m.key}>
          {i > 0 && upTo > 0 && m.rank > upTo && league.members[i - 1]!.rank <= upTo ? <View style={{ height: 2, borderRadius: 1, backgroundColor: c.accentText, marginVertical: space.xs }} /> : null}
          {i === firstDown ? <ZoneLine text={`${cuts.down === 1 ? "Last place moves" : `Bottom ${cuts.down} move`} down to ${tierAfter(league.tier, "down")}`} /> : null}
          <Row m={m} zone={zones[i]!} />
        </Fragment>
      ))}
    </Card>
  );
}

function ZoneLine({ text, up = false }: { text: string; up?: boolean }) {
  const c = useColours();
  const colour = up ? c.accentText : c.warn;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs, paddingTop: space.xs }}>
      {up ? <ChevronUp size={16} color={colour} /> : <ChevronDown size={16} color={colour} />}
      <Text variant="label" style={{ color: colour, flexShrink: 1 }}>{text}</Text>
    </View>
  );
}

function Row({ m, zone }: { m: LeagueMember; zone: "up" | "stay" | "down" }) {
  const c = useColours();
  const large = useWindowDimensions().fontScale >= 1.35;
  const name = m.isMe ? "You" : (m.firstName ?? "Member");
  const open = m.isFriend && m.userId ? m.userId : null;
  const xp = <Text variant="data">{m.weeklyXp.toLocaleString("en-GB")} XP</Text>;
  return (
    <Pressable
      onPress={open ? () => router.push({ pathname: "/squad/member/[id]", params: { id: open } }) : undefined}
      disabled={!open}
      accessible
      accessibilityRole={open ? "button" : undefined}
      accessibilityLabel={`${m.rank}. ${name}, ${m.weeklyXp} XP${zone === "up" ? ", moving up" : zone === "down" ? ", moving down" : ""}`}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 52, paddingHorizontal: space.sm, paddingVertical: space.xs, borderRadius: radius.inner, backgroundColor: m.isMe ? c.accentSoft : pressed ? c.pressed : "transparent" })}
    >
      <Text variant="data" align="center" style={{ minWidth: 24, color: zone === "up" ? c.accentText : zone === "down" ? c.warn : c.textMuted }}>{m.rank}</Text>
      <Avatar name={m.firstName} path={m.avatarPath} size={36} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="bodyStrong" tone={m.firstName || m.isMe ? "default" : "muted"} numberOfLines={large ? 2 : 1}>{name}</Text>
        {large ? xp : null}
      </View>
      {large ? null : xp}
    </Pressable>
  );
}
