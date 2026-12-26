import { t } from "@/lib/i18n";
import { canFluidMl, dayHydrationMl, ENERGY_FILLS } from "@4core/core/cores";
import { caffeineState, localDateKey, longDate } from "@4core/core/data";
import { draftFromEntry, draftsFromEntries, fuelDay, slotEntries, previousDay, waterQuickLabel, waterTargetLine, type SlotSummary } from "@4core/core/fuel";
import { goalLabel, type GoalType } from "@4core/core/goals";
import { mealMenu, pickedKey, type MealMenuKey } from "@4core/core/meal-menu";
import type { LogEntry } from "@4core/core/log";
import { fmtGrams, fmtInt } from "@4core/core/simple";
import { router } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { Droplet, Ellipsis, Plus } from "lucide-react-native";
import { useMemo, useRef, type ComponentRef } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
import { FoodRow } from "@/components/fuel/FoodRow";
import { FuelCard } from "@/components/fuel/FuelCard";
import { CollectionStrip } from "@/components/collections/CollectionStrip";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { Bar, CalorieRing, EnergyOverNote, MacroBar, macroFigure } from "@/components/fuel/Visuals";
import { MealHeader, useLabelRows } from "@/components/LabelRows";
import { useFoodLog, useFuelActions, useTodayCores, useWater } from "@/data/fuel";
import { useCalorieChanges } from "@/data/weight";
import { useProfile } from "@/data/queries";
import { openConfirm } from "@/lib/log-draft";
import { Card, Chip, ListItem, ListItems, radius, Screen, space, Text, touch, useColours, useToast, edgesInWindow } from "@/ui";
import { chipsAfterRemoval } from "@4core/core/display";
import { tapMoment } from "@4core/core/repeat-tap";
import { FirstWaterEntry, waterAddedClearOf, waterRemovedClearOf, waterSheetParams } from "@/components/fuel/water-added";
import { showOptions } from "@/ui/OptionSheet";
import { useFormat } from "@/lib/units";

const itemsText = (n: number) => t("screens:tabs.fuel.itemLogged", { count: n });
import { MealsSkeleton } from "@/components/Skeletons";
import { locale } from "@4core/core/i18n";
import { usePullRefresh } from "@/lib/pull-refresh";
import { FuelDayScreen } from "@/components/fuel/FuelDayScreen";
import { FEATURES } from "@/lib/features";

export default function FuelScreen() {
  // Fuel with a day selector is a proposal behind a flag. Off: Fuel below, exactly as on main.
  return FEATURES.fuelPastDay ? <FuelDayScreen /> : <ClassicFuelScreen />;
}

/** Fuel as on main. Its body is pinned by tests/fuel-past-day-flag.test.ts. */
function ClassicFuelScreen() {
  const fmt = useFormat();
  const c = useColours();
  const toast = useToast();
  const today = localDateKey();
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
  const canMl = canFluidMl(todayEntries);
  const targets = cores?.targets;
  const hydrationTotal = dayHydrationMl(water.data ?? [], todayEntries);
  // Why today’s target is above the rest-day one, so a moving target is never a surprise.
  const waterReason = cores ? waterTargetLine(cores.waterTrainingMl, fmt.liquid(cores.waterTrainingMl)) : null;
  const waterPct = targets ? Math.min(100, (hydrationTotal / targets.waterMl) * 100) : 0;
  // Glass and Bottle: their toast goes above them, so a quick second tap lands on a button, not the toast.
  const waterRow = useRef<ComponentRef<typeof View> | null>(null);
  // The Added message keeps clear of the water buttons, the entries (with room for the new one, or the first one's
  // place on a day with none) and the total, as the Removed message does, whichever way the water was added.
  const firstWaterEntry = useRef<ComponentRef<typeof View> | null>(null);
  // The Drinks rows (not their heading) and the entries' block (its “Tap a water entry” line and the chips), which the Added message keeps
  // clear of too: the member may tap a drink or an entry next.
  const drinksBlock = useRef<ComponentRef<typeof View> | null>(null);
  const waterEntries = useRef<ComponentRef<typeof View> | null>(null);
  // The card's heading with its “% of target”, the can line and the entries' hint, for both water messages (WaterFigures).
  const waterHeader = useRef<ComponentRef<typeof View> | null>(null);
  const canNote = useRef<ComponentRef<typeof View> | null>(null);
  const waterHint = useRef<ComponentRef<typeof View> | null>(null);
  const figures = () => ({ header: waterHeader, total: waterTotal, canNote, under: headerHeight });
  const clearOfAdded = () => waterAddedClearOf({ ...figures(), row: waterRow, chips: waterChipViews.current.values(), firstEntry: firstWaterEntry, rows: [drinksBlock, waterEntries] });
  // `tapAt`: when the button was touched, so a second tap made before this one showed adds nothing more (repeat-tap.ts in core).
  const addWater = (ml: number, tapAt: number) => actions.addWater(ml, undefined, clearOfAdded(), tapAt);
  // The water entries: the Removed message keeps clear of every chip on screen and of the total and its bar, so the next
  // tap removes, never undoes, and the new total shows (toastBottomAmongRows).
  // Each entry's own view, so the Removed message measures the entries as they will be once the tapped one is gone
  // (chipsAfterRemoval): the chip being removed is not a chip to keep clear of.
  const waterChipViews = useRef(new Map<string, ComponentRef<typeof View>>());
  const waterChipRef = (id: string) => (v: ComponentRef<typeof View> | null) => { if (v) waterChipViews.current.set(id, v); else waterChipViews.current.delete(id); };
  const waterChipsAfter = (id: string) => chipsAfterRemoval([...waterChipViews.current].map(([key, v]) => ({ key, edges: edgesInWindow(v) })), id);
  const waterTotal = useRef<ComponentRef<typeof View> | null>(null);
  const headerHeight = useHeaderHeight();
  const removeWater = (w: Parameters<typeof actions.removeWater>[0]) => actions.removeWater(w, waterRemovedClearOf({ ...figures(), row: waterRow, rows: [drinksBlock, waterHint], entriesAfter: waterChipsAfter(w.id) }));
  const drinks = todayEntries.filter((e) => e.kind === "4core" || e.nutrients.caffeine > 0 || e.unit === "ml");
  const caffeine = todayEntries.reduce((n, e) => n + e.nutrients.caffeine, 0);
  const macros = targets
    ? [
        { label: t("screens:tabs.fuel.protein"), value: day.total.protein, target: targets.protein, colour: c.core.energy },
        { label: t("screens:tabs.fuel.carbs"), value: day.total.carbs, target: targets.carbs, colour: c.macroNeutral },
        { label: t("screens:tabs.fuel.fat"), value: day.total.fat, target: targets.fat, colour: c.macroNeutral },
      ]
    : [];
  // The three rows share one layout: if one figure would wrap, every figure goes under its label.
  const macroRows = useLabelRows(macros.map((m) => ({ label: m.label, value: fmt.hidden ? null : macroFigure(m.value, m.target) })));

  // Pull to refresh: the spinner, its time limit and the one message if it fails (lib/pull-refresh.ts).
  const { refreshing, refresh } = usePullRefresh(() => [refetch()], () => t("errors:tabs.fuel.couldNotRefreshCheckYour"));

  const mealSummary = (s: SlotSummary) => (s.entries.length ? (fmt.hidden ? itemsText(s.entries.length) : t("screens:tabs.fuel.protein2", { energy: fmt.energy(s.kcal), grams: fmtGrams(s.protein) })) : t("screens:tabs.fuel.nothingLogged"));
  const edit = (e: LogEntry) => openConfirm({ drafts: [draftFromEntry(e, e.source)], meal: e.meal, date: e.date, editing: e });
  const copyYesterday = (s: SlotSummary) => {
    const entries = slotEntries(log, previousDay(today), s.slot);
    if (!entries.length) return toast(t("screens:tabs.fuel.nothingLoggedForYesterday", { label: s.label.toLowerCase() }));
    openConfirm({ drafts: draftsFromEntries(entries, "copy"), meal: s.slot, date: today });
  };
  const menu = (s: SlotSummary) => {
    // Each pick is found by its key, so a label is always paired with its own action (meal-menu.ts in core).
    const picks = mealMenu(s.entries.length);
    const run: Record<MealMenuKey, () => void> = {
      copyYesterday: () => copyYesterday(s),
      copyPast: () => router.push({ pathname: "/log/copy", params: { slot: s.slot } }),
      saveMeal: () => router.push({ pathname: "/log/save-meal", params: { slot: s.slot, date: today } }),
    };
    const choose = (i: number) => {
      const key = pickedKey(picks, i);
      if (key) run[key]();
    };
    // Every pick, then Cancel, on both phones (ui/OptionSheet.tsx).
    showOptions({ title: s.label, options: picks.map((p, i) => ({ label: p.label, onPress: () => choose(i) })) });
  };

  return (
    <Screen nativeHeader logButton clearToast refreshing={refreshing} onRefresh={refresh}>
      <Text variant="label" tone="muted" style={{ marginTop: -space.sm }}>
        {longDate()}{profile.data?.goal ? ` · ${goalLabel(profile.data.goal as GoalType)}` : ""}
      </Text>

      <Card style={{ gap: space.lg }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md }}>
          <Text variant="heading" style={{ flexShrink: 1 }}>{t("screens:tabs.fuel.dailyTargets")}</Text>
          <Pressable onPress={() => router.push("/targets")} accessibilityRole="button" accessibilityLabel={t("screens:tabs.fuel.editDailyTargets")} hitSlop={10} style={({ pressed }) => [{ minHeight: 32, justifyContent: "center" }, pressed && { opacity: 0.6 }]}>
            <Text variant="label" tone="accent">{t("screens:tabs.fuel.edit")}</Text>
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
            <Text variant="caption" tone="muted">{ENERGY_FILLS()}</Text>
          </View>
        ) : null}
        {change ? <Text variant="caption" tone="muted">{change.message}</Text> : null}
      </Card>

      <SectionLabel right={day.count > 0 ? <Text variant="caption" tone="muted">{t("screens:tabs.fuel.itemCount", { count: day.count })}</Text> : undefined}>{t("screens:tabs.fuel.todaySMeals")}</SectionLabel>
      {day.count === 0 && !food.isPending ? <Text tone="muted">{t("screens:tabs.fuel.nothingLoggedYetAddYour")}</Text> : null}
      {food.isPending ? <MealsSkeleton /> : null}
      {food.isPending ? null : day.slots.map((s) => {
        const hadYesterday = slotEntries(log, previousDay(today), s.slot).length > 0;
        return (
          <Card key={s.slot} style={{ gap: space.md, padding: space.lg }}>
            <MealHeader
              title={s.label}
              summary={mealSummary(s)}
              heading={
                // A heading, not a second Add button: Add beside it opens food search. Its label carries the summary.
                <View accessible accessibilityRole="header" accessibilityLabel={t("screens:tabs.fuel.mealHeading", { label: s.label, value: s.entries.length ? (fmt.hidden ? itemsText(s.entries.length) : t("screens:tabs.fuel.energyProtein", { energy: fmt.energy(s.kcal), protein: fmtGrams(s.protein) })) : t("screens:tabs.fuel.nothingLogged") })} style={{ flexGrow: 1, flexShrink: 1, minWidth: 0 }}>
                  <Text variant="heading">{s.label}</Text>
                  <Text variant="caption" tone="muted">{mealSummary(s)}</Text>
                </View>
              }
              buttons={
                <>
                  <Pressable onPress={() => menu(s)} accessibilityRole="button" accessibilityLabel={t("screens:tabs.fuel.options", { label: s.label })} hitSlop={6} style={({ pressed }) => [{ width: 44, height: 44, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" }, pressed && { backgroundColor: c.pressed }]}>
                    <Ellipsis size={22} color={c.textMuted} />
                  </Pressable>
                  <Pressable onPress={() => router.push({ pathname: "/log/food", params: { meal: s.slot } })} accessibilityRole="button" accessibilityLabel={t("screens:tabs.fuel.addTo", { label: s.label })} style={({ pressed }) => [{ minHeight: touch, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: c.surface2 }, pressed && { opacity: 0.75 }]}>
                    <Plus size={16} color={c.text} />
                    <Text variant="label">{t("screens:tabs.fuel.add")}</Text>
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
              <Pressable onPress={() => copyYesterday(s)} accessibilityRole="button" style={({ pressed }) => [{ alignSelf: "flex-start", minHeight: touch, justifyContent: "center", paddingHorizontal: space.xs }, pressed && { opacity: 0.6 }]}>
                <Text variant="label" tone="accent">{t("screens:tabs.fuel.copyFromYesterday")}</Text>
              </Pressable>
            ) : null}
          </Card>
        );
      })}

      <CollectionStrip area="fuel" />

      <Card style={{ gap: space.md }}>
        <View ref={waterHeader} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <Droplet size={18} color={c.core.hydration} />
            <Text variant="heading">{t("screens:tabs.fuel.water")}</Text>
          </View>
          <Text variant="label" tone="accent">{t("screens:tabs.fuel.ofTarget", { waterPct: fmt.waterPercent(hydrationTotal, targets?.waterMl ?? 0) })}</Text>
        </View>
        <View ref={waterTotal} style={{ gap: space.md }}>
          <Text variant="title" accessibilityLabel={fmt.waterOfSpoken(hydrationTotal, targets?.waterMl ?? 0)}>{fmt.waterTotalOf(hydrationTotal, targets?.waterMl ?? 0)} <Text variant="caption" tone="muted">/ {fmt.liquidTotal(targets?.waterMl ?? 0)}</Text></Text>
          {waterReason ? <Text variant="caption" tone="muted">{waterReason}</Text> : null}
          <Bar pct={waterPct} colour={c.core.hydration} />
        </View>
        <View ref={waterRow} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {/* A glass and a bottle, said on the button, so the amounts read the same in ml and fl oz. */}
          <WaterButton label={waterQuickLabel("glass", fmt.liquid(250), fmt.waterSpoken(250)).label} a11y={waterQuickLabel("glass", fmt.liquid(250), fmt.waterSpoken(250)).spoken} onPress={(at) => addWater(250, at)} />
          <WaterButton label={waterQuickLabel("bottle", fmt.liquid(500), fmt.waterSpoken(500)).label} a11y={waterQuickLabel("bottle", fmt.liquid(500), fmt.waterSpoken(500)).spoken} onPress={(at) => addWater(500, at)} />
          <WaterButton label={t("screens:tabs.fuel.custom")} a11y={t("screens:tabs.fuel.customWaterAmount")} onPress={() => router.push({ pathname: "/log/water", params: waterSheetParams(clearOfAdded()) })} />
        </View>
        {canMl > 0 ? <View ref={canNote}><Text variant="caption" tone="muted" accessibilityLabel={t("screens:tabs.fuel.includesFrom4coreCans", { amount: fmt.waterSpoken(canMl) })}>{t("screens:tabs.fuel.includesFrom4coreCans", { amount: fmt.water(canMl) })}</Text></View> : null}
        {drinks.length ? (
          <View style={{ gap: space.sm }}>
            <SectionLabel right={<Text variant="caption" tone={caffeine >= 300 ? "danger" : "muted"}>{t("screens:tabs.fuel.n400MgCaffeine", { caffeine: fmtInt(caffeine) })}</Text>}>{t("screens:tabs.fuel.drinks")}</SectionLabel>
            <View ref={drinksBlock} style={{ gap: space.sm }}>
              <ListItems>
                {drinks.map((e) => (
                  <ListItem key={e.id}>
                    <FoodRow entry={e} onEdit={() => edit(e)} onDelete={() => actions.removeFood(e)} />
                  </ListItem>
                ))}
              </ListItems>
            </View>
            {caffeine >= 300 ? <Text variant="caption" tone="danger">{caffeineState(caffeine).msg}</Text> : null}
          </View>
        ) : null}
        {!(water.data ?? []).length ? <FirstWaterEntry refTo={firstWaterEntry} label={t("screens:tabs.fuel.glass", { amount: fmt.water(250), time: new Date().toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" }) })} hint inset={space.xl} /> : null}
        {(water.data ?? []).length ? (
          <View ref={waterEntries} style={{ gap: space.sm }}>
            <View ref={waterHint}><Text variant="caption" tone="muted">{t("screens:tabs.fuel.tapAnEntryToRemove")}</Text></View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
              {(water.data ?? []).map((w) => (
                <View key={w.id} ref={waterChipRef(w.id)}><Chip label={t("screens:tabs.fuel.glass", { amount: fmt.water(w.amount_ml), time: new Date(w.logged_at).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" }) })} accessibilityLabel={t("screens:tabs.fuel.glass", { amount: fmt.waterSpoken(w.amount_ml), time: new Date(w.logged_at).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" }) })} accessibilityHint={t("screens:tabs.fuel.removesThisEntry")} onPress={() => removeWater(w)} /></View>
              ))}
            </View>
          </View>
        ) : null}
      </Card>

      <FuelCard />
    </Screen>
  );
}

/** `onPress` gets when the button was touched (tapMoment in core), so a repeat made before the result showed can be told apart. */
function WaterButton({ label, a11y, onPress }: { label: string; a11y: string; onPress: (tapAt: number) => void }) {
  const c = useColours();
  return (
    <Pressable onPress={(e) => onPress(tapMoment(e.nativeEvent.timestamp, performance.now()))} accessibilityRole="button" accessibilityLabel={a11y} style={({ pressed }) => [{ minHeight: 44, paddingHorizontal: space.lg, paddingVertical: space.xs, borderRadius: radius.inner, justifyContent: "center", backgroundColor: c.surface2 }, pressed && { opacity: 0.75 }]}>
      <Text variant="label">{label}</Text>
    </Pressable>
  );
}
