// Units and formats. Everything is stored in metric; these only change what is shown and typed. Defaults come from
// the phone's region.
import { unitsForRegion, type Units } from "@4core/core/units";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { View } from "react-native";
import { haptic } from "@/lib/haptics";
import { phoneRegion, setPrefs, useUnits } from "@/lib/prefs";
import { Header, IconButton, ListGroup, ListRow, Screen, SegmentedControl, Text, space, useColours } from "@/ui";

type Row<K extends keyof Units> = { key: K; label: string; options: Array<{ value: Units[K]; label: string }> };
const ROWS = [
  { key: "weight", label: "Weight", options: [{ value: "kg", label: "kg" }, { value: "lb", label: "lb" }] },
  { key: "distance", label: "Distance", options: [{ value: "km", label: "km" }, { value: "mi", label: "mi" }] },
  { key: "height", label: "Height", options: [{ value: "cm", label: "cm" }, { value: "ft-in", label: "ft and in" }] },
  { key: "liquid", label: "Liquids", options: [{ value: "ml", label: "ml" }, { value: "fl-oz", label: "fl oz" }] },
  { key: "energy", label: "Energy", options: [{ value: "kcal", label: "kcal" }, { value: "kj", label: "kJ" }] },
  { key: "weekStart", label: "Week starts on", options: [{ value: "monday", label: "Monday" }, { value: "sunday", label: "Sunday" }] },
] as const satisfies ReadonlyArray<Row<keyof Units>>;

export default function UnitsScreen() {
  const c = useColours();
  const units = useUnits();
  const region = phoneRegion();
  const regional = unitsForRegion(region);
  const isRegional = (Object.keys(regional) as Array<keyof Units>).every((k) => regional[k] === units[k]);
  return (
    <Screen header={<Header title="Units and formats" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      <View style={{ gap: space.lg }}>
        {ROWS.map((r) => (
          <View key={r.key} style={{ gap: space.sm }} accessibilityLabel={`${r.label}: ${r.options.find((o) => o.value === units[r.key])?.label}`}>
            <Text variant="label" tone="muted" style={{ paddingHorizontal: space.xs }}>{r.label}</Text>
            <SegmentedControl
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
          <ListRow label="Use my region’s units" {...(region ? { detail: `From your phone (${region})` } : {})} onPress={() => setPrefs({ units: regional })} />
        </ListGroup>
      ) : null}
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>Your logs are kept the same way whatever you choose, so you can switch at any time.</Text>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>Week starts on sets the order of your Train week. Sessions stay on their days. Leagues still close on Monday.</Text>
    </Screen>
  );
}
