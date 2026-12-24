import { t } from "@/lib/i18n";
import type { OneOnOne } from "@4core/api";
import { awardLine, headToHead, headToHeadLayout, inviteTimeLeft, oneOnOneMetric, oneOnOneStage, oneOnOneTimeLeft, resultTitle, type OneOnOneStage } from "@4core/core/one-on-one";
import { ukDate } from "@4core/core/time-zones";
import { router } from "expo-router";
import { ArrowUp, Share2, Swords, Trophy } from "lucide-react-native";
import { useWindowDimensions, View } from "react-native";
import { useOneOnOneActions } from "@/data/one-on-ones";
import { usePlayFairFirst } from "@/data/play-fair";
import { Button, Card, radius, space, Text, useColours, useToast } from "@/ui";
import { Avatar } from "./Avatar";
import { locale } from "@4core/core/i18n";

/**
 * A 1v1 on the Challenges list. An invite (to answer, or waiting on the friend), the live head-to-head (both names, both
 * scores, days left), or the result with what it earned and a Share button. Only the two counts are shown.
 */
export function OneOnOneCard({ item: x }: { item: OneOnOne }) {
  const c = useColours();
  const toast = useToast();
  const { answer, cancel } = useOneOnOneActions();
  const playFairFirst = usePlayFairFirst();
  const metric = oneOnOneMetric(x.metric);
  if (!metric) return null;
  const now = Date.now();
  const stage = oneOnOneStage({ status: x.status, createdAt: x.createdAt, startsOn: x.startsOn }, now, ukDate(now));
  const failed = () => toast(t("errors:squad.oneOnOneCard.thatDidnTWorkCheck"), "error");

  if (stage === "invited") {
    const busy = answer.isPending || cancel.isPending;
    return (
      <Card style={{ padding: space.lg, gap: space.md }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <Avatar name={x.them.firstName} path={x.them.avatarPath} size={44} />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text variant="bodyStrong">{x.sent ? t("screens:squad.oneOnOneCard.youChallenged", { firstName: x.them.firstName }) : t("screens:squad.oneOnOneCard.challengedYou", { firstName: x.them.firstName })}</Text>
            <Text variant="caption" tone="muted">{t("screens:squad.oneOnOneCard.n1v17Days", { title: metric.title })}</Text>
          </View>
        </View>
        <Text tone="muted">{x.sent ? t("screens:squad.oneOnOneCard.itStartsWhenTheyAccept", { how: metric.how }) : t("screens:squad.oneOnOneCard.itStartsWhenYouAccept", { how: metric.how })}</Text>
        <Text variant="caption" tone="muted">{inviteTimeLeft(x.createdAt, now)}</Text>
        {x.sent ? (
          <Button label={t("screens:squad.oneOnOneCard.takeItBack")} variant="secondary" disabled={busy} onPress={() => cancel.mutate(x.id, { onSuccess: () => toast(t("screens:squad.oneOnOneCard.inviteTakenBack")), onError: failed })} />
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            <Button label={t("screens:squad.oneOnOneCard.accept")} style={{ flexGrow: 1 }} loading={answer.isPending && answer.variables?.accept === true} disabled={busy}
              onPress={() => playFairFirst("one-on-one", () => answer.mutate({ id: x.id, accept: true }, { onSuccess: (r) => (r.ok ? toast(r.status === "live" ? t("screens:squad.oneOnOneCard.youReOn7Days") : t("screens:squad.oneOnOneCard.thisInviteHasExpired"), r.status === "live" ? "default" : "error") : toast(r.reason, "error")), onError: failed }))} />
            <Button label={t("screens:squad.oneOnOneCard.notThisTime")} variant="secondary" style={{ flexGrow: 1 }} disabled={busy}
              onPress={() => answer.mutate({ id: x.id, accept: false }, { onError: failed })} />
          </View>
        )}
      </Card>
    );
  }

  if (stage === "settled" && x.outcome) {
    return (
      <Card style={{ padding: space.lg, gap: space.md }}>
        <View style={{ gap: 2 }}>
          <Text variant="caption" tone="muted">{t("screens:squad.oneOnOneCard.n1v1Result", { title: metric.title })}</Text>
          <Text variant="title" accessibilityRole="header">{resultTitle(x.outcome, x.them.firstName)}</Text>
        </View>
        <HeadToHead item={x} stage={stage} />
        <Text variant="label" tone={x.outcome === "win" ? "accent" : "default"}>{awardLine(x.outcome, x.myScore)}</Text>
        {x.outcome === "loss" ? <Text variant="caption" tone="muted">{t("screens:squad.oneOnOneCard.losingNeverTakesAwayXp")}</Text> : null}
        <Button label={t("screens:squad.oneOnOneCard.share")} variant="secondary" icon={<Share2 size={18} color={c.text} />} onPress={() => router.push({ pathname: "/share/one-on-one", params: { id: x.id } })} />
      </Card>
    );
  }

  // Live, or past its 7 days and waiting for late logs.
  return (
    <Card style={{ padding: space.lg, gap: space.md }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <Swords size={18} color={c.accentText} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="heading">1v1 · {metric.title}</Text>
          <Text variant="caption" tone="muted">{oneOnOneTimeLeft(stage, x.startsOn, ukDate(now))}</Text>
        </View>
      </View>
      <HeadToHead item={x} stage={stage} />
      <Text variant="caption" tone="muted">{metric.how}</Text>
    </Card>
  );
}

/**
 * Both names and both scores, side by side. While it runs the leader is marked "Ahead"; once settled the winner is
 * marked "Won" (`headToHead` in core). Stacked at accessibility text sizes (`headToHeadLayout`).
 *
 * The layout follows the text size while the screen is open: every flex value is set in both layouts, so going from
 * stacked back to side by side leaves no stale basis, and each tile is keyed by the text size, so a score fitted to its
 * width measures again. Nothing has a fixed height.
 */
function HeadToHead({ item: x, stage }: { item: OneOnOne; stage: OneOnOneStage }) {
  const c = useColours();
  const { stacked, icon, fit } = headToHeadLayout(useWindowDimensions().fontScale);
  const shown = headToHead(stage, x.metric, x.myScore, x.theirScore, x.them.firstName);
  const sides = [
    { key: "me", name: t("screens:squad.oneOnOneCard.you"), path: null as string | null, score: x.myScore, mark: shown.me },
    { key: "them", name: x.them.firstName, path: x.them.avatarPath, score: x.theirScore, mark: shown.them },
  ];
  return (
    <View accessible accessibilityLabel={shown.spoken} style={{ flexDirection: stacked ? "column" : "row", gap: space.sm }}>
      {sides.map((s) => (
        <View key={`${s.key}-${fit}`} style={{ flexGrow: stacked ? 0 : 1, flexShrink: stacked ? 0 : 1, flexBasis: stacked ? "auto" : 0, minWidth: 0, backgroundColor: c.surface2, borderRadius: radius.inner, padding: space.md, gap: space.xs, alignItems: "center", borderWidth: 2, borderColor: s.mark ? c.accentMark : c.surface2 }}>
          {s.key === "them" ? <Avatar name={s.name} path={s.path} size={32} /> : <MeDot />}
          <Text variant="label" tone={s.mark ? "accent" : "muted"} numberOfLines={1}>{s.name}</Text>
          <Text variant="display" style={{ fontVariant: ["tabular-nums"] }} numberOfLines={1} adjustsFontSizeToFit>{s.score.toLocaleString(locale())}</Text>
          {/* The mark in words too, not only by the border. Side by side the line is always there (hidden when
              unmarked), so the card keeps its height when the lead changes; stacked, an unmarked tile has no gap. */}
          {s.mark || !stacked ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4, opacity: s.mark ? 1 : 0 }}>
              {s.mark === "won" ? <Trophy size={icon} color={c.accentText} /> : <ArrowUp size={icon} color={c.accentText} />}
              <Text variant="caption" tone="accent">{shown.caption}</Text>
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

function MeDot() {
  const c = useColours();
  // At least 32 pt round, and wider or taller if "Me" ever needs it.
  return <View style={{ minWidth: 32, minHeight: 32, paddingHorizontal: space.xs, borderRadius: radius.pill, backgroundColor: c.accent, alignItems: "center", justifyContent: "center" }}><Text variant="label" tone="onAccent" maxFontSizeMultiplier={1.2}>{t("screens:squad.oneOnOneCard.me")}</Text></View>;
}
