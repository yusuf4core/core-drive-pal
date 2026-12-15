import { canFluidMl } from "@4core/core/cores";
import { liquidToMl } from "@4core/core/units";
import { useFormat } from "@/lib/units";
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
  const fmt = useFormat();
  const oz = fmt.units.liquid === "fl-oz";
  // Typed in fl oz when the member uses them: the log is always ml.
  const ml = oz ? liquidToMl(Number(text), "fl-oz") : Number(text);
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
    <SheetScreen numberPad title="Water log" footer={<Button label={text ? `Add ${oz ? `${Number(text) || 0} fl oz` : `${Math.round(ml) || 0} ml`}` : "Add"} onPress={() => add(Math.round(ml))} disabled={!text} />}>
      <View>
        <Text variant="display">{fmt.liquidTotal(total)}</Text>
        <Text tone="muted">of {fmt.liquidTotal(cores?.targets.waterMl ?? 0)} today{canMl > 0 ? `, including ${fmt.liquid(canMl)} from 4Core cans` : ""}</Text>
      </View>
      <TextField label={`Custom amount (${oz ? "fl oz" : "ml"})`} value={text} onChangeText={(t) => setText(t.replace(/\D/g, ""))} keyboardType="number-pad" placeholder={oz ? "24" : "750"} autoFocus error={tried ? error : null} returnKeyType="done" onSubmitEditing={() => add(Math.round(ml))} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {(oz ? [12, 24, 32] : [330, 750, 1000]).map((v) => <Chip key={v} label={oz ? `${v} fl oz` : `${v} ml`} onPress={() => add(oz ? liquidToMl(v, "fl-oz") : v)} />)}
      </View>
      <Text variant="caption" tone="muted">Each 4Core can adds {fmt.liquid(330)} of fluid. Caffeine never fills a core.</Text>
    </SheetScreen>
  );
}
