import { t } from "@/lib/i18n";
import { SCALES_VARY } from "@4core/core/body-metrics";
import { bodyTrendLine, checkInBasisOnToday, waistUnitFor } from "@4core/core/body-units";
import { CHECKIN_WEEKS } from "@4core/core/nutrition-checkin";
import { router } from "expo-router";
import { View } from "react-native";
import { useMetricFormat } from "@/components/body/format";
import { TrendChart } from "@/components/body/TrendChart";
import { useMetricTrend, useNutritionCheckIn, usePlanChangeSuggestion } from "@/data/body";
import { usePrefs, useUnits } from "@/lib/prefs";
import { Button, Card, space, Text, useToast } from "@/ui";

/** Latest weight and its trend on Today. Hidden with Show on Today off, or with no readings yet. */
export function BodyCard() {
  const prefs = usePrefs();
  const trend = useMetricTrend("weight");
  const format = useMetricFormat();
  const units = useUnits();
  if (!prefs.bodyOnToday || !trend.latest) return null;
  const change = trend.change ? bodyTrendLine("weight", trend.change.perWeek, { weight: units.weight, waist: waistUnitFor(units.height) }, trend.spanDays, { short: true }) : null;
  return (
    <Card onPress={() => router.push("/body")} accessibilityLabel={[t("screens:body.today.title"), format("weight", trend.latest.value), change].filter(Boolean).join(", ")}>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: space.md }}>
        <Text variant="heading">{t("screens:body.today.title")}</Text>
        <Text variant="bodyStrong">{format("weight", trend.latest.value)}</Text>
      </View>
      {change ? <Text tone="muted">{change}</Text> : null}
      {trend.points.length > 1 ? <TrendChart points={trend.points.slice(-30)} height={72} format={(v) => format("weight", v)} accessibilityLabel={t("screens:body.today.hint")} /> : null}
      {trend.points.length > 1 ? <Text variant="caption" tone="muted">{SCALES_VARY()}</Text> : null}
    </Card>
  );
}

/** This week’s nutrition check-in: the suggestion and the reason, with Apply or Keep. */
export function CheckInCard() {
  const toast = useToast();
  const { checkIn, due, answer, answering } = useNutritionCheckIn();
  // The Body card under it, as BodyCard shows it: its trend can read differently from the check-in's, by design.
  const prefs = usePrefs();
  const trend = useMetricTrend("weight");
  const units = useUnits();
  if (!due || !checkIn || checkIn.status === "not-enough") return null;
  // When both show a figure and they read differently, the line Body metrics shows under its check-in says why.
  const basis = !prefs.hideNumbers && prefs.bodyOnToday && !!trend.latest && checkInBasisOnToday({ checkInKgWeek: checkIn.kgPerWeek, bodyPerWeekKg: trend.change?.perWeek, unit: units.weight });
  const reply = (decision: "applied" | "kept") =>
    answer(decision)
      .then(() => toast(decision === "applied" && checkIn.change !== 0 ? t("screens:body.checkInCard.applied") : t("screens:body.checkInCard.kept")))
      .catch(() => toast(t("screens:body.checkInCard.couldNotSave"), "error"));
  return (
    <Card>
      <Text variant="heading">{t("screens:body.checkInCard.title")}</Text>
      <Text>{checkIn.reason}</Text>
      {basis ? <Text variant="caption" tone="muted">{t("screens:body.checkInBasis", { count: CHECKIN_WEEKS })}</Text> : null}
      {checkIn.status === "change" ? (
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <Button label={t("screens:body.checkInCard.apply")} loading={answering} onPress={() => void reply("applied")} style={{ flex: 1 }} />
          <Button label={t("screens:body.checkInCard.keep")} variant="secondary" waiting={answering} onPress={() => void reply("kept")} style={{ flex: 1 }} />
        </View>
      ) : (
        <Button label={t("screens:body.checkInCard.ok")} variant="secondary" loading={answering} onPress={() => void reply("kept")} />
      )}
    </Card>
  );
}

/** A big change to the plan, such as fewer days: only ever on the member’s tap. */
export function PlanChangeCard() {
  const toast = useToast();
  const { suggestion, answer, answering } = usePlanChangeSuggestion();
  if (!suggestion) return null;
  const reply = (decision: "applied" | "kept") =>
    answer(decision)
      .then(() => decision === "applied" && toast(t("screens:body.planChange.applied", { count: suggestion.to })))
      .catch(() => toast(t("screens:body.planChange.couldNotSave"), "error"));
  return (
    <Card>
      <Text variant="heading">{t("screens:body.planChange.title")}</Text>
      <Text>{suggestion.reason}</Text>
      <View style={{ gap: space.sm }}>
        <Button label={t("screens:body.planChange.apply", { count: suggestion.to })} loading={answering} onPress={() => void reply("applied")} />
        <Button label={t("screens:body.planChange.notNow")} variant="secondary" waiting={answering} onPress={() => void reply("kept")} />
      </View>
    </Card>
  );
}
