import { t as tx } from "@/lib/i18n";
import { canFluidMl } from "@4core/core/cores";
import { liquidToMl } from "@4core/core/units";
import { useFormat } from "@/lib/units";
import { localDateKey } from "@4core/core/data";
import { waterAmountError } from "@4core/core/fuel";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { LogDayTag } from "@/components/fuel/DaySelector";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { useDayCores, useFoodLog, useFuelActions, useTodayCores, useWater } from "@/data/fuel";
import { useLogDay, writeAllowed } from "@/lib/fuel-day";
import { Button, Chip, space, Text, TextField } from "@/ui";

/** A custom amount of water, as the web Water log sheet. */
export default function WaterSheet() {
  // Today, or yesterday when opened from Fuel on yesterday (FEATURES.fuelPastDay).
  const day = useLogDay();
  return day === localDateKey() ? <TodayWaterSheet /> : <WaterSheetFor day={day} />;
}

function TodayWaterSheet() {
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
  const add = (amount: number) => {
    setTried((n) => n + 1);
    if (waterAmountError(amount)) return;
    actions.addWater(amount);
    router.back();
  };
  return (
    <SheetScreen numberPad title={tx("screens:log.water.waterLog")} footer={<Button label={text ? tx("screens:log.water.add", { value: oz ? tx("screens:log.water.typedFlOz", { value: Number(text) || 0 }) : tx("screens:log.water.typedMl", { value: Math.round(ml) || 0 }) }) : tx("screens:log.water.add2")} onPress={() => add(Math.round(ml))} disabled={!text} />}>
      <View>
        <Text variant="display">{fmt.liquidTotal(total)}</Text>
        <Text tone="muted">{canMl > 0 ? tx("screens:log.water.ofTargetCans", { target: fmt.liquidTotal(cores?.targets.waterMl ?? 0), liquid: fmt.liquid(canMl) }) : tx("screens:log.water.ofTarget", { target: fmt.liquidTotal(cores?.targets.waterMl ?? 0) })}</Text>
      </View>
      <TextField label={(oz ? tx("screens:log.water.customAmountFlOz") : tx("screens:log.water.customAmountMl"))} value={text} onChangeText={(t) => setText(t.replace(/\D/g, ""))} keyboardType="number-pad" placeholder={oz ? "24" : "750"} autoFocus error={tried ? error : null} attempt={tried} returnKeyType="done" onSubmitEditing={() => add(Math.round(ml))} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {(oz ? [12, 24, 32] : [330, 750, 1000]).map((v) => <Chip key={v} label={oz ? tx("screens:log.water.flOz", { v }) : tx("screens:log.water.ml", { v })} onPress={() => add(oz ? liquidToMl(v, "fl-oz") : v)} />)}
      </View>
      <Text variant="caption" tone="muted">{tx("screens:log.water.each4coreCanAddsOf", { liquid: fmt.liquid(330) })}</Text>
    </SheetScreen>
  );
}

/** The same sheet for an earlier day: that day's water and target, and Add writes to that day. */
function WaterSheetFor({ day }: { day: string }) {
  const actions = useFuelActions();
  const water = useWater(day);
  const food = useFoodLog();
  const { cores } = useDayCores(day, localDateKey());
  const [text, setText] = useState("");
  const [tried, setTried] = useState(0);
  const fmt = useFormat();
  const oz = fmt.units.liquid === "fl-oz";
  const ml = oz ? liquidToMl(Number(text), "fl-oz") : Number(text);
  const error = waterAmountError(ml, fmt.units.liquid);
  const canMl = canFluidMl((food.data ?? []).filter((e) => e.date === day));
  const total = (water.data ?? []).reduce((n, w) => n + w.amount_ml, 0) + canMl;
  const add = (amount: number) => {
    setTried((n) => n + 1);
    if (waterAmountError(amount)) return;
    const add = (to: string) => {
      actions.addWater(amount, to);
      router.back();
    };
    // If midnight passed while the sheet was open, nothing is written: it offers what is now yesterday instead.
    if (writeAllowed(day, add)) add(day);
  };
  return (
    <SheetScreen numberPad title={tx("screens:log.water.waterLog")} footer={<Button label={text ? tx("screens:log.water.add", { value: oz ? tx("screens:log.water.typedFlOz", { value: Number(text) || 0 }) : tx("screens:log.water.typedMl", { value: Math.round(ml) || 0 }) }) : tx("screens:log.water.add2")} onPress={() => add(Math.round(ml))} disabled={!text} />}>
      <LogDayTag day={day} today={localDateKey()} />
      <View>
        <Text variant="display">{fmt.liquidTotal(total)}</Text>
        <Text tone="muted">{canMl > 0 ? tx("screens:log.water.ofTargetCans", { target: fmt.liquidTotal(cores?.targets.waterMl ?? 0), liquid: fmt.liquid(canMl) }) : tx("screens:log.water.ofTarget", { target: fmt.liquidTotal(cores?.targets.waterMl ?? 0) })}</Text>
      </View>
      <TextField label={(oz ? tx("screens:log.water.customAmountFlOz") : tx("screens:log.water.customAmountMl"))} value={text} onChangeText={(t) => setText(t.replace(/\D/g, ""))} keyboardType="number-pad" placeholder={oz ? "24" : "750"} autoFocus error={tried ? error : null} attempt={tried} returnKeyType="done" onSubmitEditing={() => add(Math.round(ml))} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {(oz ? [12, 24, 32] : [330, 750, 1000]).map((v) => <Chip key={v} label={oz ? tx("screens:log.water.flOz", { v }) : tx("screens:log.water.ml", { v })} onPress={() => add(oz ? liquidToMl(v, "fl-oz") : v)} />)}
      </View>
    </SheetScreen>
  );
}
