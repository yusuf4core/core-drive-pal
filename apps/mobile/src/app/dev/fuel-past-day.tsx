// Development only: Fuel with a day selector (FEATURES.fuelPastDay) with made-up meals and water, so every state can be
// checked in light, dark and at every text size, with the flag off. Nothing here reads or writes the signed-in account:
// every button only shows “Preview: nothing saved”, and the arrows move through the made-up days.
// Open fourcore://dev/fuel-past-day?view=<state> in a development build, where state is
//   today      today, with the first-use tip (default)
//   yesterday  yesterday, with meals and water, all of it can be changed
//   empty      yesterday with nothing logged: the empty state
//   older      a day a week back: to look at only
//   olderEmpty a day a week back with nothing logged
//   sheet      the log sheet's tag and the note + Log shows while Fuel is on yesterday
// Add &hint=off to hide the tip.
import { longDate } from "@4core/core/data";
import { logSheetNote, stepDay } from "@4core/core/fuel-past-day";
import { goalLabel } from "@4core/core/goals";
import type { LogEntry } from "@4core/core/log";
import { Redirect, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { LogDayTag } from "@/components/fuel/DaySelector";
import { FuelDayLayout, type DayWater } from "@/components/fuel/FuelDayLayout";
import { t } from "@/lib/i18n";
import { Card, Screen, space, Text, useToast } from "@/ui";

type PreviewView = "today" | "yesterday" | "empty" | "older" | "olderEmpty" | "sheet";
const VIEWS: PreviewView[] = ["today", "yesterday", "empty", "older", "olderEmpty", "sheet"];

const TODAY = "2026-12-22";
const YESTERDAY = "2026-12-21";
const WEEK_BACK = "2026-12-15";
const ZERO = { kcal: 0, protein: 0, carbs: 0, sugar: 0, fat: 0, satFat: 0, fibre: 0, sodium: 0, potassium: 0, caffeine: 0, creatine: 0 };
const food = (id: string, date: string, meal: LogEntry["meal"], time: string, name: string, kcal: number, protein: number, carbs: number, fat: number, caffeine = 0): LogEntry => ({ id, date, time, meal, kind: "food", name, servingLabel: "1 serving", qty: 1, nutrients: { ...ZERO, kcal, protein, carbs, fat, caffeine }, source: "search", pts: 0 });
const glass = (id: string, date: string, time: string, ml: number): DayWater => ({ id, amount_ml: ml, logged_at: `${date}T${time}:00` });

const LOG: LogEntry[] = [
  food("t1", TODAY, "breakfast", "08:05", "Porridge with banana", 420, 16, 68, 9),
  food("t2", TODAY, "lunch", "12:40", "Chicken wrap", 610, 41, 58, 20),
  food("y1", YESTERDAY, "breakfast", "07:50", "Greek yoghurt and berries", 310, 22, 30, 9),
  food("y2", YESTERDAY, "lunch", "13:10", "Tuna pasta salad", 560, 34, 62, 16),
  food("y3", YESTERDAY, "snacks", "16:00", "Flat white", 120, 7, 10, 6, 130),
  food("w1", WEEK_BACK, "breakfast", "08:30", "Scrambled eggs on toast", 450, 26, 34, 22),
  food("w2", WEEK_BACK, "dinner", "19:15", "Salmon, rice and greens", 720, 45, 70, 24),
];
const WATER: DayWater[] = [glass("a", TODAY, "09:00", 500), glass("b", TODAY, "12:45", 250), glass("c", YESTERDAY, "10:00", 500), glass("d", YESTERDAY, "15:30", 500), glass("e", WEEK_BACK, "11:00", 750)];
const TARGETS = { kcal: 2400, protein: 140, carbs: 290, fat: 75, waterMl: 2500 };

const START: Record<PreviewView, string> = { today: TODAY, yesterday: YESTERDAY, empty: YESTERDAY, older: WEEK_BACK, olderEmpty: WEEK_BACK, sheet: YESTERDAY };

export default function FuelPastDayPreview() {
  const params = useLocalSearchParams<{ view?: string; hint?: string }>();
  const view: PreviewView = VIEWS.includes(params.view as PreviewView) ? (params.view as PreviewView) : "today";
  const [day, setDay] = useState(START[view]);
  const [hint, setHint] = useState(params.hint !== "off" && view === "today");
  const toast = useToast();
  if (!__DEV__) return <Redirect href="/" />;
  const nothing = () => toast(t("fuelPastDay:preview.nothingSaved"));
  const empty = view === "empty" || view === "olderEmpty";
  const entries = empty && day === START[view] ? [] : LOG.filter((e) => e.date === day);
  const water = empty && day === START[view] ? [] : WATER.filter((w) => w.logged_at.startsWith(day));

  if (view === "sheet") {
    const note = logSheetNote(YESTERDAY, TODAY);
    return (
      <Screen>
        <Card style={{ gap: space.md }}>
          <LogDayTag day={YESTERDAY} today={TODAY} />
          <Text variant="caption" tone="muted">{note}</Text>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen logButton>
      <FuelDayLayout
        day={day}
        today={TODAY}
        todayLine={`${longDate(new Date(2026, 11, 22, 12))} · ${goalLabel("build")}`}
        log={LOG}
        entries={entries}
        loading={false}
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
        }}
      />
    </Screen>
  );
}
