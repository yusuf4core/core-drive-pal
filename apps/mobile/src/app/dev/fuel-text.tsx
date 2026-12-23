// Development only: Follow-ups 7's text-size checks for Fuel and logging, with made-up values, to see light, dark
// and the largest text size. Open fourcore://dev/fuel-text. It reads and writes no data, no cache and no account:
// the toasts' Undo does nothing, and the food editor keeps its numbers on this screen only.
import { draftFromFood } from "@4core/core/fuel";
import { foodLoggedToast } from "@4core/core/food-toast";
import { UK_FOODS } from "@4core/core/foods";
import { formatWater, formatWaterProgress, spokenWater, spokenWaterProgress } from "@4core/core/water-units";
import { Redirect, router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { DraftEditor } from "@/components/fuel/DraftEditor";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { Button, ChevronLeft, Header, IconButton, Screen, space, Text, useColours, useToast } from "@/ui";

const nothing = () => undefined;
const LONG_NAME = "Chicken, bacon and avocado club sandwich on sourdough";

export default function FuelTextPreview() {
  const c = useColours();
  const toast = useToast();
  const [draft, setDraft] = useState(() => ({ ...draftFromFood(UK_FOODS[0]!, "search"), amount: 12 }));
  if (!__DEV__) return <Redirect href="/" />;
  const undo = { label: "Undo", onPress: nothing };
  return (
    <Screen header={<Header title="Fuel text" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      <SectionLabel>Toasts</SectionLabel>
      <Text tone="muted">Undo and other buttons in these toasts do nothing here.</Text>
      <View style={{ gap: space.sm }}>
        <Button variant="secondary" label="Long food name" onPress={() => toast(foodLoggedToast({ names: [LONG_NAME], label: "Breakfast", startsStreak: false }), "default", { action: undo, durationMs: 60_000 })} />
        <Button variant="secondary" label="First log of a streak" onPress={() => toast(foodLoggedToast({ names: ["Porridge oats"], label: "Breakfast", startsStreak: true }), "default", { action: undo, durationMs: 60_000 })} />
        <Button variant="secondary" label="Water in fl oz" onPress={() => toast(`Added ${formatWater(250, "fl-oz")} water`, "default", { action: undo, durationMs: 60_000 })} />
      </View>

      <SectionLabel>Water, one rule</SectionLabel>
      <View style={{ gap: space.xs }}>
        {[250, 1000, 1250, 3000].map((ml) => <Text key={ml} accessibilityLabel={spokenWater(ml)}>{formatWater(ml)}</Text>)}
        <Text accessibilityLabel={spokenWaterProgress(250, 3000)}>{formatWaterProgress(250, 3000)}</Text>
        <Text accessibilityLabel={spokenWaterProgress(250, 3000, "fl-oz")}>{formatWaterProgress(250, 3000, "fl-oz")}</Text>
      </View>

      <SectionLabel>Macro boxes</SectionLabel>
      <DraftEditor draft={draft} onChange={setDraft} />
    </Screen>
  );
}
