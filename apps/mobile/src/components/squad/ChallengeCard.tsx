import { t } from "@/lib/i18n";
import { memberMessage, type ChallengeSummary } from "@4core/api";
import { challengeById, challengeStatus, challengeTable, challengeTimeLeft, progressLabel } from "@4core/core/challenges";
import { ukDate } from "@4core/core/time-zones";
import { Check } from "lucide-react-native";
import { View } from "react-native";
import { useChallengeActions } from "@/data/challenges";
import { Button, Card, radius, space, Text, useColours, useToast } from "@/ui";
import { Avatar } from "./Avatar";

/** A bar from 0 to the target. */
export function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  const c = useColours();
  const share = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max, now: value }} style={{ height: 10, borderRadius: radius.pill, backgroundColor: c.surface2, overflow: "hidden" }}>
      <View style={{ width: `${share * 100}%`, height: "100%", borderRadius: radius.pill, backgroundColor: share >= 1 ? c.success : c.accentMark }} />
    </View>
  );
}

/** A challenge: what counts, time left, the member's own bar, and everyone else's. */
export function ChallengeCard({ challenge: x, compact = false }: { challenge: ChallengeSummary; compact?: boolean }) {
  const c = useColours();
  const toast = useToast();
  const { join, leave } = useChallengeActions();
  const rule = challengeById(x.challenge);
  if (!rule) return null;
  const today = ukDate(Date.now());
  const ended = challengeStatus(x.startsOn, today) === "ended";
  const people = challengeTable(x.people);
  const failed = (e: Error) => toast(memberMessage(e), "error");
  const done = (r: { ok: boolean; reason?: string }, ok: string) => (r.ok ? toast(ok) : toast(r.reason ?? t("errors:squad.challengeCard.thatDidnTWork"), "error"));
  return (
    <Card style={{ padding: space.lg, gap: space.md }}>
      <View style={{ gap: 2 }}>
        <Text variant="heading">{rule.title}</Text>
        <Text variant="caption" tone="muted">{[x.groupName ?? t("screens:squad.challengeCard.withFriends"), challengeTimeLeft(x.startsOn, today)].join(" · ")}</Text>
      </View>
      {x.status === "joined" ? (
        <View style={{ gap: space.xs }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
            {x.finishedAt ? <Check size={16} color={c.accentText} /> : null}
            <Text variant="label">{x.finishedAt ? t("screens:squad.challengeCard.done20Xp") : progressLabel(rule, x.progress)}</Text>
          </View>
          <ProgressBar value={x.progress} max={rule.target} label={t("screens:squad.challengeCard.you", { progressLabel: progressLabel(rule, x.progress) })} />
        </View>
      ) : (
        <Text tone="muted">{rule.how}</Text>
      )}
      {!compact && people.filter((p) => !p.me).length ? (
        <View style={{ gap: space.sm }}>
          {people.filter((p) => !p.me).slice(0, 6).map((p) => (
            <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
              <Avatar name={p.firstName} path={p.avatarPath} size={28} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text variant="caption">{p.finishedAt ? t("screens:squad.challengeCard.done", { name: p.firstName }) : p.firstName}</Text>
                <ProgressBar value={p.progress} max={rule.target} label={`${p.firstName}: ${progressLabel(rule, p.progress)}`} />
              </View>
            </View>
          ))}
        </View>
      ) : null}
      {x.status !== "joined" && !ended ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          <Button label={t("screens:squad.challengeCard.join")} style={{ flexGrow: 1 }} loading={join.isPending} onPress={() => join.mutate(x.id, { onSuccess: (r) => done(r, t("screens:squad.challengeCard.youReInProgressCounts")), onError: failed })} />
          {x.status === "invited" ? <Button label={t("screens:squad.challengeCard.notThisTime")} variant="secondary" style={{ flexGrow: 1 }} disabled={leave.isPending} onPress={() => leave.mutate(x.id, { onError: failed })} /> : null}
        </View>
      ) : null}
    </Card>
  );
}
