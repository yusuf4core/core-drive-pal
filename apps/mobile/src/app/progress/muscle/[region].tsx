// One muscle: its level, the lifts behind it, what the next level needs, sets this week and exercises to try.
import { t } from "@/lib/i18n";
import { MUSCLE_SHADES } from "@4core/core/muscle-colours";
import { formatRatio, setsText, suggestedExercises, WEEK_STATUS_LABELS, VOLUME_BASIS_NOTE } from "@4core/core/muscle-map";
import { MUSCLE_REGIONS, REGION_LABELS, type MuscleRegion } from "@4core/core/muscle-regions";
import { LEVEL_LABELS } from "@4core/core/strength-standards";
import { showsOneRepMax } from "@4core/core/exercise-library";
import { router, useLocalSearchParams } from "expo-router";
import { Pressable, View } from "react-native";
import { SectionLabel, SheetScreen } from "@/components/fuel/SheetScreen";
import { HowLink } from "@/components/HowLink";
import { useMuscleMap } from "@/data/progress";
import { ChevronRight, radius, space, Text, useColours, useScheme } from "@/ui";
import { locale } from "@4core/core/i18n";
import { formatE1rm, type WeightUnit } from "@4core/core/units";
import { useUnits } from "@/lib/prefs";

const shortDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(locale(), { day: "numeric", month: "short" });

type Lift = { e1rmKg: number; ratio: number; estimatedFrom?: string | null; typedIn?: boolean; date: string };

function liftLine(l: Lift, maxes: boolean, unit: WeightUnit): string {
  const source = l.estimatedFrom ? t("screens:progress.muscleRegion.estimateFromYour", { estimatedFrom: l.estimatedFrom.toLowerCase() }) : l.typedIn ? t("screens:progress.muscleRegion.addedByYou") : shortDate(l.date);
  return maxes ? t("screens:progress.muscleRegion.liftLine", { weight: formatE1rm(l.e1rmKg, unit), ratio: formatRatio(l.ratio), source }) : t("screens:progress.muscleRegion.liftLineNoMax", { source });
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function MuscleDetail() {
  const c = useColours();
  const { region: raw } = useLocalSearchParams<{ region: string }>();
  const region = (MUSCLE_REGIONS as readonly string[]).includes(raw ?? "") ? (raw as MuscleRegion) : null;
  const map = useMuscleMap();
  const unit = useUnits().weight;
  const weekColours = MUSCLE_SHADES[useScheme()].week;
  if (!region) return <SheetScreen title={t("screens:progress.muscleRegion.muscle")}><Text tone="muted">{t("screens:progress.muscleRegion.thisMuscleIsNotOn")}</Text></SheetScreen>;
  const r = map.regions?.find((x) => x.region === region);
  const week = map.week?.find((x) => x.region === region);
  const suggestions = suggestedExercises(region, map.input?.sets ?? []);
  // Under 18s get no max lifts: the line says where the level came from, with no 1RM or bodyweight multiple.
  const maxes = showsOneRepMax(map.input?.age ?? 0);
  const levelText = r?.level ? LEVEL_LABELS[r.level] : r?.status === "needs-lift" ? t("screens:progress.muscleRegion.noLevelYet") : t("screens:progress.muscleRegion.notEnoughDataYet");

  return (
    <SheetScreen title={REGION_LABELS[region]} subtitle={r?.basis === "volume" ? VOLUME_BASIS_NOTE() : t("screens:progress.muscleRegion.fromYourBestLiftsIn")}>
      <View style={{ backgroundColor: c.accentSoft, borderRadius: radius.inner, padding: space.lg, gap: space.xs }}>
        <Text variant="label" tone="muted">{r?.estimated ? t("screens:progress.muscleRegion.estimatedLevel") : t("screens:progress.muscleRegion.level")}</Text>
        <Text variant="title" tone="accent">{levelText}</Text>
        {r ? <Text>{r.next}</Text> : null}
        {r?.typedInOnly ? <Text variant="caption" tone="muted">{t("screens:progress.muscleRegion.fromTheBestLiftsYou")}</Text> : null}
        <HowLink topic="muscles" />
      </View>

      {r && r.basis === "strength" && r.lifts.length ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>{t("screens:progress.muscleRegion.theLiftsBehindIt")}</SectionLabel>
          {r.lifts.map((l) => (
            <View key={l.lift} style={{ backgroundColor: c.surface2, borderRadius: radius.inner, padding: space.md, gap: 2 }}>
              <View style={{ flexDirection: "row", gap: space.sm }}>
                <Text variant="bodyStrong" style={{ flex: 1 }}>{l.label}</Text>
                <Text tone="accent">{LEVEL_LABELS[l.level]}</Text>
              </View>
              <Text variant="caption" tone="muted">{liftLine(l, maxes, unit)}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {r && r.basis === "volume" ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>{t("screens:progress.muscleRegion.training")}</SectionLabel>
          <Text>{t(Number.isInteger(r.weeklySets) ? "screens:progress.muscleRegion.setsAWeek" : "screens:progress.muscleRegion.aboutSetsAWeek", { count: Math.round(r.weeklySets) })}</Text>
        </View>
      ) : null}

      <View style={{ gap: space.sm }}>
        <SectionLabel>{t("screens:progress.muscleRegion.thisWeek")}</SectionLabel>
        {week && week.target > 0 ? (
          <>
            <Text>{capital(setsText(week.done, week.target))}. {week.status === "behind" ? t("screens:progress.muscleRegion.behindAfterAMissedSession") : week.status === "none" ? "" : `${WEEK_STATUS_LABELS[week.status]}.`}</Text>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: c.track, overflow: "hidden" }}>
              <View style={{ width: `${Math.min(100, (week.done / week.target) * 100)}%`, height: 6, backgroundColor: week.status === "behind" ? weekColours.behind : week.status === "to-come" ? weekColours.toCome : weekColours.trained }} />
            </View>
          </>
        ) : (
          <Text tone="muted">{week?.done ? t("screens:progress.muscleRegion.soFarYourPlanHas", { capital: capital(setsText(week.done, 0)) }) : t("screens:progress.muscleRegion.yourPlanHasNoSets")}</Text>
        )}
        <HowLink topic="week" />
      </View>

      {suggestions.length ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>{t("screens:progress.muscleRegion.exercisesToTry")}</SectionLabel>
          {suggestions.map((ex) => (
            <Pressable key={ex.id} onPress={() => router.push({ pathname: "/library/[id]", params: { id: ex.id } })} accessibilityRole="button" style={({ pressed }) => [{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: space.md, backgroundColor: c.surface2, borderRadius: radius.inner, paddingHorizontal: space.md }, pressed && { opacity: 0.7 }]}>
              <Text variant="bodyStrong" style={{ flex: 1 }}>{ex.name}</Text>
              <ChevronRight size={18} color={c.textMuted} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </SheetScreen>
  );
}
