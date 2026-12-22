// Today as the coach's daily brief, with the member's own data. Behind FEATURES.todayBrief (off): with it off, Today is
// the layout on main. Reads the same hooks Today, Fuel and Train read, builds the brief in core (today-brief.ts) and
// dispatches each action to the screen that already does it. Nothing new is saved here.
import { t } from "@/lib/i18n";
import { localDateKey } from "@4core/core/data";
import { draftsFromEntries } from "@4core/core/fuel";
import { ageOn } from "@4core/core/game-replay";
import { gpsKind } from "@4core/core/gps-run";
import { formatNumber, locale } from "@4core/core/i18n";
import { nextUpSession } from "@4core/core/next-up";
import { todayBrief, type BriefAction } from "@4core/core/today-brief";
import { closesPerformance } from "@4core/core/workout-credit";
import { router, useIsFocused } from "expo-router";
import { useMemo, useState } from "react";
import { BodyCard, CheckInCard } from "@/components/today/BodyCards";
import { GettingStartedCard } from "@/components/today/GettingStartedCard";
import { GreetingTitle } from "@/components/today/GreetingTitle";
import { MetricsRow } from "@/components/today/MetricsRow";
import { CoresScoreCard, TodayBriefLayout, useCoresHint } from "@/components/today/TodayBrief";
import { useAiGate } from "@/data/coach";
import { useSyncConnectedAppsOnOpen } from "@/data/connections";
import { useFoodLog, useFuelActions, useSleep, useTodayCores, useWater } from "@/data/fuel";
import { useGettingStarted } from "@/data/getting-started";
import { usePlayFairOnToday } from "@/data/play-fair";
import { useActivePlan, useGameState, useProfile, useWeekWorkouts } from "@/data/queries";
import { useGpsSession } from "@/lib/gps-recorder";
import { haptic } from "@/lib/haptics";
import { useLive } from "@/lib/live-workout";
import { openConfirm } from "@/lib/log-draft";
import { useWeekSetting } from "@/lib/prefs";
import { useFormat } from "@/lib/units";
import { Screen, useToast, type CoreKey } from "@/ui";

export function todayDateLabel(now = new Date()) {
  return now.toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" });
}

/** What each brief action does: the same screens Train, Fuel and + Log open. */
export function useBriefActions() {
  const actions = useFuelActions();
  return (a: BriefAction) => {
    switch (a.kind) {
      case "resumeWorkout": return router.push("/logger");
      case "resumeGps": return router.push("/run");
      case "startSession": return router.push({ pathname: "/session/[dayId]", params: { dayId: a.dayId } });
      case "openPlan": return router.push("/train");
      case "logMeal": return router.push({ pathname: "/log/food", params: { meal: a.slot } });
      case "repeatMeal": return openConfirm({ drafts: draftsFromEntries(a.entries, "copy"), meal: a.slot, date: localDateKey() });
      case "addWater":
        haptic.tap();
        return actions.addWater(a.ml);
      case "logSleep": return router.push("/log/sleep");
    }
  };
}

export function TodayBriefScreen() {
  const toast = useToast();
  const [refreshing, setRefreshing] = useState(false);
  const focused = useIsFocused();
  const day = localDateKey();
  const profile = useProfile();
  const today = useTodayCores();
  useSyncConnectedAppsOnOpen();
  const game = useGameState();
  const plan = useActivePlan();
  const workouts = useWeekWorkouts();
  const food = useFoodLog();
  const water = useWater(day);
  const sleep = useSleep(day);
  const weekSetting = useWeekSetting();
  const setup = useGettingStarted();
  const live = useLive();
  const gps = useGpsSession();
  const fmt = useFormat();
  const openCoach = useAiGate();
  const onAction = useBriefActions();
  const hint = useCoresHint();
  usePlayFairOnToday(focused);

  const cores = today.cores;
  const values: Record<CoreKey, number> = { energy: cores?.energy ?? 0, performance: cores?.performance ?? 0, hydration: cores?.hydration ?? 0, recovery: cores?.recovery ?? 0 };

  const brief = useMemo(() => {
    if (!profile.data || plan.isPending || food.isPending || water.isPending) return null;
    const now = new Date();
    const next = plan.data ? nextUpSession(plan.data.programme, workouts.data ?? [], now, plan.data.plan.created_at, weekSetting) : null;
    return todayBrief({
      now,
      today: day,
      age: ageOn(profile.data.date_of_birth, Date.now()),
      joinedOn: profile.data.created_at ? localDateKey(new Date(profile.data.created_at)) : null,
      plan: plan.data ? { name: plan.data.plan.name, next } : null,
      live: live ? { kind: "workout", title: live.title } : gps.run ? { kind: "gps", title: gpsKind(gps.run.kind).label } : null,
      log: food.data ?? [],
      waterMl: (water.data ?? []).reduce((n, w) => n + w.amount_ml, 0),
      targets: cores ? cores.targets : null,
      sleepLogged: !!sleep.data,
      workedOutToday: (workouts.data ?? []).some((w) => w.date === day && closesPerformance(w)),
      energyUnit: fmt.units.energy,
      hideNumbers: fmt.hidden,
      formatLiquid: fmt.liquidTotal,
    });
  }, [profile.data, plan.data, plan.isPending, food.data, food.isPending, water.data, water.isPending, workouts.data, weekSetting, day, live, gps.run, cores, sleep.data, fmt]);

  const proteinLine = brief?.numbers && !fmt.hidden ? t("todayBrief:screen.protein", { eaten: formatNumber(Math.round(brief.numbers.proteinEaten)), target: formatNumber(Math.round(brief.numbers.proteinTarget)) }) : null;

  const refresh = async () => {
    setRefreshing(true);
    const results = await Promise.allSettled([today.refetch(), game.refetch(), plan.refetch(), workouts.refetch(), profile.refetch()]);
    setRefreshing(false);
    if (results.some((r) => r.status === "rejected" || ("isError" in r.value && r.value.isError))) toast(t("errors:tabs.today.couldNotRefreshCheckYour"), "error");
  };

  return (
    <Screen nativeHeader logButton refreshing={refreshing} onRefresh={refresh}>
      <TodayBriefLayout
        greeting={<GreetingTitle firstName={profile.data?.first_name} />}
        dateLabel={todayDateLabel()}
        brief={brief}
        onAction={onAction}
        onAskCoach={() => openCoach("/coach")}
        proteinLine={proteinLine}
        cores={<CoresScoreCard values={values} loading={today.loading} settled={!today.loading && focused} hint={hint} />}
        below={
          <>
            {setup?.show ? <GettingStartedCard view={setup} clearLogButton /> : null}
            <CheckInCard />
            <BodyCard />
            <MetricsRow />
          </>
        }
      />
    </Screen>
  );
}
