import { t } from "@/lib/i18n";
import { localDateKey } from "@4core/core/data";
import { draftFromEntry, draftFromFood, draftsFromEntries, logResultLine, logResultSpoken, logSheetSearch, logSheetStart, slotForHour, waterQuickLabel, yesterdaySlots, type LogResult } from "@4core/core/fuel";
import { fmtInt } from "@4core/core/simple";
import { logWorkoutTile, nextUpSession } from "@4core/core/next-up";
import { todaysIntervalsDay } from "@4core/core/intervals";
import { EMPTY_DAY, FREE_PROGRAMME } from "@4core/core/workout-templates";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { BedDouble, Camera, Copy, Droplet, Dumbbell, Footprints, MessageSquareText, PenLine, Repeat, ScanBarcode, Scale, Search, Sparkles, Timer, Utensils } from "lucide-react-native";
import { useMemo, useState, type ReactNode } from "react";
import { Pressable, TextInput, View } from "react-native";
import { SectionLabel, SheetScreen } from "@/components/fuel/SheetScreen";
import { useBeginWorkout } from "@/components/train/useBeginWorkout";
import { useAiGate } from "@/data/coach";
import { useActivePlan, useWeekWorkouts } from "@/data/queries";
import { useLive } from "@/lib/live-workout";
import { useWeekSetting } from "@/lib/prefs";
import { useFoodLog, useFuelActions, useSavedFoods, useSavedMeals, useTodayCores, useWater } from "@/data/fuel";
import { FEATURES } from "@/lib/features";
import { useFuelPickedDay } from "@/lib/fuel-day";
import { useHoldPlusLogToday } from "@/lib/plus-log-today";
import { forgottenMeal, plusLogPill } from "@4core/core/fuel-past-day";
import { PlusLogDayLine } from "@/components/fuel/DaySelector";
import { openConfirm } from "@/lib/log-draft";
import { useFormat } from "@/lib/units";
import { ChevronRight, fonts, radius, space, Text, useColours } from "@/ui";
import { useKeepStreakLine } from "@/components/fuel/useKeepStreakLine";
import { spokenLine } from "@4core/core/spoken-text";
import { dayHydrationMl, hydrationPartsMl } from "@4core/core/cores";

/**
 * What + Log opens. Search across foods, saved meals and exercises, with recents and saved meals at the top.
 * Speed: water is one tap here, and yesterday's meals and recent foods open the confirm sheet in one tap.
 */
export default function LogSheet() {
  const fmt = useFormat();
  const c = useColours();
  const today = localDateKey();
  const meal = slotForHour(new Date().getHours());
  const [query, setQuery] = useState("");
  const food = useFoodLog();
  const savedMeals = useSavedMeals();
  const savedFoods = useSavedFoods();
  const water = useWater();
  const { cores } = useTodayCores();
  const actions = useFuelActions();
  const ai = useAiGate();
  const plan = useActivePlan();
  const week = useWeekWorkouts();
  const weekSetting = useWeekSetting();
  const live = useLive();
  const begin = useBeginWorkout();

  // + Log always adds to today. Opened from Fuel while Fuel shows yesterday (FEATURES.fuelPastDay) it says so at the top,
  // with one tap to Fuel's own Add for yesterday instead: food only.
  const { from } = useLocalSearchParams<{ from?: string }>();
  const pill = plusLogPill(useFuelPickedDay(), from === "fuel", today);
  // The sheets opened from here say “Adding to today” too, and so does the toast after logging.
  useHoldPlusLogToday(pill !== null);

  const log = food.data ?? [];
  const start = useMemo(() => logSheetStart({ log, savedMeals: savedMeals.data ?? [] }), [log, savedMeals.data]);
  const results = useMemo(() => logSheetSearch(query, { log, savedMeals: savedMeals.data ?? [], savedFoods: savedFoods.data ?? [] }), [query, log, savedMeals.data, savedFoods.data]);
  const yesterday = useMemo(() => yesterdaySlots(log, today), [log, today]);
  // The day's water as Fuel and the Hydration core count it: glasses and 4Core cans, one total everywhere.
  const waterMl = useMemo(() => dayHydrationMl(water.data ?? [], log.filter((e) => e.date === today)), [water.data, log, today]);
  // The amounts Fuel lists for it: in fl oz the total is their shown sum, as on Fuel (hydrationPartsMl in core).
  const waterParts = useMemo(() => hydrationPartsMl(water.data ?? [], log.filter((e) => e.date === today)), [water.data, log, today]);
  // What Start workout does, said on the tile: today’s session, the next one on a rest day, or an empty workout.
  const programme = plan.data?.programme ?? null;
  const next = programme ? nextUpSession(programme, week.data ?? [], new Date(), plan.data?.plan.created_at ?? null, weekSetting) : null;
  // Ready once the plan (or its absence) and this week's workouts are known: before that, the tile opens Train.
  const workout = logWorkoutTile(next, live ? { title: live.title } : null, plan.isSuccess && week.isSuccess);
  // The intervals timer tile names today's planned intervals when there is one, so it reads as the same session.
  const timerDay = FEATURES.cardioIntervals && programme ? todaysIntervalsDay(programme, week.data ?? [], new Date(), plan.data?.plan.created_at ?? null, weekSetting) : null;
  const startWorkout = () => {
    router.dismissAll();
    // “Opens your plan”: the Plan side of Train, whichever side was last shown.
    if (workout.kind === "train") router.navigate({ pathname: "/train", params: { show: "plan" } });
    else if (workout.kind === "resume") router.push("/logger");
    else if (workout.kind === "empty") begin(EMPTY_DAY, FREE_PROGRAMME);
    else if (workout.dayId) router.push({ pathname: "/session/[dayId]", params: { dayId: workout.dayId } });
  };

  const go = (href: Href) => router.push(href);
  const pick = (r: LogResult) => {
    if (r.kind === "recent") openConfirm({ drafts: [draftFromEntry(r.entry, "copy")], meal, date: today });
    else if (r.kind === "saved-meal") openConfirm({ drafts: draftsFromEntries(r.meal.items, "saved-meal"), meal: r.meal.meal ?? meal, date: today });
    else if (r.kind === "food") openConfirm({ drafts: [draftFromFood(r.food, "search", { shared: r.shared })], meal, date: today });
    else {
      router.dismissAll();
      router.navigate("/train");
    }
  };

  return (
    <SheetScreen title={t("screens:log.index.log")}>
      {pill ? <PlusLogDayLine text={pill.text} action={pill.action} onPress={() => router.replace({ pathname: "/log/food", params: { meal: forgottenMeal(food.data ?? [], pill.day), date: pill.day } })} /> : null}
      <StreakLine />
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 48, borderRadius: radius.inner, backgroundColor: c.surface2, paddingHorizontal: space.md }}>
        <Search size={18} color={c.textMuted} />
        <TextInput
          accessibilityLabel={t("screens:log.index.searchEverything")}
          placeholder={t("screens:log.index.foodSavedMealsOrExercises")}
          placeholderTextColor={c.textMuted}
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
          clearButtonMode="while-editing"
          autoCorrect={false}
          style={{ flex: 1, color: c.text, fontFamily: fonts.body, fontSize: 16, paddingVertical: space.md }}
        />
      </View>

      {query.trim() ? (
        <View style={{ gap: space.sm }}>
          {results.length ? (
            results.map((r) => <ResultRow key={`${r.kind}-${r.id}`} result={r} onPress={() => pick(r)} />)
          ) : (
            <Text tone="muted">{t("screens:log.index.noMatchesTryBananaBench")}</Text>
          )}
          <Row icon={<Search size={20} color={c.accentText} />} title={t("screens:log.index.searchAllFoodsFor", { query: query.trim() })} detail={t("screens:log.index.ourFoodsAndOpenFood")} onPress={() => go({ pathname: "/log/food", params: { meal, q: query.trim() } })} />
        </View>
      ) : (
        <>
          <View style={{ gap: space.md, borderRadius: radius.inner, backgroundColor: c.surface2, padding: space.md }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
              <Droplet size={22} color={c.core.hydration} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" accessibilityRole="header">{t("screens:log.index.addWater")}</Text>
                <Text variant="caption" tone="muted" accessibilityLabel={cores ? t("screens:log.index.ofToday", { total: fmt.waterTotalOfSpoken(waterMl, cores.targets.waterMl, waterParts), target: fmt.waterSpoken(cores.targets.waterMl) }) : t("screens:log.index.today", { total: fmt.waterTotalSpoken(waterMl, waterParts) })}>{cores ? t("screens:log.index.ofToday", { total: fmt.waterTotalOf(waterMl, cores.targets.waterMl, waterParts), target: fmt.liquidTotal(cores.targets.waterMl) }) : t("screens:log.index.today", { total: fmt.waterTotal(waterMl, waterParts) })}</Text>
              </View>
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
              {/* A glass and a bottle, said on the button, so the amounts read the same in ml and fl oz. */}
              <Pill label={waterQuickLabel("glass", fmt.liquid(250), fmt.waterSpoken(250)).label} accessibilityLabel={waterQuickLabel("glass", fmt.liquid(250), fmt.waterSpoken(250)).spoken} testID="water-250" onPress={() => actions.addWater(250)} />
              <Pill label={waterQuickLabel("bottle", fmt.liquid(500), fmt.waterSpoken(500)).label} accessibilityLabel={waterQuickLabel("bottle", fmt.liquid(500), fmt.waterSpoken(500)).spoken} testID="water-500" onPress={() => actions.addWater(500)} />
              <Pill label={t("screens:log.index.custom")} accessibilityLabel={t("screens:tabs.fuel.customWaterAmount")} testID="water-custom" onPress={() => go("/log/water")} />
            </View>
          </View>

          {yesterday.length ? (
            <View style={{ gap: space.sm }}>
              <SectionLabel>{t("screens:log.index.copyYesterday")}</SectionLabel>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
                {yesterday.map((s) => (
                  <Pill
                    key={s.slot}
                    onSheet
                    testID={`copy-yesterday-${s.slot}`}
                    label={`${s.label} · ${fmt.energy(s.kcal)}`}
                    accessibilityLabel={t("screens:log.index.copyYesterdaySItems", { label: s.label.toLowerCase(), count: s.entries.length, energy: fmt.energy(s.kcal) })}
                    onPress={() => openConfirm({ drafts: draftsFromEntries(s.entries, "copy"), meal: s.slot, date: today })}
                  />
                ))}
              </View>
            </View>
          ) : null}

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            <Tile icon={<ScanBarcode size={22} color={c.accentText} />} title={t("screens:log.index.scanBarcode")} detail={t("screens:log.index.freeAlways")} onPress={() => go({ pathname: "/log/scan", params: { meal } })} />
            <Tile icon={<PenLine size={22} color={c.accentText} />} title={t("screens:log.index.quickAdd")} detail={t("screens:log.index.caloriesAndMacros")} onPress={() => go({ pathname: "/log/food", params: { meal, tab: "quick" } })} />
            <Tile icon={<Copy size={22} color={c.accentText} />} title={t("screens:log.index.copyAMeal")} detail={t("screens:log.index.fromTheLastTwoWeeks")} onPress={() => go({ pathname: "/log/copy", params: { slot: meal } })} />
            <Tile icon={<Utensils size={22} color={c.accentText} />} title={t("screens:log.index.searchFood")} detail={t("screens:log.index.ukFoodsAndBarcodes")} onPress={() => go({ pathname: "/log/food", params: { meal } })} />
            <Tile icon={<Dumbbell size={22} color={c.core.performance} />} title={workout.title} detail={workout.detail} testID="log-start-workout" onPress={startWorkout} />
            <Tile icon={<Footprints size={22} color={c.core.performance} />} title={t("screens:log.index.recordARun")} detail={t("screens:log.index.runWalkOrRideWith")} onPress={() => { router.dismissAll(); router.push("/run"); }} />
            {FEATURES.cardioIntervals ? <Tile icon={<Repeat size={22} color={c.core.performance} />} title={t("intervals:entry.logTile")} detail={timerDay ? t("intervals:entry.logTileToday", { title: timerDay.title }) : t("intervals:entry.logTileDetail")} onPress={() => { router.dismissAll(); router.push("/intervals"); }} /> : null}
            <Tile icon={<Timer size={22} color={c.core.performance} />} title={t("screens:log.index.logActivity")} detail={t("screens:log.index.swimPadelYogaAndMore")} onPress={() => go("/log/activity")} />
            <Tile icon={<BedDouble size={22} color={c.core.recovery} />} title={t("screens:log.index.logSleep")} detail={t("screens:log.index.lastNight")} onPress={() => go("/log/sleep")} />
            <Tile icon={<Scale size={22} color={c.core.energy} />} title={t("screens:log.index.logWeight")} detail={t("screens:log.index.onlyYouSeeIt")} onPress={() => go("/log/weight")} />
          </View>

          {/* AI: the coach, Describe a meal, a photo of a meal and Describe a workout. Each asks for consent the first time. */}
          {FEATURES.describeMeal ? (
            <View style={{ gap: space.sm }}>
              <Row icon={<Sparkles size={20} color={c.accentText} />} title={t("coach:describe.coachRow")} detail={t("coach:describe.coachRowDetail")} onPress={() => ai("/coach")} />
              <Row icon={<MessageSquareText size={20} color={c.accentText} />} title={t("coach:describe.logTile")} detail={t("coach:describe.logTileDetail")} onPress={() => ai(`/log/describe?kind=meal&meal=${meal}`)} />
              <Row icon={<Camera size={20} color={c.accentText} />} title={t("coach:describe.photoTile")} detail={t("coach:describe.photoTileDetail")} onPress={() => ai(`/log/describe?kind=photo&meal=${meal}`)} />
              <Row icon={<Dumbbell size={20} color={c.core.performance} />} title={t("coach:describe.workoutTile")} detail={t("coach:describe.workoutTileDetail")} onPress={() => ai("/log/describe?kind=workout")} />
            </View>
          ) : null}

          {start.recents.length ? (
            <View style={{ gap: space.sm }}>
              <SectionLabel>{t("screens:log.index.recent")}</SectionLabel>
              {start.recents.map((r) => <ResultRow key={r.id} result={r} onPress={() => pick(r)} testID={`recent-${r.id}`} />)}
            </View>
          ) : null}
          {start.saved.length ? (
            <View style={{ gap: space.sm }}>
              <SectionLabel>{t("screens:log.index.savedMeals")}</SectionLabel>
              {start.saved.map((r) => <ResultRow key={r.id} result={r} onPress={() => pick(r)} />)}
            </View>
          ) : null}
        </>
      )}
    </SheetScreen>
  );
}

/**
 * What keeps today's streak, until it is kept (keepStreakLine in core). In the scrolling content, not the fixed header,
 * so at the largest text sizes it never pushes the tiles away. Fuel past day: + Log always adds to today, so the line is
 * true here even under “Adding to today”; no sheet that adds to an earlier day shows it (afterLog in core).
 */
function StreakLine() {
  const line = useKeepStreakLine();
  return line ? <Text variant="caption" tone="muted">{line}</Text> : null;
}

function Pill({ label, onPress, primary = false, onSheet = false, testID, accessibilityLabel }: { label: string; onPress: () => void; primary?: boolean; onSheet?: boolean; testID?: string; accessibilityLabel?: string }) {
  const c = useColours();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [{ minHeight: 44, paddingHorizontal: space.lg, paddingVertical: space.xs, borderRadius: radius.inner, justifyContent: "center", backgroundColor: primary ? c.accent : onSheet ? c.surface2 : c.surface }, pressed && { opacity: 0.75 }]}
    >
      <Text variant="label" style={{ color: primary ? c.onAccent : c.text }}>{label}</Text>
    </Pressable>
  );
}

function Tile({ icon, title, detail, onPress, testID }: { icon: ReactNode; title: string; detail: string; onPress: () => void; testID?: string }) {
  const c = useColours();
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="button" accessibilityLabel={spokenLine(title, detail)} style={({ pressed }) => [{ flexGrow: 1, flexBasis: "45%", minHeight: 84, borderRadius: radius.inner, backgroundColor: c.surface2, padding: space.md, gap: space.sm, justifyContent: "space-between" }, pressed && { opacity: 0.75 }]}>
      {icon}
      <View>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="caption" tone="muted">{detail}</Text>
      </View>
    </Pressable>
  );
}

function Row({ icon, title, detail, onPress }: { icon: ReactNode; title: string; detail: string; onPress: () => void }) {
  const c = useColours();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [{ minHeight: 56, flexDirection: "row", alignItems: "center", gap: space.md, borderRadius: radius.inner, backgroundColor: c.surface2, paddingHorizontal: space.md, paddingVertical: space.md }, pressed && { opacity: 0.75 }]}>
      {icon}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="caption" tone="muted">{detail}</Text>
      </View>
      <ChevronRight size={18} color={c.textMuted} />
    </Pressable>
  );
}

function ResultRow({ result, onPress, testID }: { result: LogResult; onPress: () => void; testID?: string }) {
  const c = useColours();
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="button" accessibilityLabel={logResultSpoken(result)} style={({ pressed }) => [{ minHeight: 56, flexDirection: "row", alignItems: "center", gap: space.md, borderRadius: radius.inner, backgroundColor: c.surface2, paddingHorizontal: space.md, paddingVertical: space.sm }, pressed && { opacity: 0.75 }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="bodyStrong" numberOfLines={2}>{result.title}</Text>
        <Text variant="caption" tone="muted" numberOfLines={2}>{logResultLine(result)}</Text>
      </View>
      <ChevronRight size={18} color={c.textMuted} />
    </Pressable>
  );
}
