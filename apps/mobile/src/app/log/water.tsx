import { t as tx } from "@/lib/i18n";
import { canFluidMl, dayHydrationMl } from "@4core/core/cores";
import { liquidToMl } from "@4core/core/units";
import { useFormat } from "@/lib/units";
import { localDateKey } from "@4core/core/data";
import { waterAddDisabled, waterAmountError, waterAmountPlaceholder } from "@4core/core/fuel";
import { waterSheetLine } from "@4core/core/fuel-past-day";
import { spokenVolumes, spokenWaterUnit } from "@4core/core/water-units";
import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { LogDayTag } from "@/components/fuel/DaySelector";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { waterSheetClearOf } from "@/components/fuel/water-added";
import { useDayCores, useFoodLog, useFuelActions, useTodayCores, useWater } from "@/data/fuel";
import { useLogDay, writeAllowed } from "@/lib/fuel-day";
import { Button, Chip, space, Text, TextField } from "@/ui";

/** A custom amount of water, as the web Water log sheet. */
export default function WaterSheet() {
  // Today, or yesterday when opened from Fuel on yesterday (FEATURES.fuelPastDay).
  const day = useLogDay();
  return day === localDateKey() ? <TodayWaterSheet /> : <WaterSheetFor day={day} />;
}

/**
 * Opened from Fuel's Custom: what the Added message keeps clear of there, the same as for Glass and Bottle (the water
 * buttons, the entries with room for the new one, and the total), so it lands in the same place whichever was used.
 */
function useClearOf() {
  const params = useLocalSearchParams<{ clearRows?: string; clearTop?: string; clearBottom?: string }>();
  // Held to the window: the values come from the route, which a hand-made link can fill with anything.
  return waterSheetClearOf(params, useWindowDimensions().height);
}

function TodayWaterSheet() {
  const actions = useFuelActions();
  const clearOf = useClearOf();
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
  const todayFood = (food.data ?? []).filter((e) => e.date === localDateKey());
  const canMl = canFluidMl(todayFood);
  const total = dayHydrationMl(water.data ?? [], todayFood);
  // Off while nothing is typed, and while the field shows its error, until the amount can be added.
  const addOff = waterAddDisabled({ typed: text, ml, unit: fmt.units.liquid, tried });
  // The typed amount through the one water rule, as the rest of the sheet: “Add 1.5 L”, not “Add 1500 ml”.
  const addLabel = text ? tx("screens:log.water.add", { value: fmt.water(oz ? ml : Math.round(ml) || 0) }) : tx("screens:log.water.add2");
  const target = cores?.targets.waterMl ?? 0;
  // One add each time the sheet opens: it closes on the first, so a second tap while it goes adds nothing more.
  const added = useRef(false);
  const add = (amount: number) => {
    if (added.current) return;
    setTried((n) => n + 1);
    if (waterAmountError(amount)) return;
    added.current = true;
    actions.addWater(amount, undefined, clearOf);
    router.back();
  };
  return (
    <SheetScreen numberPad title={tx("screens:log.water.waterLog")} footer={<Button label={addLabel} accessibilityLabel={spokenVolumes(addLabel)} onPress={() => add(Math.round(ml))} disabled={addOff} />}>
      <View accessible accessibilityLabel={`${fmt.waterTotalOfSpoken(total, target)}, ${canMl > 0 ? tx("screens:log.water.ofTargetCans", { target: fmt.waterSpoken(target), liquid: fmt.waterSpoken(canMl) }) : tx("screens:log.water.ofTarget", { target: fmt.waterSpoken(target) })}`}>
        <Text variant="display">{fmt.waterTotalOf(total, target)}</Text>
        <Text tone="muted">{canMl > 0 ? tx("screens:log.water.ofTargetCans", { target: fmt.liquidTotal(target), liquid: fmt.liquid(canMl) }) : tx("screens:log.water.ofTarget", { target: fmt.liquidTotal(target) })}</Text>
      </View>
      <TextField label={(oz ? tx("screens:log.water.customAmountFlOz") : tx("screens:log.water.customAmountMl"))} accessibilityLabel={tx("screens:log.water.customAmountSpoken", { unit: spokenWaterUnit(fmt.units.liquid) })} value={text} onChangeText={(t) => setText(t.replace(/\D/g, ""))} keyboardType="number-pad" placeholder={waterAmountPlaceholder(fmt.units.liquid)} autoFocus error={tried ? error : null} attempt={tried} returnKeyType="done" onSubmitEditing={() => add(Math.round(ml))} />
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

/** The same sheet for an earlier day: that day's water and target, and Add writes to that day. */
function WaterSheetFor({ day }: { day: string }) {
  const actions = useFuelActions();
  const clearOf = useClearOf();
  const water = useWater(day);
  const food = useFoodLog();
  const { cores } = useDayCores(day, localDateKey());
  const [text, setText] = useState("");
  const [tried, setTried] = useState(0);
  const fmt = useFormat();
  const oz = fmt.units.liquid === "fl-oz";
  const ml = oz ? liquidToMl(Number(text), "fl-oz") : Number(text);
  const error = waterAmountError(ml, fmt.units.liquid);
  const dayFood = (food.data ?? []).filter((e) => e.date === day);
  const canMl = canFluidMl(dayFood);
  const total = dayHydrationMl(water.data ?? [], dayFood);
  // As the today sheet (follow-ups 7): Add is off until the amount can be added, says the amount by the one water rule,
  // and the total beside its target reads, and is read aloud, the same everywhere.
  const addOff = waterAddDisabled({ typed: text, ml, unit: fmt.units.liquid, tried });
  const addLabel = text ? tx("screens:log.water.add", { value: fmt.water(oz ? ml : Math.round(ml) || 0) }) : tx("screens:log.water.add2");
  const target = cores?.targets.waterMl ?? 0;
  // One add each time the sheet opens, as on the today sheet.
  const added = useRef(false);
  const add = (amount: number) => {
    if (added.current) return;
    setTried((n) => n + 1);
    if (waterAmountError(amount)) return;
    const add = (to: string) => {
      added.current = true;
      actions.addWater(amount, to, clearOf);
      router.back();
    };
    // If midnight passed while the sheet was open, nothing is written: it offers what is now yesterday instead.
    if (writeAllowed(day, add)) add(day);
  };
  return (
    <SheetScreen numberPad title={tx("screens:log.water.waterLog")} footer={<Button label={addLabel} accessibilityLabel={spokenVolumes(addLabel)} onPress={() => add(Math.round(ml))} disabled={addOff} />}>
      <LogDayTag day={day} today={localDateKey()} />
      {/* The total is that day's, so the line under it, written and spoken, never says “today” (waterSheetLine in core). */}
      <View accessible accessibilityLabel={`${fmt.waterTotalOfSpoken(total, target)}, ${waterSheetLine(day, localDateKey(), fmt.waterSpoken(target), canMl > 0 ? fmt.waterSpoken(canMl) : undefined)}`}>
        <Text variant="display">{fmt.waterTotalOf(total, target)}</Text>
        <Text tone="muted">{waterSheetLine(day, localDateKey(), fmt.liquidTotal(target), canMl > 0 ? fmt.liquid(canMl) : undefined)}</Text>
      </View>
      <TextField label={(oz ? tx("screens:log.water.customAmountFlOz") : tx("screens:log.water.customAmountMl"))} accessibilityLabel={tx("screens:log.water.customAmountSpoken", { unit: spokenWaterUnit(fmt.units.liquid) })} value={text} onChangeText={(t) => setText(t.replace(/\D/g, ""))} keyboardType="number-pad" placeholder={waterAmountPlaceholder(fmt.units.liquid)} autoFocus error={tried ? error : null} attempt={tried} returnKeyType="done" onSubmitEditing={() => add(Math.round(ml))} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {(oz ? [12, 24, 32] : [330, 750, 1000]).map((v) => {
          const amount = oz ? liquidToMl(v, "fl-oz") : v;
          return <Chip key={v} label={fmt.water(amount)} accessibilityLabel={fmt.waterSpoken(amount)} onPress={() => add(amount)} />;
        })}
      </View>
    </SheetScreen>
  );
}
