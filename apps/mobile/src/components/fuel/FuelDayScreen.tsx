// Fuel with a day selector (FEATURES.fuelPastDay, a proposal for the owner): the data for FuelDayLayout, and what each
// button does. Food and water added here, and every log sheet opened from here, go to the day shown; each write is
// checked again at the moment it is made (writeAllowed in lib/fuel-day.ts).
import { t } from "@/lib/i18n";
import { localDateKey, longDate } from "@4core/core/data";
import { waterSheetParams } from "@/components/fuel/water-added";
import { dayMealMenu, showDayHint, stepDay } from "@4core/core/fuel-past-day";
import { draftFromEntry, draftsFromEntries, previousDay, slotEntries, type SlotSummary } from "@4core/core/fuel";
import { goalLabel, type GoalType } from "@4core/core/goals";
import { pickedKey, type MealMenuKey } from "@4core/core/meal-menu";
import type { LogEntry } from "@4core/core/log";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { pageWatch } from "@/lib/page-scroll";
import { FoodRow } from "@/components/fuel/FoodRow";
import { FuelCard } from "@/components/fuel/FuelCard";
import { FuelDayLayout } from "@/components/fuel/FuelDayLayout";
import { useDayCores, useDayFood, useFuelActions } from "@/data/fuel";
import { useCalorieChanges } from "@/data/weight";
import { useProfile } from "@/data/queries";
import { dismissDayHint, useDayHintDismissed, useFuelDay, useToday, writeAllowed } from "@/lib/fuel-day";
import { openConfirm } from "@/lib/log-draft";
import { usePullRefresh } from "@/lib/pull-refresh";
import { Screen, useToast } from "@/ui";
import { showOptions } from "@/ui/OptionSheet";

/** One read-only toast at a time: taps while it shows do not queue more. */
const READ_ONLY_TOAST_MS = 3000;

export function FuelDayScreen() {
  const toast = useToast();
  const today = useToday();
  const [day, setDay] = useFuelDay(today);
  const profile = useProfile();
  const food = useDayFood(day, today);
  const { cores, water, refetch, isError, loading } = useDayCores(day, today);
  const actions = useFuelActions();
  const hintDismissed = useDayHintDismissed();
  const change = useCalorieChanges().data?.findLast((x) => x.date >= previousDay(today, 3));
  const lastToast = useRef(0);
  // Where the page is and when it last moved, for the water entries' quick-tap rule (lib/page-scroll.ts).
  const [page] = useState(pageWatch);
  const isToday = day === today;
  // The date on params: only for a day before today, so today's sheets open exactly as they do on main.
  const dated = isToday ? {} : { date: day };
  const firstDay = profile.data?.created_at ? localDateKey(new Date(profile.data.created_at)) : null;

  // Pull to refresh: the spinner, its time limit and the one message if it fails (lib/pull-refresh.ts), as on main's Fuel.
  const { refreshing, refresh } = usePullRefresh(() => [refetch()], () => t("errors:tabs.fuel.couldNotRefreshCheckYour"));

  const copyFromDayBefore = (s: SlotSummary) => {
    const entries = slotEntries(food.log, previousDay(day), s.slot);
    if (!entries.length) return toast(isToday ? t("screens:tabs.fuel.nothingLoggedForYesterday", { label: s.label.toLowerCase() }) : t("fuelPastDay:nothingTheDayBefore", { label: s.label.toLowerCase() }));
    if (!writeAllowed(day)) return;
    openConfirm({ drafts: draftsFromEntries(entries, "copy"), meal: s.slot, date: day });
  };
  const menu = (s: SlotSummary) => {
    const picks = dayMealMenu(s.entries.length, day, today);
    const run: Record<MealMenuKey, () => void> = {
      copyYesterday: () => copyFromDayBefore(s),
      copyPast: () => writeAllowed(day) && router.push({ pathname: "/log/copy", params: { slot: s.slot, ...dated } }),
      saveMeal: () => router.push({ pathname: "/log/save-meal", params: { slot: s.slot, date: day } }),
    };
    const choose = (i: number) => {
      const key = pickedKey(picks, i);
      if (key) run[key]();
    };
    showOptions({ title: s.label, options: picks.map((p, i) => ({ label: p.label, onPress: () => choose(i) })) });
  };

  return (
    <Screen nativeHeader logButton clearToast refreshing={refreshing} onRefresh={refresh} scrollWatch={page.props}>
      <FuelDayLayout
        day={day}
        today={today}
        todayLine={`${longDate()}${profile.data?.goal ? ` · ${goalLabel(profile.data.goal as GoalType)}` : ""}`}
        log={food.log}
        entries={food.entries}
        loading={loading}
        error={isError}
        water={water.data ?? []}
        targets={cores?.targets ?? null}
        waterTrainingMl={cores?.waterTrainingMl ?? 0}
        change={change?.message ?? null}
        hint={showDayHint(hintDismissed, firstDay, today)}
        footer={(buttonRef) => <FuelCard buttonRef={buttonRef} />}
        row={FoodRow}
        on={{
          pickDay: setDay,
          step: (by) => {
            setDay(stepDay(day, today, by));
            // Stepping back once is the tip learned.
            if (by === -1 && hintDismissed === false) dismissDayHint();
          },
          dismissHint: dismissDayHint,
          editTargets: () => router.push("/targets"),
          add: (s) => writeAllowed(day) && router.push({ pathname: "/log/food", params: { meal: s.slot, ...dated } }),
          menu,
          copyYesterday: copyFromDayBefore,
          edit: (e: LogEntry) => writeAllowed(e.date) && openConfirm({ drafts: [draftFromEntry(e, e.source)], meal: e.meal, date: e.date, editing: e }),
          remove: (e) => actions.removeFood(e),
          addWater: (ml, clearOf) => actions.addWater(ml, isToday ? undefined : day, clearOf),
          customWater: (clearOf) => writeAllowed(day) && router.push({ pathname: "/log/water", params: { ...dated, ...waterSheetParams(clearOf) } }),
          removeWater: (w, clearOf, tapAt, position, listHeight) => actions.removeWater(w, clearOf, tapAt, position, listHeight, page.now()),
          readOnlyTap: (line) => {
            const now = Date.now();
            if (now - lastToast.current < READ_ONLY_TOAST_MS) return;
            lastToast.current = now;
            toast(line);
          },
          retry: () => void refetch(),
        }}
      />
    </Screen>
  );
}
