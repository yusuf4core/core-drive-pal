// The intervals timer once it is done or finished early: rounds done, hard work and total time, heart rate zones when
// there are any, and Save, which goes through Log a session exactly as the plain session timer does (so XP, streaks
// and the plan's day count it the same way).
import { t } from "@/lib/i18n";
import { formatClock } from "@4core/core/workout-session";
import { finishBody, type IntervalSummary, type ZoneRow } from "@4core/core/intervals";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ZonesCard } from "@/components/intervals/ZonesCard";
import { Button, radius, space, Text, useColours } from "@/ui";
import { spokenDuration } from "@4core/core/run-cues";

export function IntervalsFinish({ summary, zones, zonesFromAge = false, planTitle = null, planToday = false, logsAs = null, onSave, onClose }: {
  summary: IntervalSummary;
  /** The planned session it counts for, when there is one: the body says so. */
  planTitle?: string | null;
  /** Whether that planned session is today's (isTodaysPlanDay in core): only then is it called today's. */
  planToday?: boolean;
  /** The line when the minutes saved will be more than the timer counted (the shortest session logged). */
  logsAs?: string | null;
  zones: ZoneRow[] | null;
  /** True only when 4Core worked the zones out from the member's age. */
  zonesFromAge?: boolean;
  onSave: () => void;
  onClose: () => void;
}) {
  const c = useColours();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.lg }}>
        <View style={{ gap: space.xs }}>
          <Text variant="title">{t("intervals:finish.heading", { count: summary.roundsDone })}</Text>
          <Text tone="muted">{finishBody(planTitle, planToday)}</Text>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>
          {/* The heading already says the rounds: the tile shows only when some were not done. */}
          {summary.roundsDone < summary.rounds ? <Stat label={t("intervals:finish.rounds")} value={t("intervals:finish.roundsValue", { done: summary.roundsDone, rounds: summary.rounds })} /> : null}
          <Stat label={t("intervals:finish.work")} value={formatClock(summary.workSec)} spoken={spokenDuration(summary.workSec)} />
          <Stat label={t("intervals:finish.total")} value={formatClock(summary.totalSec)} spoken={spokenDuration(summary.totalSec)} />
        </View>
        <View style={{ gap: space.xxs }}>
          <Text variant="caption" tone="muted">{t("intervals:finish.totalNote")}</Text>
          {logsAs ? <Text variant="caption" tone="muted">{logsAs}</Text> : null}
        </View>
        {zones ? <ZonesCard rows={zones} fromAge={zonesFromAge} /> : null}
      </ScrollView>
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: Math.max(insets.bottom, space.lg), gap: space.sm, borderTopWidth: 1, borderTopColor: c.border }}>
        <Button label={t("intervals:finish.save")} onPress={onSave} />
        <Button label={t("intervals:finish.close")} variant="ghost" onPress={onClose} />
      </View>
    </View>
  );
}

function Stat({ label, value, spoken }: { label: string; value: string; spoken?: string }) {
  const c = useColours();
  return (
    <View accessible accessibilityLabel={`${label}: ${spoken ?? value}`} style={{ flexGrow: 1, flexBasis: "40%", backgroundColor: c.surface, borderRadius: radius.inner, padding: space.md, gap: space.xxs }}>
      <Text variant="caption" tone="muted">{label}</Text>
      <Text variant="title">{value}</Text>
    </View>
  );
}
