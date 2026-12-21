// The weekly recap and Wrapped for the signed-in member: reads through packages/api, cards from packages/core.
import { getRecapData, getWrappedData } from "@4core/api";
import { ageOn } from "@4core/core/game-replay";
import { recapToday, recapWeek, weeklyRecap, type Story } from "@4core/core/recap";
import { monthRange, previousMonth, wrappedStats, wrappedStory } from "@4core/core/wrapped";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useAuth } from "@/lib/auth";
import { useUnits, useWeekSetting } from "@/lib/prefs";
import { db } from "@/lib/supabase";
import { useActivePlan, useGameState, useProfile } from "./queries";

export type StoryQuery = { story: Story | null; pending: boolean; error: boolean; retry: () => void; strava: boolean };

export function useWeeklyRecap(): StoryQuery {
  const uid = useAuth().session?.user.id ?? null;
  const setting = useWeekSetting();
  const units = useUnits();
  const { from, to } = recapWeek(recapToday(Date.now()), setting);
  const data = useQuery({ queryKey: [uid ?? "-", "recap", from, to], queryFn: () => getRecapData(db, from, to), enabled: uid !== null });
  const profile = useProfile().data;
  const game = useGameState().data;
  const plan = useActivePlan().data;
  const story = useMemo(() => {
    if (!data.data || !profile) return null;
    return weeklyRecap({ ...data.data, from, to, who: { firstName: profile.first_name, age: ageOn(profile.date_of_birth, Date.now()), units }, streakDays: game?.streak_days ?? 0, plannedDays: plan?.programme.days.length ?? null });
  }, [data.data, profile, game?.streak_days, plan, from, to, units]);
  const strava = !!data.data?.workouts.some((w) => w.cardio?.source === "Strava");
  return { story, pending: data.isPending || !profile, error: data.isError, retry: () => void data.refetch(), strava };
}

export function useWrapped(): StoryQuery {
  const uid = useAuth().session?.user.id ?? null;
  const units = useUnits();
  const month = previousMonth(recapToday(Date.now()));
  const { from, to } = monthRange(month);
  const data = useQuery({ queryKey: [uid ?? "-", "wrapped", month], queryFn: () => getWrappedData(db, from, to), enabled: uid !== null });
  const profile = useProfile().data;
  const story = useMemo(() => {
    if (!data.data || !profile) return null;
    return wrappedStory(wrappedStats({ ...data.data, month }), { firstName: profile.first_name, age: ageOn(profile.date_of_birth, Date.now()), units });
  }, [data.data, profile, month, units]);
  const strava = !!data.data?.workouts.some((w) => w.cardio?.source === "Strava");
  return { story, pending: data.isPending || !profile, error: data.isError, retry: () => void data.refetch(), strava };
}
