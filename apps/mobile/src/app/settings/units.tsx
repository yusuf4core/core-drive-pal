// Units and formats. Everything is stored in metric; these only change what is shown and typed. Defaults come from
// the phone's region.
import { t } from "@/lib/i18n";
import { unitsForRegion, type Units } from "@4core/core/units";
import { router } from "expo-router";
import { View } from "react-native";
import { haptic } from "@/lib/haptics";
import { phoneRegion, setPrefs, useUnits } from "@/lib/prefs";
import { ChevronLeft, Header, IconButton, ListGroup, ListRow, Screen, SegmentedControl, space, Text, useColours } from "@/ui";

type Row<K extends keyof Units> = { key: K; label: string; options: Array<{ value: Units[K]; label: string }> };
const ROWS = [
  { key: "weight", get label() { return t("screens:settings.units.weight"); }, options: [{ value: "kg", label: "kg" }, { value: "lb", label: "lb" }] },
  { key: "distance", get label() { return t("screens:settings.units.distance"); }, options: [{ value: "km", label: "km" }, { value: "mi", label: "mi" }] },
  { key: "height", get label() { return t("screens:settings.units.height"); }, options: [{ value: "cm", label: "cm" }, { value: "ft-in", get label() { return t("screens:settings.units.ftAndIn"); } }] },
  { key: "liquid", get label() { return t("screens:settings.units.liquids"); }, options: [{ value: "ml", label: "ml" }, { value: "fl-oz", get label() { return t("screens:settings.units.flOz"); } }] },
  { key: "energy", get label() { return t("screens:settings.units.energy"); }, options: [{ value: "kcal", label: "kcal" }, { value: "kj", label: "kJ" }] },
  { key: "weekStart", get label() { return t("screens:settings.units.weekStartsOn"); }, options: [{ value: "monday", get label() { return t("screens:settings.units.monday"); } }, { value: "sunday", get label() { return t("screens:settings.units.sunday"); } }] },
] as const satisfies ReadonlyArray<Row<keyof Units>>;

export default function UnitsScreen() {
  const c = useColours();
  const units = useUnits();
  const region = phoneRegion();
  const regional = unitsForRegion(region);
  const isRegional = (Object.keys(regional) as Array<keyof Units>).every((k) => regional[k] === units[k]);
  return (
    <Screen header={<Header title={t("screens:settings.units.unitsAndFormats")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.units.back")} onPress={() => router.back()} />} />}>
      <View style={{ gap: space.lg }}>
        {ROWS.map((r) => (
          <View key={r.key} style={{ gap: space.sm }} accessibilityLabel={`${r.label}: ${r.options.find((o) => o.value === units[r.key])?.label}`}>
            <Text variant="label" tone="muted" style={{ paddingHorizontal: space.xs }}>{r.label}</Text>
            <SegmentedControl
              role="choice"
              accessibilityLabel={r.label}
              options={[...r.options] as Array<{ value: string; label: string }>}
              value={units[r.key]}
              onChange={(v) => {
                haptic.selection();
                setPrefs({ units: { [r.key]: v } as Partial<Units> });
              }}
            />
          </View>
        ))}
      </View>
      {!isRegional ? (
        <ListGroup>
          <ListRow label={t("screens:settings.units.useMyRegionSUnits")} {...(region ? { detail: t("screens:settings.units.fromYourPhone", { region }) } : {})} onPress={() => setPrefs({ units: regional })} />
        </ListGroup>
      ) : null}
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("screens:settings.units.yourLogsAreKeptThe")}</Text>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("screens:settings.units.weekStartsOnSetsThe")}</Text>
    </Screen>
  );
}
