import { clampCorePct, ENERGY_FILLS } from "@4core/core/cores";
import { router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { CoreIcon } from "@/components/CoreIcon";
import { EnergyParts } from "@/components/EnergyParts";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { HowLink } from "@/components/HowLink";
import { useTodayCores } from "@/data/fuel";
import { Button, space, Text, useColours, type CoreKey } from "@/ui";

const CORES: Record<CoreKey, { name: string; fills: string; action: string; go: () => void }> = {
  energy: { name: "Energy", fills: ENERGY_FILLS, action: "Log food", go: () => router.replace("/log") },
  performance: {
    name: "Performance",
    fills: "Closes when you finish at least half of today’s sets.",
    action: "Go to Train",
    go: () => {
      router.dismissAll();
      router.navigate("/train");
    },
  },
  hydration: { name: "Hydration", fills: "Water and 4Core cans against your water target.", action: "Add water", go: () => router.replace("/log/water") },
  recovery: { name: "Recovery", fills: "Last night’s sleep and how well you slept.", action: "Log sleep", go: () => router.replace("/log/sleep") },
};

const isCore = (id: unknown): id is CoreKey => typeof id === "string" && id in CORES;

/** One core: its icon in its colour, where it stands today, what fills it and the quickest way to fill it. */
export default function CoreSheet() {
  const c = useColours();
  const { id } = useLocalSearchParams<{ id: string }>();
  const today = useTodayCores();
  if (!isCore(id)) return null;
  const core = CORES[id];
  const pct = clampCorePct(today.cores?.[id] ?? 0);
  const live = today.cores;
  return (
    <SheetScreen fit title={core.name} footer={<Button label={core.action} onPress={core.go} />}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.lg }}>
        <CoreIcon core={id} size={72} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="display" style={{ color: c.coreText[id] }} accessibilityLabel={`${pct} percent`}>{pct}%</Text>
          {/* Energy shows its two parts below instead. */}
          {id === "energy" ? null : <Text variant="body">{today.cores?.details[id] ?? " "}</Text>}
        </View>
      </View>
      {id === "energy" && live ? <EnergyParts kcal={live.eaten.kcal} kcalTarget={live.targets.kcal} protein={live.eaten.protein} proteinTarget={live.targets.protein} /> : null}
      <Text variant="body" tone="muted">{core.fills}</Text>
      <HowLink topic={id} />
    </SheetScreen>
  );
}
