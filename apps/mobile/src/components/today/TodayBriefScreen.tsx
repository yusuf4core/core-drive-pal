// Today as the coach's daily brief, with the member's own data. Behind FEATURES.todayBrief (off): with it off, Today is
// the layout on main. Reads the same hooks Today, Fuel and Train read, builds the brief in core (today-brief.ts) and
// dispatches each action to the screen that already does it. Nothing new is saved here.
import { t } from "@/lib/i18n";
import { localDateKey } from "@4core/core/data";
import { draftsFromEntries } from "@4core/core/fuel";
import { ageOn } from "@4core/core/game-replay";
import { gpsKind } from "@4core/core/gps-run";
import { nextUpSession } from "@4core/core/next-up";
import { todayBrief, type BriefAction } from "@4core/core/today-brief";
import { closesPerformance } from "@4core/core/workout-credit";
import { router, useIsFocused } from "expo-router";
import { useState } from "react";
import { BodyCard, CheckInCard } from "@/components/today/BodyCards";
import { GettingStartedCard } from "@/components/today/GettingStartedCard";
import { GreetingTitle } from "@/components/today/GreetingTitle";
import { MetricsRow } from "@/components/today/MetricsRow";
import { useCoresHint } from "@/components/today/TodayBrief";
import { CoresScoreCard, TodayBriefLayout, todayDateLabel } from "@/components/today/TodayBriefView";
import { useAiGate } from "@/data/coach";
import { useSyncConnectedAppsOnOpen } from "@/data/connections";
import { useFoodLog, useFuelActions, useSleep, useTodayCores, useWater } from "@/data/fuel";
import { useGettingStarted, useGettingStartedState } from "@/data/getting-started";
import { usePlayFairOnToday } from "@/data/play-fair";
import { useActivePlan, useGameState, useProfile, useWeekWorkouts } from "@/data/queries";
import { useGpsSession } from "@/lib/gps-recorder";
import { useLive } from "@/lib/live-workout";
import { openConfirm } from "@/lib/log-draft";
import { useDisplay } from "@/lib/display";
import { useWeekSetting } from "@/lib/prefs";
import { useFormat } from "@/lib/units";
import { Screen, useToast, type CoreKey } from "@/ui";

/** What each brief action does: the same screens Train, Fuel and + Log open. */
export function useBriefActions() {
  const actions = useFuelActions();
  return (a: BriefAction) => {
    switch (a.kind) {
      case "resumeWorkout": return router.push("/logger");
      case "resumeGps": return router.push("/run");
      case "startSession": return router.push({ pathname: "/session/[dayId]", params: { dayId: a.dayId } });
      case "openPlan": return router.push("/train");
      case "setTargets": return router.push("/targets");
      case "logMeal": return router.push({ pathname: "/log/food", params: { meal: a.slot } });
      case "repeatMeal": return openConfirm({ drafts: draftsFromEntries(a.entries, "copy"), meal: a.slot, date: localDateKey() });
      // Fuel's own write: one haptic, the toast with Undo, and the same game-sync as Fuel.
      case "addWater": return actions.addWater(a.ml);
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
  const setupState = useGettingStartedState();
  const live = useLive();
  const gps = useGpsSession();
  const fmt = useFormat();
  const openCoach = useAiGate();
  const onAction = useBriefActions();
  const hint = useCoresHint();
  const { logButtonSide } = useDisplay();
  usePlayFairOnToday(focused);

  const cores = today.cores;
  const values: Record<CoreKey, number> = { energy: cores?.energy ?? 0, performance: cores?.performance ?? 0, hydration: cores?.hydration ?? 0, recovery: cores?.recovery ?? 0 };

  // Built on every render (cores is a new object each time), so the hour and the date are always current.
  const ready = !!profile.data && !plan.isPending && !workouts.isPending && !food.isPending && !water.isPending && !sleep.isPending && !today.loading;
  const brief = ready
    ? (() => {
        const now = new Date();
        const next = plan.data ? nextUpSession(plan.data.programme, workouts.data ?? [], now, plan.data.plan.created_at, weekSetting) : null;
        return todayBrief({
          now,
          today: day,
          age: ageOn(profile.data!.date_of_birth, Date.now()),
          joinedOn: profile.data!.created_at ? localDateKey(new Date(profile.data!.created_at)) : null,
          plan: plan.data ? { name: plan.data.plan.name, next } : null,
          live: live ? { kind: "workout", title: live.title } : gps.run ? { kind: "gps", title: gpsKind(gps.run.kind).label } : null,
          log: food.data ?? [],
          waterMl: (water.data ?? []).reduce((n, w) => n + w.amount_ml, 0),
          targets: cores ? cores.targets : null,
          sleepLogged: !!sleep.data,
          workedOutToday: (workouts.data ?? []).some((w) => w.date === day && closesPerformance(w)),
          waterEverLogged: setupState.data?.waterLogged ?? true,
          energyUnit: fmt.units.energy,
          hideNumbers: fmt.hidden,
          formatLiquid: fmt.liquidTotal,
        });
      })()
    : null;
  // Nothing to show and the profile failed (no connection, nothing saved): a message and Try again, not a skeleton.
  const failed = !brief && (profile.isError || plan.isError || food.isError || water.isError);

  // Day one: the brief's water row carries the first glass, so Getting started does not offer it a second time.
  const briefHasWater = !!brief?.items.some((i) => i.id === "water");
  const setupView = setup?.show ? (briefHasWater ? { ...setup, items: setup.items.filter((i) => i.id !== "water") } : setup) : null;

  const refresh = async () => {
    setRefreshing(true);
    const results = await Promise.allSettled([today.refetch(), game.refetch(), plan.refetch(), workouts.refetch(), profile.refetch(), food.refetch(), water.refetch(), sleep.refetch(), setupState.refetch()]);
    setRefreshing(false);
    if (results.some((r) => r.status === "rejected" || ("isError" in r.value && r.value.isError))) toast(t("errors:tabs.today.couldNotRefreshCheckYour"), "error");
  };

  return (
    <Screen nativeHeader logButton refreshing={refreshing} onRefresh={refresh}>
      <TodayBriefLayout
        logButtonSide={logButtonSide}
        greeting={<GreetingTitle firstName={profile.data?.first_name} />}
        dateLabel={todayDateLabel()}
        brief={brief}
        error={failed ? { onRetry: () => void refresh(), retrying: refreshing } : null}
        onAction={onAction}
        onAskCoach={() => openCoach("/coach")}
        cores={<CoresScoreCard values={values} loading={today.loading} settled={!today.loading && focused} hint={hint} onOpenCore={(id) => router.push({ pathname: "/core/[id]", params: { id } })} />}
        below={
          <>
            {setupView && setupView.items.length > 0 ? <GettingStartedCard view={setupView} clearLogButton /> : null}
            <CheckInCard />
            <BodyCard />
            <MetricsRow />
          </>
        }
      />
    </Screen>
  );
}
