// Development only: Today as the coach's daily brief (FEATURES.todayBrief) with a made-up member and fixed sample data,
// so every state can be checked in light, dark and at every text size without logging anything. Nothing here reads or
// writes the signed-in account: every button only shows “Preview: nothing saved”. Open in a development build:
// fourcore://dev/today-brief?view=<state>, where state is new, before, inProgress, trained, rest, allDone, noPlan,
// startsSoon (a member who joined today, plan starts tomorrow), noTargets or failed (the brief could not load)
// (default before). Add &age=16 for an under 18, &hint=on or &hint=off for the 4 Cores note (on for new and before),
// &numbers=hidden for Hide numbers, &energy=kj for kJ, &side=left for the + on the left. Metrics, the check-in and body
// cards are left out: they read the real account. It draws through TodayBriefView and GettingStartedList, which take
// everything as props, so nothing here reaches the account, storage or navigation (tests/dev-previews-guard.test.ts).
import { gettingStarted } from "@4core/core/getting-started";
import type { LogEntry } from "@4core/core/log";
import type { NextUp } from "@4core/core/next-up";
import { todayBrief, type TodayBriefInput } from "@4core/core/today-brief";
import { Redirect, Stack, useLocalSearchParams } from "expo-router";
import { DEFAULT_LOG_BUTTON_SIDE, LOG_BUTTON, LOG_BUTTON_LIFT, type LogButtonSide } from "@4core/core/display";
import { I18nManager, Platform, StyleSheet, View as RNView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LogHex } from "@/components/CoreIcon";
import { GettingStartedList } from "@/components/today/GettingStartedList";
import { GreetingTitle } from "@/components/today/GreetingTitle";
import { CoresScoreCard, logButtonClearance, TodayBriefLayout, todayDateLabel } from "@/components/today/TodayBriefView";
import { useFormat } from "@/lib/units";
import { fonts, Screen, space, useColours, useScheme, useToast, type CoreKey } from "@/ui";

/** A still copy of the tab bar's + button, where it floats on Today, so the preview shows what it would cover. */
function PreviewLogButton({ logButtonSide }: { logButtonSide: LogButtonSide }) {
  const insets = useSafeAreaInsets();
  const c = useColours();
  const dark = useScheme() === "dark";
  const left = (logButtonSide === "left") !== I18nManager.isRTL;
  return (
    <RNView pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { justifyContent: "flex-end", alignItems: left ? "flex-start" : "flex-end" }]}>
      <RNView style={[{ width: LOG_BUTTON.width, height: LOG_BUTTON.height, marginBottom: insets.bottom + LOG_BUTTON_LIFT[Platform.OS === "android" ? "android" : "ios"] }, left ? { marginStart: LOG_BUTTON.edge } : { marginEnd: LOG_BUTTON.edge }]}>
        <LogHex size={LOG_BUTTON.height} colour={c.accent} lift={dark ? { kind: "glow", colour: c.accentText } : { kind: "shadow" }} />
      </RNView>
    </RNView>
  );
}

type View = "new" | "before" | "inProgress" | "trained" | "rest" | "allDone" | "noPlan" | "startsSoon" | "noTargets" | "failed";
const VIEWS: View[] = ["new", "before", "inProgress", "trained", "rest", "allDone", "noPlan", "startsSoon", "noTargets", "failed"];

const TODAY = "2026-12-22";
const YESTERDAY = "2026-12-21";
const ZERO = { kcal: 0, protein: 0, carbs: 0, sugar: 0, fat: 0, satFat: 0, fibre: 0, sodium: 0, potassium: 0, caffeine: 0, creatine: 0 };
const meal = (id: string, date: string, slot: LogEntry["meal"], name: string, kcal: number, protein: number): LogEntry => ({ id, date, time: slot === "breakfast" ? "08:00" : slot === "lunch" ? "12:30" : "18:30", meal: slot, kind: "food", name, servingLabel: "1 serving", qty: 1, nutrients: { ...ZERO, kcal, protein }, source: "search", pts: 0 });
const day = (id: string, title: string) => ({ id, dayLabel: "Tue", title, estMinutes: 45, load: "moderate" as const, exercises: [{ id: "goblet-squat", name: "Goblet squat", sets: 3, reps: "10", targetRpe: 7, restSec: 90, isLower: true, alternatives: [] }, { id: "push-up", name: "Push-up", sets: 3, reps: "10", targetRpe: 7, restSec: 60, isLower: false, alternatives: [] }, { id: "row", name: "Dumbbell row", sets: 3, reps: "10", targetRpe: 7, restSec: 60, isLower: false, alternatives: [] }] });
const sessionToday: NextUp = { day: day("a", "Full body A"), when: "Today", isToday: true, doneThisWeek: 1, sessionsThisWeek: 3, todayDone: false };
const sessionDone: NextUp = { day: day("b", "Full body B"), when: "Thursday", isToday: false, doneThisWeek: 2, sessionsThisWeek: 3, todayDone: true };
const restDay: NextUp = { day: day("b", "Full body B"), when: "Tomorrow", isToday: false, doneThisWeek: 1, sessionsThisWeek: 3, todayDone: false };
const startsTomorrow: NextUp = { day: day("a", "Full body A"), when: "Tomorrow", isToday: false, doneThisWeek: 0, sessionsThisWeek: 0, todayDone: false };

const breakfast = meal("b1", TODAY, "breakfast", "Porridge with banana", 450, 18);
const lunch = meal("l1", TODAY, "lunch", "Chicken wrap", 620, 42);
const dinner = meal("d1", TODAY, "dinner", "Salmon, rice and greens", 780, 48);
const snack = meal("s1", TODAY, "snacks", "Greek yoghurt", 610, 40);
const yesterdayLunch = meal("y1", YESTERDAY, "lunch", "Chicken wrap", 620, 42);

/** The sample day for each state: the clock, what was logged, and the plan. */
function sample(view: View): { hour: number; minute: number; input: Omit<TodayBriefInput, "now" | "today" | "age" | "energyUnit" | "hideNumbers" | "formatLiquid">; sleepHours: number } {
  const base = { joinedOn: "2026-11-02", plan: { name: "Starter", next: sessionToday }, live: null, log: [] as LogEntry[], waterMl: 0, targets: { kcal: 2400, protein: 140, waterMl: 2500 }, sleepLogged: true, workedOutToday: false, waterEverLogged: true };
  switch (view) {
    case "new": return { hour: 13, minute: 0, sleepHours: 0, input: { ...base, joinedOn: TODAY, sleepLogged: false, waterEverLogged: false } };
    case "startsSoon": return { hour: 13, minute: 0, sleepHours: 0, input: { ...base, joinedOn: TODAY, plan: { name: "Starter", next: startsTomorrow }, sleepLogged: false, waterEverLogged: false } };
    case "noTargets": return { hour: 12, minute: 30, sleepHours: 7.5, input: { ...base, targets: null, log: [breakfast], waterMl: 750 } };
    case "failed": return { hour: 12, minute: 30, sleepHours: 0, input: base };
    case "before": return { hour: 12, minute: 30, sleepHours: 7.5, input: { ...base, log: [breakfast, yesterdayLunch], waterMl: 750 } };
    case "inProgress": return { hour: 18, minute: 10, sleepHours: 7.5, input: { ...base, live: { kind: "workout", title: "Full body A" }, log: [breakfast, lunch], waterMl: 1250 } };
    case "trained": return { hour: 19, minute: 15, sleepHours: 7.5, input: { ...base, plan: { name: "Starter", next: sessionDone }, log: [breakfast, lunch], waterMl: 1500, workedOutToday: true } };
    case "rest": return { hour: 9, minute: 0, sleepHours: 0, input: { ...base, plan: { name: "Starter", next: restDay }, waterMl: 250, sleepLogged: false } };
    case "allDone": return { hour: 20, minute: 30, sleepHours: 7.5, input: { ...base, plan: { name: "Starter", next: sessionDone }, log: [breakfast, lunch, dinner, snack], waterMl: 2600, workedOutToday: true } };
    case "noPlan": return { hour: 11, minute: 0, sleepHours: 7, input: { ...base, plan: null, log: [breakfast], waterMl: 500 } };
  }
}

const pct = (value: number, target: number) => (target > 0 ? Math.min(100, (value / target) * 100) : 0);

export default function TodayBriefPreview() {
  const c = useColours();
  const toast = useToast();
  const fmt = useFormat();
  const params = useLocalSearchParams<{ view?: string; age?: string; hint?: string; numbers?: string; energy?: string; side?: string }>();
  if (!__DEV__) return <Redirect href="/" />;
  const view: View = VIEWS.includes(params.view as View) ? (params.view as View) : "before";
  const age = Number(params.age ?? 30) || 30;
  const s = sample(view);
  const now = new Date(2026, 11, 22, s.hour, s.minute);
  const hidden = params.numbers === "hidden";
  const side: LogButtonSide = params.side === "left" ? "left" : params.side === "right" ? "right" : DEFAULT_LOG_BUTTON_SIDE;
  const energyUnit = params.energy === "kj" ? "kj" : params.energy === "kcal" ? "kcal" : fmt.units.energy;
  const brief = view === "failed" ? null : todayBrief({ ...s.input, now, today: TODAY, age, energyUnit, hideNumbers: hidden, formatLiquid: fmt.liquidTotal });
  const n = brief?.numbers;
  const values: Record<CoreKey, number> = {
    energy: n ? Math.floor((pct(n.kcalEaten, n.kcalTarget) + pct(n.proteinEaten, n.proteinTarget)) / 2) : 0,
    performance: view === "trained" || view === "allDone" ? 100 : view === "inProgress" ? 40 : 0,
    hydration: n ? Math.floor(pct(n.hydrationMl, n.waterTargetMl)) : 0,
    recovery: s.input.sleepLogged && view !== "failed" ? 72 : 0,
  };
  const hintOn = params.hint ? params.hint === "on" : view === "new" || view === "before";
  const firstDay = view === "new" || view === "startsSoon";
  const fullSetup = firstDay ? { ...gettingStarted({ answers: { skipped: ["cardio"], goal: "energy", sessionMinutes: 45, sessionMinutesChosen: false } as never, age, plannedMinutes: 45, waterLogged: false, hasUsername: true, state: { dismissed: [], usernameLater: false } }), age, answers: {} } : null;
  // As on Today: the brief's water row carries the first glass, so Getting started leaves it out.
  const setup = fullSetup && brief?.items.some((i) => i.id === "water") ? { ...fullSetup, items: fullSetup.items.filter((i) => i.id !== "water") } : fullSetup;
  const nothing = () => toast("Preview: nothing saved");
  const ios = Platform.OS === "ios";
  return (
    <>
    <Screen nativeHeader logButton>
      <Stack.Screen
        options={{
          headerShown: true,
          headerLargeTitleEnabled: ios,
          headerTransparent: ios,
          headerShadowVisible: false,
          headerLargeTitleShadowVisible: false,
          headerTintColor: c.text,
          headerBackButtonDisplayMode: "minimal",
          headerTitleStyle: { fontFamily: fonts.display, color: c.text },
          headerLargeTitleStyle: { fontFamily: fonts.display, color: c.text },
          contentStyle: { backgroundColor: c.bg },
        }}
      />
      <TodayBriefLayout
        logButtonSide={side}
        greeting={<GreetingTitle firstName="Sam" now={now} />}
        dateLabel={todayDateLabel(now)}
        brief={brief}
        error={view === "failed" ? { onRetry: nothing, retrying: false } : null}
        onAction={nothing}
        onAskCoach={nothing}
        cores={<CoresScoreCard values={values} loading={view === "failed"} settled hint={{ show: hintOn, dismiss: nothing }} onOpenCore={nothing} />}
        below={setup?.show && setup.items.length > 0 ? <GettingStartedList items={setup.items} clearance={logButtonClearance(side, space.lg + space.lg)} waterBusy={false} onClose={nothing} onWater={nothing} onOpen={nothing} /> : null}
      />
    </Screen>
    <PreviewLogButton logButtonSide={side} />
    </>
  );
}
