import { t as tx } from "@/lib/i18n";
import { canFluidMl } from "@4core/core/cores";
import { liquidToMl } from "@4core/core/units";
import { useFormat } from "@/lib/units";
import { localDateKey } from "@4core/core/data";
import { waterAddDisabled, waterAmountError } from "@4core/core/fuel";
import { spokenVolumes, spokenWaterUnit } from "@4core/core/water-units";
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
  // The submit count: 0 until the first try, then raised on each, so the same error is said again.
  const [tried, setTried] = useState(0);
  const fmt = useFormat();
  const oz = fmt.units.liquid === "fl-oz";
  // Typed in fl oz when the member uses them: the log is always ml.
  const ml = oz ? liquidToMl(Number(text), "fl-oz") : Number(text);
  const error = waterAmountError(ml, fmt.units.liquid);
  const canMl = canFluidMl((food.data ?? []).filter((e) => e.date === localDateKey()));
  const total = (water.data ?? []).reduce((n, w) => n + w.amount_ml, 0) + canMl;
  // Off while nothing is typed, and while the field shows its error, until the amount can be added.
  const addOff = waterAddDisabled({ typed: text, ml, unit: fmt.units.liquid, tried });
  // The typed amount through the one water rule, as the rest of the sheet: “Add 1.5 L”, not “Add 1500 ml”.
  const addLabel = text ? tx("screens:log.water.add", { value: fmt.water(oz ? ml : Math.round(ml) || 0) }) : tx("screens:log.water.add2");
  const target = cores?.targets.waterMl ?? 0;
  const add = (amount: number) => {
    setTried((n) => n + 1);
    if (waterAmountError(amount)) return;
    actions.addWater(amount);
    router.back();
  };
  return (
    <SheetScreen numberPad title={tx("screens:log.water.waterLog")} footer={<Button label={addLabel} accessibilityLabel={spokenVolumes(addLabel)} onPress={() => add(Math.round(ml))} disabled={addOff} />}>
      <View accessible accessibilityLabel={`${fmt.waterTotalOfSpoken(total, target)}, ${canMl > 0 ? tx("screens:log.water.ofTargetCans", { target: fmt.waterSpoken(target), liquid: fmt.waterSpoken(canMl) }) : tx("screens:log.water.ofTarget", { target: fmt.waterSpoken(target) })}`}>
        <Text variant="display">{fmt.waterTotalOf(total, target)}</Text>
        <Text tone="muted">{canMl > 0 ? tx("screens:log.water.ofTargetCans", { target: fmt.liquidTotal(target), liquid: fmt.liquid(canMl) }) : tx("screens:log.water.ofTarget", { target: fmt.liquidTotal(target) })}</Text>
      </View>
      <TextField label={(oz ? tx("screens:log.water.customAmountFlOz") : tx("screens:log.water.customAmountMl"))} accessibilityLabel={tx("screens:log.water.customAmountSpoken", { unit: spokenWaterUnit(fmt.units.liquid) })} value={text} onChangeText={(t) => setText(t.replace(/\D/g, ""))} keyboardType="number-pad" placeholder={oz ? "24" : "750"} autoFocus error={tried ? error : null} attempt={tried} returnKeyType="done" onSubmitEditing={() => add(Math.round(ml))} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {(oz ? [12, 24, 32] : [330, 750, 1000]).map((v) => {
          const amount = oz ? liquidToMl(v, "fl-oz") : v;
          return <Chip key={v} label={fmt.water(amount)} accessibilityLabel={fmt.waterSpoken(amount)} onPress={() => add(amount)} />;
        })}
      </View>
      <Text variant="caption" tone="muted" accessibilityLabel={tx("screens:log.water.each4coreCanAddsOf", { liquid: fmt.waterSpoken(330) })}>{tx("screens:log.water.each4coreCanAddsOf", { liquid: fmt.liquid(330) })}</Text>
    </SheetScreen>
  );
}
