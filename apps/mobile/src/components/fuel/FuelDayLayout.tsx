// Fuel with a day selector (FEATURES.fuelPastDay, a proposal for the owner). The same cards as Fuel on main, for any
// day from today back to the limit in packages/core/src/fuel-past-day.ts: today as before; yesterday with the same
// Add, edit and delete; older days to look at only. This file only lays out what it is given, so the preview
// (app/dev/fuel-past-day.tsx) shows every state with made-up data. The screen that feeds it is FuelDayScreen.tsx.
import { useHeaderHeight } from "expo-router/react-navigation";
import { t } from "@/lib/i18n";
import { canFluidMl, dayHydrationMl, ENERGY_FILLS } from "@4core/core/cores";
import { caffeineState } from "@4core/core/data";
import { addedLater, dayLine, dayLoad, dayTitle, dayView, emptyLine, laterLast, mealsHeading } from "@4core/core/fuel-past-day";
import { fuelDay, slotEntries, previousDay, waterQuickLabel, waterTargetLine, type SlotSummary } from "@4core/core/fuel";
import type { LogEntry } from "@4core/core/log";
import { fmtGrams, fmtInt } from "@4core/core/simple";
import { formatDate } from "@4core/core/i18n";
import { tapMoment } from "@4core/core/repeat-tap";
import { Droplet, Ellipsis, Plus } from "lucide-react-native";
import { useMemo, useRef, useState, type ComponentRef, type ComponentType, type ReactNode } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { DaySelector } from "@/components/fuel/DaySelector";
import type { FoodRowProps } from "@/components/fuel/FoodRowView";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { Bar, CalorieRing, EnergyOverNote, MacroBar, macroFigure } from "@/components/fuel/Visuals";
import { MealHeader, useLabelRows } from "@/components/LabelRows";
import { MealsSkeleton } from "@/components/Skeletons";
import { EmptyState } from "@/ui/EmptyState";
import { useReduceMotion } from "@/lib/motion";
import { useFormat } from "@/lib/units";
import { Card, Chip, duration, ease, edgesInWindow, ListItem, ListItems, radius, space, Text, touch, useColours, type ToastMeasure } from "@/ui";
import type { ClearOfRows } from "@4core/core/display";
import { aroundRefs, FirstWaterEntry, waterAddedClearOf, waterRemovedMeasure } from "@/components/fuel/water-added";

export type DayTargets = { kcal: number; protein: number; carbs: number; fat: number; waterMl: number };
export type DayWater = { id: string; amount_ml: number; logged_at: string };

export type FuelDayLayoutProps<W extends DayWater> = {
  day: string;
  today: string;
  /** The line under “Today”: the long date and the goal, as on main. */
  todayLine: string;
  /** Every recent entry (for “Copy from yesterday” on today); the day's own are picked from it with `entries`. */
  log: LogEntry[];
  entries: LogEntry[];
  loading: boolean;
  /** The day's food or water did not load: an error with Try again, never the empty state. */
  error?: boolean;
  water: W[];
  targets: DayTargets | null;
  /** The part of today's water target added for training (`LiveCores.waterTrainingMl`), for main's line under it. */
  waterTrainingMl?: number;
  /** The weekly check-in's note about a calorie change: today only, as on main. */
  change?: string | null;
  hint: boolean;
  /** Below the day (today only): `buttonRef` measures its button, which a water message keeps clear of (the waitlist). */
  footer?: (buttonRef: (v: ComponentRef<typeof View> | null) => void) => ReactNode;
  /**
   * How a logged food is drawn: FoodRow (with the swipe for Edit and Delete) on the real screen, FoodRowView (the same
   * row, no swipe) in the development preview, so the preview reaches no gesture code.
   */
  row: ComponentType<FoodRowProps>;
  on: {
    pickDay: (day: string | null) => void;
    step: (by: -1 | 1) => void;
    dismissHint: () => void;
    editTargets: () => void;
    add: (s: SlotSummary) => void;
    menu: (s: SlotSummary) => void;
    copyYesterday: (s: SlotSummary) => void;
    edit: (e: LogEntry) => void;
    remove: (e: LogEntry) => void;
    /** `clearOf`: the Glass and Bottle row's window edges, which the toast keeps clear of. */
    addWater: (ml: number, clearOf?: { top: number; bottom: number }) => void;
    /** `clearOf`: the Glass and Bottle row, for the toast after the water sheet closes. */
    customWater: (clearOf?: ClearOfRows | { top: number; bottom: number }) => void;
    /** `clearOf`: the water chips on screen and the total, which the Removed message keeps clear of. */
    removeWater: (w: W, clearOf?: ClearOfRows | ToastMeasure, tapAt?: number, position?: number, listTop?: number | null) => void;
    /** A tap on a row or glass on a day that can only be looked at: says why nothing happens. */
    readOnlyTap: (line: string) => void;
    retry: () => void;
  };
};

const itemsText = (n: number) => t("screens:tabs.fuel.itemLogged", { count: n });

export function FuelDayLayout<W extends DayWater>({ day, today, todayLine, log, entries, loading, error = false, water, targets, waterTrainingMl = 0, change, hint, footer, row: FoodRow, on }: FuelDayLayoutProps<W>) {
  const fmt = useFormat();
  const c = useColours();
  const still = useReduceMotion();
  const view = dayView(day, today);
  const isToday = view.today;
  const editable = view.editable;
  // Something added after its day ended shows no clock time, and comes last (addedLater, laterLast in core).
  const entryLater = (e: LogEntry) => addedLater(day, e.addedAt, e.time);
  const glassLater = (w: DayWater) => addedLater(day, w.logged_at);
  const readOnlyTap = () => on.readOnlyTap(dayLine(day, today) ?? "");
  // The day's figures, and anything that writes to it, only once the day has loaded: never zeros for a day that failed
  // or is still on its way.
  const load = dayLoad(loading, error);
  const ready = load === "ready";
  // At the largest text sizes the bars need the card’s full width, so they go below the ring.
  const stackTargets = useWindowDimensions().fontScale >= 1.35;

  const summary = useMemo(() => fuelDay(entries, day), [entries, day]);
  const canMl = canFluidMl(entries);
  const hydrationTotal = dayHydrationMl(water, entries);
  // Why today's target is above the rest-day one, as on main. It speaks about today, so an earlier day has none.
  const waterReason = isToday ? waterTargetLine(waterTrainingMl, fmt.liquid(waterTrainingMl)) : null;
  const waterPct = targets ? Math.min(100, (hydrationTotal / targets.waterMl) * 100) : 0;
  // Glass and Bottle: their toast goes above them, so a quick second tap lands on a button, not the toast.
  const waterRow = useRef<ComponentRef<typeof View> | null>(null);
  // Each entry's own view, so the Removed message knows when the tapped one has gone and measures the entries left.
  const waterChipViews = useRef(new Map<string, ComponentRef<typeof View>>());
  // The list of water entries: where its top is on screen at each tap says whether it has moved since the last removal
  // (repeat-tap.ts in core). Measured in the tap's handler, never while drawing.
  const waterList = useRef<ComponentRef<typeof View> | null>(null);
  const waterChipRef = (id: string) => (v: ComponentRef<typeof View> | null) => { if (v) waterChipViews.current.set(id, v); else waterChipViews.current.delete(id); };
  const waterTotal = useRef<ComponentRef<typeof View> | null>(null);
  const headerHeight = useHeaderHeight();
  // The Added message keeps clear of the water buttons, the entries (with room for the new one, or the first one's
  // place on a day with none) and the total, whichever way the water was added (waterAddedClearOf).
  const firstWaterEntry = useRef<ComponentRef<typeof View> | null>(null);
  // The Drinks rows, which both water messages keep clear of: the member may tap a drink next.
  const drinksBlock = useRef<ComponentRef<typeof View> | null>(null);
  // The card's heading with its “% of target”, and the words that give way first: the entries' hint, the can line and
  // the Drinks heading, for both water messages (WaterFigures).
  const waterHeader = useRef<ComponentRef<typeof View> | null>(null);
  const canNote = useRef<ComponentRef<typeof View> | null>(null);
  const waterHint = useRef<ComponentRef<typeof View> | null>(null);
  const drinksHeading = useRef<ComponentRef<typeof View> | null>(null);
  // What a member taps elsewhere on Fuel that a water message can lie over: each meal's buttons, rows and “Copy from
  // yesterday”, and the footer's button. Kept clear as the Drinks rows are (WaterFigures' `around`).
  // Made once and held in state, not read from a ref while drawing, so the React Compiler keeps this screen memoised.
  const [around] = useState(() => aroundRefs(new Map<string, ComponentRef<typeof View>>()));
  const figures = () => ({ header: waterHeader, total: waterTotal, canNote, hint: waterHint, drinks: drinksBlock, drinksHeading, around: around.views(), under: headerHeight });
  const clearOfAdded = () => waterAddedClearOf({ ...figures(), row: waterRow, chips: waterChipViews.current.values(), firstEntry: firstWaterEntry });
  const drinks = entries.filter((e) => e.kind === "4core" || e.nutrients.caffeine > 0 || e.unit === "ml");
  const caffeine = entries.reduce((n, e) => n + e.nutrients.caffeine, 0);
  const macros = targets
    ? [
        { label: t("screens:tabs.fuel.protein"), value: summary.total.protein, target: targets.protein, colour: c.core.energy },
        { label: t("screens:tabs.fuel.carbs"), value: summary.total.carbs, target: targets.carbs, colour: c.macroNeutral },
        { label: t("screens:tabs.fuel.fat"), value: summary.total.fat, target: targets.fat, colour: c.macroNeutral },
      ]
    : [];
  const macroRows = useLabelRows(macros.map((m) => ({ label: m.label, value: fmt.hidden ? null : macroFigure(m.value, m.target) })));
  const mealSummary = (s: SlotSummary) => (s.entries.length ? (fmt.hidden ? itemsText(s.entries.length) : t("screens:tabs.fuel.protein2", { energy: fmt.energy(s.kcal), grams: fmtGrams(s.protein) })) : t("screens:tabs.fuel.nothingLogged"));

  return (
    <>
      <DaySelector day={day} today={today} todayLine={todayLine} loaded={ready} onChange={on.pickDay} onStep={on.step} hint={hint} onDismissHint={on.dismissHint} />

      {ready ? (
        <View style={{ gap: space.lg }}>
          {/* The targets card stays in place when the day changes: the ring moves to the new figure as it does on main. */}
          <Card style={{ gap: space.lg }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md }}>
              <Text variant="heading" style={{ flexShrink: 1 }}>{t("screens:tabs.fuel.dailyTargets")}</Text>
              {/* Edit changes today's targets, so it is on today only. */}
              {view.editTargets ? (
                <Pressable onPress={on.editTargets} accessibilityRole="button" accessibilityLabel={t("screens:tabs.fuel.editDailyTargets")} hitSlop={10} style={({ pressed }) => [{ minHeight: 32, justifyContent: "center" }, pressed && { opacity: 0.6 }]}>
                  <Text variant="label" tone="accent">{t("screens:tabs.fuel.edit")}</Text>
                </Pressable>
              ) : null}
            </View>
            {targets ? (
              <View style={stackTargets ? { alignItems: "center", gap: space.xl } : { flexDirection: "row", alignItems: "center", gap: space.lg }}>
                <CalorieRing eaten={summary.total.kcal} target={targets.kcal} size={stackTargets ? 184 : 156} {...(isToday ? {} : { pastDay: dayTitle(day, today) })} />
                <View onLayout={macroRows.onLayout} style={stackTargets ? { alignSelf: "stretch", gap: space.md } : { flex: 1, minWidth: 0, gap: space.md }}>
                  {macros.map((m) => (
                    <MacroBar key={m.label} label={m.label} value={m.value} target={m.target} colour={m.colour} stacked={macroRows.stacked} />
                  ))}
                </View>
              </View>
            ) : null}
            {targets ? (
              <View style={{ gap: space.xs }}>
                {/* “Over by” is a note for today only: an earlier day is never told what it went over by. */}
                {view.overNote ? <EnergyOverNote kcal={summary.total.kcal} kcalTarget={targets.kcal} /> : null}
                <Text variant="caption" tone="muted">{isToday ? ENERGY_FILLS() : t("fuelPastDay:targetsNote")}</Text>
              </View>
            ) : null}
            {isToday && change ? <Text variant="caption" tone="muted">{change}</Text> : null}
          </Card>
        </View>
      ) : null}

      {/* Only the meals and water cross-fade when the day changes, so they read as a new day. Still with Reduce Motion. */}
      <Animated.View key={day} entering={still ? undefined : FadeIn.duration(duration.small).easing(ease.out)} style={{ gap: space.lg }}>
        {/* Not loaded: the error with Try again, or the skeleton, in place of the day's figures and every button. */}
        {load === "failed" ? <EmptyState title={t("fuelPastDay:loadFailed.title")} body={t("fuelPastDay:loadFailed.body")} action={{ label: t("fuelPastDay:loadFailed.retry"), onPress: on.retry }} /> : null}
        {load === "loading" ? <MealsSkeleton /> : null}
        {ready ? (
          <>
          <SectionLabel right={summary.count > 0 ? <Text variant="caption" tone="muted">{t("screens:tabs.fuel.itemCount", { count: summary.count })}</Text> : undefined}>{isToday ? t("screens:tabs.fuel.todaySMeals") : mealsHeading(day, today)}</SectionLabel>
          {summary.count === 0 ? <Text tone="muted">{isToday ? t("screens:tabs.fuel.nothingLoggedYetAddYour") : emptyLine(day, today)}</Text> : null}
          {summary.slots.map((s) => {
            const hadYesterday = isToday && slotEntries(log, previousDay(today), s.slot).length > 0;
            // A day that can only be looked at shows its meals that had anything, with nothing to tap.
            if (!editable && s.entries.length === 0) return null;
            return (
              <Card key={s.slot} style={{ gap: space.md, padding: space.lg }}>
                <MealHeader
                  title={s.label}
                  summary={mealSummary(s)}
                  heading={
                    <View accessible accessibilityRole="header" accessibilityLabel={t("screens:tabs.fuel.mealHeading", { label: s.label, value: s.entries.length ? (fmt.hidden ? itemsText(s.entries.length) : t("screens:tabs.fuel.energyProtein", { energy: fmt.energy(s.kcal), protein: fmtGrams(s.protein) })) : t("screens:tabs.fuel.nothingLogged") })} style={{ flexGrow: 1, flexShrink: 1, minWidth: 0 }}>
                      <Text variant="heading">{s.label}</Text>
                      <Text variant="caption" tone="muted">{mealSummary(s)}</Text>
                    </View>
                  }
                  buttons={
                    editable ? (
                      <>
                        <Pressable onPress={() => on.menu(s)} accessibilityRole="button" accessibilityLabel={t("screens:tabs.fuel.options", { label: s.label })} hitSlop={6} style={({ pressed }) => [{ width: 44, height: 44, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" }, pressed && { backgroundColor: c.pressed }]}>
                          <Ellipsis size={22} color={c.textMuted} />
                        </Pressable>
                        <Pressable onPress={() => on.add(s)} accessibilityRole="button" accessibilityLabel={t("screens:tabs.fuel.addTo", { label: s.label })} style={({ pressed }) => [{ minHeight: touch, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: c.surface2 }, pressed && { opacity: 0.75 }]}>
                          <Plus size={16} color={c.text} />
                          <Text variant="label">{t("screens:tabs.fuel.add")}</Text>
                        </Pressable>
                      </>
                    ) : null
                  }
                  buttonsRef={around.ref(`${s.slot}:buttons`)}
                />
                {/* The rows in a view of their own, the card's gap apart as before, so a water message keeps clear of them.
                    ListItems stays mounted while the meal is empty, so the first row added still animates in. */}
                <ListItems>
                  {s.entries.length ? (
                    <View ref={around.ref(`${s.slot}:rows`)} style={{ gap: space.md }}>
                      {laterLast(s.entries, entryLater).map((e) => (
                        <ListItem key={e.id}>
                          {editable ? <FoodRow entry={e} onEdit={() => on.edit(e)} onDelete={() => on.remove(e)} noTime={entryLater(e)} /> : <ReadOnly onTap={readOnlyTap}><FoodRow entry={e} onEdit={readOnlyTap} onDelete={readOnlyTap} readOnly noTime={entryLater(e)} /></ReadOnly>}
                        </ListItem>
                      ))}
                    </View>
                  ) : null}
                </ListItems>
                {hadYesterday ? (
                  <Pressable ref={around.ref(`${s.slot}:copy`)} onPress={() => on.copyYesterday(s)} accessibilityRole="button" style={({ pressed }) => [{ alignSelf: "flex-start", minHeight: touch, justifyContent: "center", paddingHorizontal: space.xs }, pressed && { opacity: 0.6 }]}>
                    <Text variant="label" tone="accent">{t("screens:tabs.fuel.copyFromYesterday")}</Text>
                  </Pressable>
                ) : null}
              </Card>
            );
          })}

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
            {editable ? (
              <View ref={waterRow} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
                <WaterButton label={waterQuickLabel("glass", fmt.liquid(250), fmt.waterSpoken(250)).label} a11y={waterQuickLabel("glass", fmt.liquid(250), fmt.waterSpoken(250)).spoken} onPress={() => on.addWater(250, clearOfAdded())} />
                <WaterButton label={waterQuickLabel("bottle", fmt.liquid(500), fmt.waterSpoken(500)).label} a11y={waterQuickLabel("bottle", fmt.liquid(500), fmt.waterSpoken(500)).spoken} onPress={() => on.addWater(500, clearOfAdded())} />
                <WaterButton label={t("screens:tabs.fuel.custom")} a11y={t("screens:tabs.fuel.customWaterAmount")} onPress={() => on.customWater(clearOfAdded())} />
              </View>
            ) : null}
            {canMl > 0 ? <View ref={canNote}><Text variant="caption" tone="muted" accessibilityLabel={t("screens:tabs.fuel.includesFrom4coreCans", { amount: fmt.waterSpoken(canMl) })}>{t("screens:tabs.fuel.includesFrom4coreCans", { amount: fmt.water(canMl) })}</Text></View> : null}
            {drinks.length ? (
              <View style={{ gap: space.sm }}>
                {/* The caffeine warning speaks about today, so an earlier day shows the total only, never in red. */}
                <View ref={drinksHeading}><SectionLabel right={<Text variant="caption" tone={view.caffeineWarning && caffeine >= 300 ? "danger" : "muted"}>{t("screens:tabs.fuel.n400MgCaffeine", { caffeine: fmtInt(caffeine) })}</Text>}>{t("screens:tabs.fuel.drinks")}</SectionLabel></View>
                <View ref={drinksBlock} style={{ gap: space.sm }}>
                  <ListItems>
                    {laterLast(drinks, entryLater).map((e) => (
                      <ListItem key={e.id}>
                        {editable ? <FoodRow entry={e} onEdit={() => on.edit(e)} onDelete={() => on.remove(e)} noTime={entryLater(e)} /> : <ReadOnly onTap={readOnlyTap}><FoodRow entry={e} onEdit={readOnlyTap} onDelete={readOnlyTap} readOnly noTime={entryLater(e)} /></ReadOnly>}
                      </ListItem>
                    ))}
                  </ListItems>
                </View>
                {view.caffeineWarning && caffeine >= 300 ? <Text variant="caption" tone="danger">{caffeineState(caffeine).msg}</Text> : null}
              </View>
            ) : null}
            {editable && !water.length ? <FirstWaterEntry refTo={firstWaterEntry} label={t("screens:tabs.fuel.glass", { amount: fmt.water(250), time: formatDate(new Date(), { hour: "2-digit", minute: "2-digit" }) })} hint inset={space.xl} /> : null}
            {water.length ? (
              <View style={{ gap: space.sm }}>
                {editable ? <View ref={waterHint}><Text variant="caption" tone="muted">{t("screens:tabs.fuel.tapAnEntryToRemove")}</Text></View> : null}
                <View ref={waterList} collapsable={false} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
                  {laterLast(water, glassLater).map((w, i) => {
                    const time = formatDate(new Date(w.logged_at), { hour: "2-digit", minute: "2-digit" });
                    const label = glassLater(w) ? fmt.water(w.amount_ml) : t("screens:tabs.fuel.glass", { amount: fmt.water(w.amount_ml), time });
                    // Read aloud as on main's Fuel: "500 millilitres", not "500 ml".
                    const spoken = glassLater(w) ? fmt.waterSpoken(w.amount_ml) : t("screens:tabs.fuel.glass", { amount: fmt.waterSpoken(w.amount_ml), time });
                    // On a day that can only be looked at a glass is plain text, not a chip that looks tappable.
                    return editable ? (
                      <View key={w.id} ref={waterChipRef(w.id)}><Chip label={label} accessibilityLabel={spoken} accessibilityHint={t("screens:tabs.fuel.removesThisEntry")} onPress={(e) => on.removeWater(w, waterRemovedMeasure({ ...figures(), row: waterRow, gone: () => !waterChipViews.current.has(w.id), entries: () => waterChipViews.current.values() }), tapMoment(e.nativeEvent.timestamp, performance.now()), i, edgesInWindow(waterList.current)?.top ?? null)} /></View>
                    ) : (
                      <ReadOnly key={w.id} onTap={readOnlyTap}>
                        <Text variant="caption" tone="muted" accessibilityLabel={spoken}>{label}</Text>
                      </ReadOnly>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </Card>
          </>
        ) : null}

        {isToday && footer ? footer(around.ref("waitlist")) : null}
      </Animated.View>
    </>
  );
}

/**
 * A row or glass on a day that can only be looked at: no press look, and a tap says why nothing happens (a toast with
 * the day's line). A screen reader reads it as the text it holds.
 */
function ReadOnly({ onTap, children }: { onTap: () => void; children: ReactNode }) {
  return (
    <Pressable onPress={onTap} accessible={false}>
      {children}
    </Pressable>
  );
}

function WaterButton({ label, a11y, onPress }: { label: string; a11y: string; onPress: () => void }) {
  const c = useColours();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y} style={({ pressed }) => [{ minHeight: 44, paddingHorizontal: space.lg, paddingVertical: space.xs, borderRadius: radius.inner, justifyContent: "center", backgroundColor: c.surface2 }, pressed && { opacity: 0.75 }]}>
      <Text variant="label">{label}</Text>
    </Pressable>
  );
}
