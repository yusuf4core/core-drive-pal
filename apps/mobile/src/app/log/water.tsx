import { canFluidMl, formatLitres } from "@4core/core/cores";
import { localDateKey } from "@4core/core/data";
import { waterAmountError } from "@4core/core/fuel";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { useFoodLog, useFuelActions, useTodayCores, useWater } from "@/data/fuel";
import { Button, Chip, space, Text, TextField } from "@/ui";

/** A custom amount of water, as the web Water log sheet. */
export default function WaterSheet() {
  const actions = useFuelActions();
  const water = useWater();
  const food = useFoodLog();
  const { cores } = useTodayCores();
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const ml = Number(text);
  const error = waterAmountError(ml);
  const canMl = canFluidMl((food.data ?? []).filter((e) => e.date === localDateKey()));
  const total = (water.data ?? []).reduce((n, w) => n + w.amount_ml, 0) + canMl;
  const add = (amount: number) => {
    setTried(true);
    if (waterAmountError(amount)) return;
    actions.addWater(amount);
    router.back();
  };
  return (
    <SheetScreen title="Water log" footer={<Button label={text ? `Add ${Math.round(ml) || 0} ml` : "Add"} onPress={() => add(Math.round(ml))} disabled={!text} />}>
      <View>
        <Text variant="display">{formatLitres(total)} L</Text>
        <Text tone="muted">of {formatLitres(cores?.targets.waterMl ?? 0)} L today{canMl > 0 ? `, including ${canMl} ml from 4Core cans` : ""}</Text>
      </View>
      <TextField label="Custom amount (ml)" value={text} onChangeText={(t) => setText(t.replace(/\D/g, ""))} keyboardType="number-pad" placeholder="750" autoFocus error={tried ? error : null} returnKeyType="done" onSubmitEditing={() => add(Math.round(ml))} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {[330, 750, 1000].map((v) => <Chip key={v} label={`${v} ml`} onPress={() => add(v)} />)}
      </View>
      <Text variant="caption" tone="muted">Each 4Core can adds 330 ml of fluid. Caffeine never fills a core.</Text>
    </SheetScreen>
  );
}
