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
//   failed        yesterday that did not load: the error with Try again, no figures, nothing to tap
//   loading       yesterday on its way: the skeleton, no figures, nothing to tap
//   midnight      yesterday, with the words of the two alerts shown when midnight closes a day mid-sheet, drawn as
//                 cards (a sheet opened on Mon 21 Dec, saved at 00:01 on Wed 23 Dec). The app shows them as alerts.
// Add &hint=off to hide the tip.
// The log sheets over this Fuel: open view=yesterday, then fourcore://dev/fuel-past-day-sheet?view=food, plusLog or
// plusLogFood, which opens as a sheet over it. The preview never opens a route itself.
import { longDate } from "@4core/core/data";
import { closedWords, stepDay } from "@4core/core/fuel-past-day";
import { goalLabel } from "@4core/core/goals";
import type { LogEntry } from "@4core/core/log";
import { Redirect, Stack, useLocalSearchParams } from "expo-router";
import { Platform, View } from "react-native";
import { useState } from "react";
import { FoodRowView } from "@/components/fuel/FoodRowView";
import { FuelDayLayout, type DayWater } from "@/components/fuel/FuelDayLayout";
import { t } from "@/lib/i18n";
import { Button, Card, fonts, Screen, space, Text, useColours, useToast } from "@/ui";

type PreviewView = "today" | "yesterday" | "empty" | "older" | "olderEmpty" | "failed" | "loading" | "midnight";
const VIEWS: PreviewView[] = ["today", "yesterday", "empty", "older", "olderEmpty", "failed", "loading", "midnight"];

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

const START: Record<PreviewView, string> = { today: TODAY, yesterday: YESTERDAY, empty: YESTERDAY, older: WEEK_BACK, olderEmpty: WEEK_BACK, failed: YESTERDAY, loading: YESTERDAY, midnight: YESTERDAY };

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
      {view === "midnight" ? <MidnightWords onPress={nothing} /> : null}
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
        row={FoodRowView}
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

/**
 * The words of the two alerts shown when midnight closes a day while its sheet is open (closedWords in core, as
 * showClosedAlert in lib/fuel-day.ts uses them), drawn as cards: the preview raises no alerts. The new-entry one offers
 * the new yesterday; the edit one only says nothing was changed. Every button only shows “Preview: nothing saved”.
 */
function MidnightWords({ onPress }: { onPress: () => void }) {
  // A sheet opened on yesterday (the 21st), saved after the next midnight (the 23rd).
  const offer = closedWords(YESTERDAY, AFTER_MIDNIGHT, true);
  const line = closedWords(YESTERDAY, AFTER_MIDNIGHT, false);
  return (
    <View style={{ gap: space.md }}>
      <Card style={{ gap: space.sm }}>
        <Text variant="heading">{offer.title}</Text>
        <Text>{offer.body}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          <Button label={t("fuelPastDay:closed.notNow")} onPress={onPress} variant="secondary" />
          <Button label={offer.move} onPress={onPress} />
        </View>
      </Card>
      <Card style={{ gap: space.sm }}>
        <Text variant="heading">{line.title}</Text>
        <Text>{line.body}</Text>
        <Button label={t("fuelPastDay:closed.ok")} onPress={onPress} variant="secondary" />
      </Card>
    </View>
  );
}
