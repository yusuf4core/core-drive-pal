import { canFluidMl, ENERGY_FILLS, formatLitres } from "@4core/core/cores";
import { caffeineState, localDateKey, longDate } from "@4core/core/data";
import { draftFromEntry, draftsFromEntries, fuelDay, slotEntries, previousDay, type SlotSummary } from "@4core/core/fuel";
import { goalLabel, type GoalType } from "@4core/core/goals";
import type { LogEntry } from "@4core/core/log";
import { fmtGrams, fmtInt } from "@4core/core/simple";
import { router } from "expo-router";
import { Droplet, Ellipsis, Plus } from "lucide-react-native";
import { useMemo, useState } from "react";
import { ActionSheetIOS, Alert, Platform, Pressable, useWindowDimensions, View } from "react-native";
import { FoodRow } from "@/components/fuel/FoodRow";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { Bar, CalorieRing, EnergyOverNote, MacroBar, macroFigure } from "@/components/fuel/Visuals";
import { MealHeader, useLabelRows } from "@/components/LabelRows";
import { useFoodLog, useFuelActions, useTodayCores, useWater } from "@/data/fuel";
import { useCalorieChanges } from "@/data/weight";
import { useProfile } from "@/data/queries";
import { openConfirm } from "@/lib/log-draft";
import { Card, Chip, ListItem, ListItems, radius, Screen, space, Text, useColours, useToast } from "@/ui";
import { useFormat } from "@/lib/units";

const itemsText = (n: number) => `${n} ${n === 1 ? "item" : "items"} logged`;
import { MealsSkeleton } from "@/components/Skeletons";

export default function FuelScreen() {
  const fmt = useFormat();
  const c = useColours();
  const toast = useToast();
  const today = localDateKey();
  const [refreshing, setRefreshing] = useState(false);
  const profile = useProfile();
  const food = useFoodLog();
  const water = useWater();
  const { cores, refetch } = useTodayCores();
  const actions = useFuelActions();
  // At the largest text sizes the bars need the card’s full width, so they go below the ring.
  const stackTargets = useWindowDimensions().fontScale >= 1.35;

  const log = food.data ?? [];
  const day = useMemo(() => fuelDay(log, today), [log, today]);
  const todayEntries = useMemo(() => log.filter((e) => e.date === today), [log, today]);
  const change = useCalorieChanges().data?.findLast((x) => x.date >= previousDay(today, 3));
  const waterMl = (water.data ?? []).reduce((n, w) => n + w.amount_ml, 0);
  const canMl = canFluidMl(todayEntries);
  const targets = cores?.targets;
  const hydrationTotal = waterMl + canMl;
  const waterPct = targets ? Math.min(100, (hydrationTotal / targets.waterMl) * 100) : 0;
  const drinks = todayEntries.filter((e) => e.kind === "4core" || e.nutrients.caffeine > 0 || e.unit === "ml");
  const caffeine = todayEntries.reduce((n, e) => n + e.nutrients.caffeine, 0);
  const macros = targets
    ? [
        { label: "Protein", value: day.total.protein, target: targets.protein, colour: c.core.energy },
        { label: "Carbs", value: day.total.carbs, target: targets.carbs, colour: c.macroNeutral },
        { label: "Fat", value: day.total.fat, target: targets.fat, colour: c.macroNeutral },
      ]
    : [];
  // The three rows share one layout: if one figure would wrap, every figure goes under its label.
  const macroRows = useLabelRows(macros.map((m) => ({ label: m.label, value: fmt.hidden ? null : macroFigure(m.value, m.target) })));

  const refresh = async () => {
    setRefreshing(true);
    const results = await refetch();
    setRefreshing(false);
    if (results.some((r) => r.status === "rejected")) toast("Could not refresh. Check your connection.", "error");
  };

  const mealSummary = (s: SlotSummary) => (s.entries.length ? (fmt.hidden ? itemsText(s.entries.length) : `${fmt.energy(s.kcal)} · ${fmtGrams(s.protein)} protein`) : "Nothing logged");
  const edit = (e: LogEntry) => openConfirm({ drafts: [draftFromEntry(e, e.source)], meal: e.meal, date: e.date, editing: e });
  const copyYesterday = (s: SlotSummary) => {
    const entries = slotEntries(log, previousDay(today), s.slot);
    if (!entries.length) return toast(`Nothing logged for ${s.label.toLowerCase()} yesterday`);
    openConfirm({ drafts: draftsFromEntries(entries, "copy"), meal: s.slot, date: today });
  };
  const menu = (s: SlotSummary) => {
    const options = ["Copy from yesterday", "Copy a past meal", ...(s.entries.length ? ["Save as a meal"] : []), "Cancel"];
    const choose = (i: number) => {
      if (options[i] === "Copy from yesterday") copyYesterday(s);
      else if (options[i] === "Copy a past meal") router.push({ pathname: "/log/copy", params: { slot: s.slot } });
      else if (options[i] === "Save as a meal") router.push({ pathname: "/log/save-meal", params: { slot: s.slot, date: today } });
    };
    if (Platform.OS === "ios") ActionSheetIOS.showActionSheetWithOptions({ title: s.label, options, cancelButtonIndex: options.length - 1 }, choose);
    else Alert.alert(s.label, undefined, options.slice(0, -1).map((text, i) => ({ text, onPress: () => choose(i) })).concat({ text: "Cancel", onPress: () => undefined }));
  };

  return (
    <Screen nativeHeader logButton refreshing={refreshing} onRefresh={refresh}>
      <Text variant="label" tone="muted" style={{ marginTop: -space.sm }}>
        {longDate()}{profile.data?.goal ? ` · ${goalLabel(profile.data.goal as GoalType)}` : ""}
      </Text>

      <Card style={{ gap: space.lg }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md }}>
          <Text variant="heading" style={{ flexShrink: 1 }}>Daily targets</Text>
          <Pressable onPress={() => router.push("/targets")} accessibilityRole="link" accessibilityLabel="Edit daily targets" hitSlop={10} style={({ pressed }) => [{ minHeight: 32, justifyContent: "center" }, pressed && { opacity: 0.6 }]}>
            <Text variant="label" tone="accent">Edit</Text>
          </Pressable>
        </View>
        {targets ? (
          <View style={stackTargets ? { alignItems: "center", gap: space.xl } : { flexDirection: "row", alignItems: "center", gap: space.lg }}>
            <CalorieRing eaten={day.total.kcal} target={targets.kcal} size={stackTargets ? 184 : 156} />
            <View onLayout={macroRows.onLayout} style={stackTargets ? { alignSelf: "stretch", gap: space.md } : { flex: 1, minWidth: 0, gap: space.md }}>
              {macros.map((m) => (
                <MacroBar key={m.label} label={m.label} value={m.value} target={m.target} colour={m.colour} stacked={macroRows.stacked} />
              ))}
            </View>
          </View>
        ) : null}
        {targets ? (
          <View style={{ gap: space.xs }}>
            <EnergyOverNote kcal={day.total.kcal} kcalTarget={targets.kcal} />
            <Text variant="caption" tone="muted">{ENERGY_FILLS}</Text>
          </View>
        ) : null}
        {change ? <Text variant="caption" tone="muted">{change.message}</Text> : null}
      </Card>

      <SectionLabel right={day.count > 0 ? <Text variant="caption" tone="muted">{day.count} {day.count === 1 ? "item" : "items"}</Text> : undefined}>Today’s meals</SectionLabel>
      {day.count === 0 && !food.isPending ? <Text tone="muted">Nothing logged yet. Add your first meal. Search, quick add or use a saved meal.</Text> : null}
      {food.isPending ? <MealsSkeleton /> : null}
      {food.isPending ? null : day.slots.map((s) => {
        const hadYesterday = slotEntries(log, previousDay(today), s.slot).length > 0;
        return (
          <Card key={s.slot} style={{ gap: space.md, padding: space.lg }}>
            <MealHeader
              title={s.label}
              summary={mealSummary(s)}
              heading={
                <Pressable onPress={() => router.push({ pathname: "/log/food", params: { meal: s.slot } })} accessibilityRole="button" accessibilityLabel={`${s.label}. ${s.entries.length ? (fmt.hidden ? itemsText(s.entries.length) : `${fmt.energy(s.kcal)}, ${fmtGrams(s.protein)} protein`) : "Nothing logged"}. Add food`} style={{ flexGrow: 1, flexShrink: 1, minWidth: 0 }}>
                  <Text variant="heading">{s.label}</Text>
                  <Text variant="caption" tone="muted">{mealSummary(s)}</Text>
                </Pressable>
              }
              buttons={
                <>
                  <Pressable onPress={() => menu(s)} accessibilityRole="button" accessibilityLabel={`${s.label} options`} hitSlop={6} style={({ pressed }) => [{ width: 44, height: 44, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" }, pressed && { backgroundColor: c.pressed }]}>
                    <Ellipsis size={22} color={c.textMuted} />
                  </Pressable>
                  <Pressable onPress={() => router.push({ pathname: "/log/food", params: { meal: s.slot } })} accessibilityRole="button" accessibilityLabel={`Add to ${s.label}`} style={({ pressed }) => [{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: c.surface2 }, pressed && { opacity: 0.75 }]}>
                    <Plus size={16} color={c.text} />
                    <Text variant="label">Add</Text>
                  </Pressable>
                </>
              }
            />
            <ListItems>
              {s.entries.map((e) => (
                <ListItem key={e.id}>
                  <FoodRow entry={e} onEdit={() => edit(e)} onDelete={() => actions.removeFood(e)} />
                </ListItem>
              ))}
            </ListItems>
            {hadYesterday ? (
              <Pressable onPress={() => copyYesterday(s)} accessibilityRole="button" style={({ pressed }) => [{ alignSelf: "flex-start", minHeight: 40, justifyContent: "center", paddingHorizontal: space.xs }, pressed && { opacity: 0.6 }]}>
                <Text variant="label" tone="accent">Copy from yesterday</Text>
              </Pressable>
            ) : null}
          </Card>
        );
      })}

      <Card style={{ gap: space.md }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <Droplet size={18} color={c.core.hydration} />
            <Text variant="heading">Water</Text>
          </View>
          <Text variant="label" tone="accent">{Math.floor(waterPct)}% of target</Text>
        </View>
        <Text variant="title">{fmt.liquidTotal(hydrationTotal)} <Text variant="caption" tone="muted">/ {fmt.liquidTotal(targets?.waterMl ?? 0)}</Text></Text>
        <Bar pct={waterPct} colour={c.core.hydration} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          <WaterButton label="+250 ml" onPress={() => actions.addWater(250)} />
          <WaterButton label="+500 ml" onPress={() => actions.addWater(500)} />
          <WaterButton label="Custom" onPress={() => router.push("/log/water")} />
        </View>
        {canMl > 0 ? <Text variant="caption" tone="muted">Includes {canMl} ml from 4Core cans.</Text> : null}
        {drinks.length ? (
          <View style={{ gap: space.sm }}>
            <SectionLabel right={<Text variant="caption" tone={caffeine >= 300 ? "danger" : "muted"}>{fmtInt(caffeine)} / 400 mg caffeine</Text>}>Drinks</SectionLabel>
            <ListItems>
              {drinks.map((e) => (
                <ListItem key={e.id}>
                  <FoodRow entry={e} onEdit={() => edit(e)} onDelete={() => actions.removeFood(e)} />
                </ListItem>
              ))}
            </ListItems>
            {caffeine >= 300 ? <Text variant="caption" tone="danger">{caffeineState(caffeine).msg}</Text> : null}
          </View>
        ) : null}
        {(water.data ?? []).length ? (
          <View style={{ gap: space.sm }}>
            <Text variant="caption" tone="muted">Tap a glass to remove it.</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
              {(water.data ?? []).map((w) => (
                <Chip key={w.id} label={`${w.amount_ml} ml · ${new Date(w.logged_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`} onPress={() => actions.removeWater(w)} />
              ))}
            </View>
          </View>
        ) : null}
      </Card>
    </Screen>
  );
}

function WaterButton({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColours();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label === "Custom" ? "Custom water amount" : `Add ${label.slice(1)} water`} style={({ pressed }) => [{ minHeight: 44, paddingHorizontal: space.lg, borderRadius: radius.pill, justifyContent: "center", backgroundColor: c.surface2 }, pressed && { opacity: 0.75 }]}>
      <Text variant="label">{label}</Text>
    </Pressable>
  );
}
