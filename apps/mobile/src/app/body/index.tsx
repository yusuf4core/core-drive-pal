import { t } from "@/lib/i18n";
import { bmi, metricNote, metricsFor, MUSCLE_NOTE, series, trendChartView, type MetricId } from "@4core/core/body-metrics";
import { bodyTrendLine, waistUnitFor } from "@4core/core/body-units";
import { formatDate, formatNumber } from "@4core/core/i18n";
import { formatWeight } from "@4core/core/units";
import { CHECKIN_WEEKS, checkInNotReadyLine } from "@4core/core/nutrition-checkin";
import { bodyFromAppsLine } from "@4core/core/health-app-names";
import { healthAppPhone } from "@/lib/health-connect";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { TrendChart } from "@/components/body/TrendChart";
import { useMetricFormat } from "@/components/body/format";
import { useAge, useBodyEntries, useMetricTrend, useNutritionCheckIn } from "@/data/body";
import { useProfile } from "@/data/queries";
import { setPrefs, usePrefs, useUnits } from "@/lib/prefs";
import { Button, Card, ChevronLeft, Header, IconButton, ListGroup, ListRow, Screen, SegmentedControl, space, Text, useColours } from "@/ui";

const LABEL: Record<MetricId, () => string> = {
  weight: () => t("screens:body.weight"),
  bodyFat: () => t("screens:body.bodyFat"),
  muscle: () => t("screens:body.muscle"),
  waist: () => t("screens:body.waist"),
};
/** Tab labels: short, so every tab keeps the same size of type. */
const TAB: Record<MetricId, () => string> = { ...LABEL, muscle: () => t("screens:body.muscleTab") };

const dateText = (date: string) => formatDate(new Date(`${date}T12:00:00`), { day: "numeric", month: "short", year: "numeric" });

/** Body metrics: readings, trends, a target and the weekly check-in. All optional, private to the member. */
export default function BodyMetricsScreen() {
  const c = useColours();
  const age = useAge();
  const prefs = usePrefs();
  const { data: profile } = useProfile();
  const entries = useBodyEntries();
  const allowed = metricsFor(age);
  const [metric, setMetric] = useState<MetricId>("weight");
  const shown = allowed.includes(metric) ? metric : "weight";
  const trend = useMetricTrend(shown);
  const format = useMetricFormat();
  // One reading is one dot on its own axis: a short line asks for a second instead (trendChartView).
  const chart = trendChartView(trend.points.length);
  const { checkIn } = useNutritionCheckIn();
  const latest = (m: MetricId) => series(entries.data ?? [], m).at(-1)?.value ?? null;
  const weight = latest("weight");
  const index = bmi(profile?.height_cm ? Number(profile.height_cm) : null, weight, age);
  const target = profile?.target_weight_kg != null ? Number(profile.target_weight_kg) : null;
  const units = useUnits();
  const unit = units.weight;
  const heightUnit = units.height;

  // The smoothed trend, down or up in words, to 0.1, over the weeks it was worked out on: the check-in says its own.
  const changeText = trend.change ? bodyTrendLine(shown, trend.change.perWeek, { weight: unit, waist: waistUnitFor(heightUnit) }, trend.spanDays) : null;

  return (
    <Screen header={<Header title={t("screens:body.title")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:body.back")} onPress={() => router.back()} />} />}>
      <Text tone="muted">{t("screens:body.onlyYou")}</Text>
      {allowed.length > 1 ? <SegmentedControl options={allowed.map((m) => ({ value: m, label: TAB[m]() }))} value={shown} onChange={setMetric} /> : null}
      <Card>
        <View style={{ gap: space.xs }}>
          <Text variant="label" tone="muted">{LABEL[shown]()}</Text>
          <Text variant="title">{trend.latest ? format(shown, trend.latest.value) : t("screens:body.noReadings")}</Text>
          {changeText ? <Text tone="muted">{changeText}</Text> : null}
        </View>
        {chart.kind === "wait" ? <Text tone="muted">{chart.line}</Text> : null}
        {chart.kind === "chart" ? (
          <TrendChart
            points={trend.points}
            format={(v) => format(shown, v, 1)}
            accessibilityLabel={[t("screens:body.chartLabel", { metric: LABEL[shown](), value: trend.latest ? format(shown, trend.latest.value) : "" }), changeText ? t("screens:body.chartTrend", { trend: changeText.replace(/\u00a0/g, " ") }) : null].filter(Boolean).join(" ")}
          />
        ) : null}
        {chart.kind === "chart" ? <Text variant="caption" tone="muted">{metricNote(shown)}</Text> : null}
        {shown === "muscle" || shown === "waist" ? <Text variant="caption" tone="muted">{MUSCLE_NOTE()}</Text> : null}
        <Button label={t("screens:body.addReading")} onPress={() => router.push("/body/add")} />
      </Card>

      <ListGroup title={t("screens:body.readings")}>
        {allowed.map((m) => {
          const v = latest(m);
          return <ListRow key={m} label={LABEL[m]()} value={v === null ? t("screens:body.noReadings") : format(m, v)} onPress={() => setMetric(m)} />;
        })}
        {index !== null ? <ListRow label={t("screens:body.bmi")} detail={t("screens:body.bmiDetail")} value={formatNumber(index, { maximumFractionDigits: 1 })} /> : null}
      </ListGroup>

      <ListGroup>
        <ListRow
          label={t("screens:body.target")}
          value={target === null ? t("screens:body.noTarget") : profile?.target_date ? t("screens:body.targetBy", { weight: formatWeight(target, unit, 1), date: dateText(profile.target_date) }) : t("screens:body.targetValue", { weight: formatWeight(target, unit, 1) })}
          onPress={() => router.push("/body/target")}
        />
      </ListGroup>

      {checkIn ? (
        <ListGroup title={t("screens:body.checkIn")}>
          <View style={{ padding: space.lg, gap: space.sm }}>
            {checkIn.status !== "not-enough" ? <Text variant="caption" tone="muted">{t("screens:body.checkInBasis", { count: CHECKIN_WEEKS })}</Text> : null}
            <Text tone="muted">
              {checkIn.status === "not-enough"
                ? checkInNotReadyLine(checkIn)
                : checkIn.reason}
            </Text>
          </View>
        </ListGroup>
      ) : null}

      <ListGroup title={t("screens:body.showOn")}>
        <ListRow label={t("screens:body.showOnToday")} detail={t("screens:body.showOnTodayDetail")} toggle={{ value: prefs.bodyOnToday, onChange: (v) => setPrefs({ bodyOnToday: v }) }} />
        <ListRow label={t("screens:body.showOnProfile")} detail={t("screens:body.showOnProfileDetail")} toggle={{ value: prefs.bodyOnProfile, onChange: (v) => setPrefs({ bodyOnProfile: v }) }} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{bodyFromAppsLine(healthAppPhone())}</Text>
    </Screen>
  );
}
