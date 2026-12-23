// Development only: Fuel with a day selector (FEATURES.fuelPastDay) with made-up meals and water, so every state can be
// checked in light, dark and at every text size, with the flag off. Nothing here reads or writes the signed-in account:
// every button only shows “Preview: nothing saved”, and the arrows move through the made-up days.
// Open fourcore://dev/fuel-past-day?view=<state> in a development build, where state is
//   today      today, with the first-use tip (default)
//   yesterday  yesterday, with meals and water, all of it can be changed; a flat white (lunch) and a glass added
//              the next morning show with no time, last
//   empty      yesterday with nothing logged: the empty state
//   older      a day a week back: to look at only
//   olderEmpty a day a week back with nothing logged
//   sheetFood     yesterday, with Fuel's own Add open: the food sheet's “Adding to yesterday” tag
//   sheetPlusLog  yesterday, with + Log open: “Adding to today” and “Add to yesterday instead”
//   sheetPlusLogFood  yesterday, with the food sheet that + Log opens: it adds to today, and says so
// The two sheets are app/dev/fuel-past-day-sheet.tsx, opened over this made-up Fuel.
//   failed        yesterday that did not load: the error with Try again, no figures, nothing to tap
//   loading       yesterday on its way: the skeleton, no figures, nothing to tap
//   midnight      yesterday, with buttons that raise the alerts shown when midnight closes a day mid-sheet (the
//                 new-entry one opens by itself): a sheet opened on Mon 21 Dec, saved at 00:01 on Wed 23 Dec
// Add &hint=off to hide the tip.
import { longDate } from "@4core/core/data";
import { stepDay } from "@4core/core/fuel-past-day";
import { goalLabel } from "@4core/core/goals";
import type { LogEntry } from "@4core/core/log";
import { Redirect, router, Stack, useLocalSearchParams, type Href } from "expo-router";
import { Platform, View } from "react-native";
import { useEffect, useState } from "react";
import { FuelDayLayout, type DayWater } from "@/components/fuel/FuelDayLayout";
import { t } from "@/lib/i18n";
import { showClosedAlert } from "@/lib/fuel-day";
import { Button, fonts, Screen, space, useColours, useToast } from "@/ui";

type PreviewView = "today" | "yesterday" | "empty" | "older" | "olderEmpty" | "sheetFood" | "sheetPlusLog" | "sheetPlusLogFood" | "failed" | "loading" | "midnight";
const VIEWS: PreviewView[] = ["today", "yesterday", "empty", "older", "olderEmpty", "sheetFood", "sheetPlusLog", "sheetPlusLogFood", "failed", "loading", "midnight"];

const TODAY = "2026-12-22";
const YESTERDAY = "2026-12-21";
const WEEK_BACK = "2026-12-15";
const AFTER_MIDNIGHT = "2026-12-23";
const ZERO = { kcal: 0, protein: 0, carbs: 0, sugar: 0, fat: 0, satFat: 0, fibre: 0, sodium: 0, potassium: 0, caffeine: 0, creatine: 0 };
const food = (id: string, date: string, meal: LogEntry["meal"], time: string, name: string, kcal: number, protein: number, carbs: number, fat: number, caffeine = 0): LogEntry => ({ id, date, time, meal, kind: "food", name, servingLabel: "1 serving", qty: 1, nutrients: { ...ZERO, kcal, protein, carbs, fat, caffeine }, source: "search", pts: 0 });
// `added`: the day it was added on, when that is after its own day (a forgotten glass added the next morning).
const glass = (id: string, date: string, time: string, ml: number, added = date): DayWater & { day: string } => ({ id, day: date, amount_ml: ml, logged_at: `${added}T${time}:00` });

const LOG: LogEntry[] = [
  food("t1", TODAY, "breakfast", "08:05", "Porridge with banana", 420, 16, 68, 9),
  food("t2", TODAY, "lunch", "12:40", "Chicken wrap", 610, 41, 58, 20),
  food("y1", YESTERDAY, "breakfast", "07:50", "Greek yoghurt and berries", 310, 22, 30, 9),
  food("y2", YESTERDAY, "lunch", "13:10", "Tuna pasta salad", 560, 34, 62, 16),
  // Added the next morning at 01:30, so its clock time is not when it was had: shown with no time, after the lunch
  // logged on the day.
  { ...food("y3", YESTERDAY, "lunch", "01:30", "Flat white", 120, 7, 10, 6, 130), addedAt: `${TODAY}T01:30:00` },
  food("w1", WEEK_BACK, "breakfast", "08:30", "Scrambled eggs on toast", 450, 26, 34, 22),
  food("w2", WEEK_BACK, "dinner", "19:15", "Salmon, rice and greens", 720, 45, 70, 24),
];
const WATER: Array<DayWater & { day: string }> = [glass("a", TODAY, "09:00", 500), glass("b", TODAY, "12:45", 250), glass("c", YESTERDAY, "10:00", 500), glass("d", YESTERDAY, "01:32", 500, TODAY), glass("e", WEEK_BACK, "11:00", 750)];
const TARGETS = { kcal: 2400, protein: 140, carbs: 290, fat: 75, waterMl: 2500 };

const START: Record<PreviewView, string> = { today: TODAY, yesterday: YESTERDAY, empty: YESTERDAY, older: WEEK_BACK, olderEmpty: WEEK_BACK, sheetFood: YESTERDAY, sheetPlusLog: YESTERDAY, sheetPlusLogFood: YESTERDAY, failed: YESTERDAY, loading: YESTERDAY, midnight: YESTERDAY };

export default function FuelPastDayPreview() {
  const params = useLocalSearchParams<{ view?: string; hint?: string }>();
  const view: PreviewView = VIEWS.includes(params.view as PreviewView) ? (params.view as PreviewView) : "today";
  // Keyed, so opening another view's link starts that view afresh.
  return <Preview key={`${view}-${params.hint}`} view={view} tip={params.hint !== "off"} />;
}

function Preview({ view, tip }: { view: PreviewView; tip: boolean }) {
  const [day, setDay] = useState(START[view]);
  const [hint, setHint] = useState(tip && view === "today");
  const toast = useToast();
  const c = useColours();
  const ios = Platform.OS === "ios";
  // The sheet views open their sheet over this made-up Fuel.
  // The midnight case: a sheet opened on yesterday (the 21st), saved after the next midnight (the 23rd).
  const offer = () => showClosedAlert(YESTERDAY, AFTER_MIDNIGHT, () => toast(t("fuelPastDay:preview.nothingSaved")));
  const line = () => showClosedAlert(YESTERDAY, AFTER_MIDNIGHT);
  useEffect(() => {
    if (view !== "midnight") return;
    const timer = setTimeout(offer, 900);
    return () => clearTimeout(timer);
  }, [view]);
  useEffect(() => {
    if (view !== "sheetFood" && view !== "sheetPlusLog" && view !== "sheetPlusLogFood") return;
    const sheet = view === "sheetFood" ? "food" : view === "sheetPlusLog" ? "plusLog" : "plusLogFood";
    const timer = setTimeout(() => router.push(`/dev/fuel-past-day-sheet?view=${sheet}` as Href), 600);
    return () => clearTimeout(timer);
  }, [view]);
  // The same large “Fuel” title the tab has, so the preview shows the screen as members see it.
  const header = (
    <Stack.Screen options={{ headerShown: true, title: t("screens:tabs.fuelLayout.fuel"), headerLargeTitleEnabled: ios, headerTransparent: ios, headerShadowVisible: false, headerLargeTitleShadowVisible: false, headerTintColor: c.text, headerBackButtonDisplayMode: "minimal", headerTitleStyle: { fontFamily: fonts.display, color: c.text }, headerLargeTitleStyle: { fontFamily: fonts.display, color: c.text }, contentStyle: { backgroundColor: c.bg } }} />
  );
  if (!__DEV__) return <Redirect href="/" />;
  const nothing = () => toast(t("fuelPastDay:preview.nothingSaved"));
  const empty = view === "empty" || view === "olderEmpty";
  const entries = empty && day === START[view] ? [] : LOG.filter((e) => e.date === day);
  const water = empty && day === START[view] ? [] : WATER.filter((w) => w.day === day);

  return (
    <Screen nativeHeader logButton>
      {view === "midnight" ? (
        <View style={{ gap: space.sm }}>
          <Button label={t("fuelPastDay:preview.showOffer")} onPress={offer} />
          <Button label={t("fuelPastDay:preview.showLine")} onPress={line} variant="secondary" />
        </View>
      ) : null}
      {header}
      <FuelDayLayout
        day={day}
        today={TODAY}
        todayLine={`${longDate(new Date(2026, 11, 22, 12))} · ${goalLabel("build")}`}
        log={LOG}
        entries={entries}
        loading={view === "loading" && day === START[view]}
        error={view === "failed" && day === START[view]}
        water={water}
        targets={TARGETS}
        hint={hint}
        on={{
          pickDay: (d) => setDay(d ?? TODAY),
          step: (by) => setDay(stepDay(day, TODAY, by)),
          dismissHint: () => setHint(false),
          editTargets: nothing,
          add: nothing,
          menu: nothing,
          copyYesterday: nothing,
          edit: nothing,
          remove: nothing,
          addWater: nothing,
          customWater: nothing,
          removeWater: nothing,
          readOnlyTap: (line) => toast(line),
          retry: nothing,
        }}
      />
    </Screen>
  );
}
