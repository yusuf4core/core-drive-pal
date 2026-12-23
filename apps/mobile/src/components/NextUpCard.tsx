import { t } from "@/lib/i18n";
import { logButtonRowInset } from "@4core/core/display";
import { nextUpLine, nextUpWhenLabel, type NextUp, sessionSummary } from "@4core/core/next-up";
import { isOwnDay } from "@4core/core/own-sessions";
import { router } from "expo-router";
import { Dumbbell, Footprints, Timer } from "lucide-react-native";
import { View } from "react-native";
import { useDisplay } from "@/lib/display";
import { useProfile } from "@/data/queries";
import { localDateKey } from "@4core/core/data";
import { Card, ChevronRight, Chip, space, Text, useColours } from "@/ui";

export function NextUpCard({ next, planName }: { next: NextUp | null; planName: string | null }) {
  const c = useColours();
  const { logButtonSide } = useDisplay();
  const created = useProfile().data?.created_at;
  const joinedOn = created ? localDateKey(new Date(created)) : null;

  if (!planName || !next) {
    return (
      <Card onPress={() => router.push("/train")} accessibilityLabel={t("screens:components.nextUpCard.buildYourPlan")}>
        <Text variant="label" tone="muted">{t("screens:components.nextUpCard.nextUp")}</Text>
        <Text variant="heading">{t("screens:components.nextUpCard.noPlanYet")}</Text>
        <Text tone="muted">{t("screens:components.nextUpCard.buildYourPlanInTrain")}</Text>
      </Card>
    );
  }

  const summary = sessionSummary(next.day);
  // Screen and card padding already keep the row this far from the edge.
  const rowInset = logButtonRowInset(logButtonSide, space.lg + space.xl);
  const Icon = isOwnDay(next.day) ? Timer : summary.kind === "cardio" ? Footprints : Dumbbell;
  return (
    <Card onPress={() => router.push({ pathname: "/session/[dayId]", params: { dayId: next.day.id } })} accessibilityLabel={t("screens:components.nextUpCard.nextUp2", { when: nextUpWhenLabel(next.when), title: next.day.title })}>
      {/* The + button floats over the card's corner, so this row keeps clear of it on the button's side. */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingStart: rowInset.left, paddingEnd: rowInset.right }}>
        <Text variant="label" tone="muted">{t("screens:components.nextUpCard.nextUp")}</Text>
        <Chip label={nextUpWhenLabel(next.when)} selected={next.isToday} />
      </View>
      {next.todayDone && !next.isToday ? <Text tone="muted">{t("screens:components.nextUpCard.todaySSessionIsDone")}</Text> : null}
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center" }}>
          <Icon size={24} color={c.accentText} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="heading" numberOfLines={2}>{summary.title}</Text>
          {summary.detail ? <Text variant="caption" tone="muted">{summary.detail}</Text> : null}
        </View>
        <ChevronRight size={20} color={c.textMuted} />
      </View>
      <Text variant="caption" tone="muted">
        {nextUpLine(next, planName, joinedOn)}
      </Text>
    </Card>
  );
}
