// Fuel with a day selector (FEATURES.fuelPastDay, a proposal for the owner): the data for FuelDayLayout, and what each
// button does. Food and water added here, and every log sheet opened from here, go to the day shown.
import { t } from "@/lib/i18n";
import { localDateKey, longDate } from "@4core/core/data";
import { dayMealMenu, showDayHint, stepDay } from "@4core/core/fuel-past-day";
import { draftFromEntry, draftsFromEntries, previousDay, slotEntries, type SlotSummary } from "@4core/core/fuel";
import { goalLabel, type GoalType } from "@4core/core/goals";
import { actionSheetOptions, alertPicks, pickedKey, type MealMenuKey } from "@4core/core/meal-menu";
import type { LogEntry } from "@4core/core/log";
import { router } from "expo-router";
import { useState } from "react";
import { ActionSheetIOS, Alert, Platform } from "react-native";
import { FuelCard } from "@/components/fuel/FuelCard";
import { FuelDayLayout } from "@/components/fuel/FuelDayLayout";
import { useDayCores, useDayFood, useFuelActions, useWater } from "@/data/fuel";
import { useCalorieChanges } from "@/data/weight";
import { useProfile } from "@/data/queries";
import { dismissDayHint, useDayHintDismissed, useFuelDay } from "@/lib/fuel-day";
import { openConfirm } from "@/lib/log-draft";
import { Screen, useToast } from "@/ui";

export function FuelDayScreen() {
  const toast = useToast();
  const today = localDateKey();
  const [day, setDay] = useFuelDay();
  const [refreshing, setRefreshing] = useState(false);
  const profile = useProfile();
  const food = useDayFood(day);
  const water = useWater(day);
  const { cores, refetch } = useDayCores(day);
  const actions = useFuelActions();
  const hintDismissed = useDayHintDismissed();
  const change = useCalorieChanges().data?.findLast((x) => x.date >= previousDay(today, 3));
  const isToday = day === today;
  // The date on params: only for a day before today, so today's sheets open exactly as they do on main.
  const dated = isToday ? {} : { date: day };

  const refresh = async () => {
    setRefreshing(true);
    const results = await refetch();
    setRefreshing(false);
    if (results.some((r) => r.status === "rejected")) toast(t("errors:tabs.fuel.couldNotRefreshCheckYour"), "error");
  };

  const copyFromDayBefore = (s: SlotSummary) => {
    const entries = slotEntries(food.log, previousDay(day), s.slot);
    if (!entries.length) return toast(isToday ? t("screens:tabs.fuel.nothingLoggedForYesterday", { label: s.label.toLowerCase() }) : t("fuelPastDay:nothingTheDayBefore", { label: s.label.toLowerCase() }));
    openConfirm({ drafts: draftsFromEntries(entries, "copy"), meal: s.slot, date: day });
  };
  const menu = (s: SlotSummary) => {
    const picks = dayMealMenu(s.entries.length, day, today);
    const run: Record<MealMenuKey, () => void> = {
      copyYesterday: () => copyFromDayBefore(s),
      copyPast: () => router.push({ pathname: "/log/copy", params: { slot: s.slot, ...dated } }),
      saveMeal: () => router.push({ pathname: "/log/save-meal", params: { slot: s.slot, date: day } }),
    };
    const choose = (i: number) => {
      const key = pickedKey(picks, i);
      if (key) run[key]();
    };
    if (Platform.OS === "ios") ActionSheetIOS.showActionSheetWithOptions({ title: s.label, ...actionSheetOptions(picks, t("screens:lib.choose.cancel")) }, choose);
    else Alert.alert(s.label, undefined, alertPicks(picks).map((p, i) => ({ text: p.label, onPress: () => choose(i) })), { cancelable: true });
  };

  return (
    <Screen nativeHeader logButton refreshing={refreshing} onRefresh={refresh}>
      <FuelDayLayout
        day={day}
        today={today}
        todayLine={`${longDate()}${profile.data?.goal ? ` · ${goalLabel(profile.data.goal as GoalType)}` : ""}`}
        log={food.log}
        entries={food.entries}
        loading={food.isPending}
        water={water.data ?? []}
        targets={cores?.targets ?? null}
        change={change?.message ?? null}
        hint={showDayHint(hintDismissed)}
        footer={<FuelCard />}
        on={{
          pickDay: setDay,
          step: (by) => {
            setDay(stepDay(day, today, by));
            // Stepping back once is the tip learned.
            if (by === -1 && hintDismissed === false) dismissDayHint();
          },
          dismissHint: dismissDayHint,
          editTargets: () => router.push("/targets"),
          add: (s) => router.push({ pathname: "/log/food", params: { meal: s.slot, ...dated } }),
          menu,
          copyYesterday: copyFromDayBefore,
          edit: (e: LogEntry) => openConfirm({ drafts: [draftFromEntry(e, e.source)], meal: e.meal, date: e.date, editing: e }),
          remove: (e) => actions.removeFood(e),
          addWater: (ml) => actions.addWater(ml, isToday ? undefined : day),
          customWater: () => router.push({ pathname: "/log/water", params: dated }),
          removeWater: (w) => actions.removeWater(w),
        }}
      />
    </Screen>
  );
}
