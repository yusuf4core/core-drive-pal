// Body metrics, the weekly nutrition check-in and adaptive training on the phone. The rules are in packages/core
// (body-metrics.ts, nutrition-checkin.ts, adaptive-training.ts); this file only reads, writes and caches.
import { answerNutritionCheckIn, answerPlanChange, dailyIntake, deleteBodyEntry, listBodyEntries, listCalorieChanges, listCheckIns, regenerateEnginePlan, saveBodyEntry, saveBodyTarget, updateProfile, type BodyTarget, type CheckInAnswer } from "@4core/api";
import { bigChange } from "@4core/core/adaptive-training";
import { checkTarget, series, trendChange, trendLine, type BodyEntry, type MetricId } from "@4core/core/body-metrics";
import { localDateKey } from "@4core/core/data";
import { previousDay } from "@4core/core/fuel";
import { ageOn, userProfileFromRow } from "@4core/core/game-replay";
import { checkInDue, checkInToShowAndSave, checkInWeek, type CheckIn } from "@4core/core/nutrition-checkin";
import { profileDayTargets } from "@4core/core/plan-nutrition";
import { planDays } from "@4core/core/train";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { useAuth } from "@/lib/auth";
import { usePrefs } from "@/lib/prefs";
import { db } from "@/lib/supabase";
import { queryKeys, useActivePlan, useProfile } from "./queries";
import { trainKeys, useWorkoutHistory } from "./train";

const useUid = () => useAuth().session?.user.id ?? null;
export const bodyKeys = {
  entries: (uid: string) => [uid, "body", "entries"] as const,
  intake: (uid: string) => [uid, "body", "intake"] as const,
  checkIns: (uid: string) => [uid, "body", "check-ins"] as const,
  changes: (uid: string) => [uid, "calorie-changes"] as const,
  weighIns: (uid: string) => [uid, "weigh-ins"] as const,
};
/** How far back the charts go. */
const LOOK_BACK_DAYS = 365;

export function useBodyEntries() {
  const uid = useUid();
  return useQuery({ queryKey: bodyKeys.entries(uid ?? "-"), queryFn: () => listBodyEntries(db, previousDay(localDateKey(), LOOK_BACK_DAYS)), enabled: uid !== null });
}

/** The member’s age now, for the under-18 rules. 0 until the profile is read, which counts as under 18. */
export function useAge(): number {
  const { data } = useProfile();
  return data ? ageOn(data.date_of_birth, Date.now()) : 0;
}

/** One metric’s readings with the smoothed trend, and the change a week over the last 4 weeks. */
export function useMetricTrend(metric: MetricId) {
  const entries = useBodyEntries();
  return useMemo(() => {
    const points = trendLine(series(entries.data ?? [], metric));
    return { points, latest: points.at(-1) ?? null, change: trendChange(points, localDateKey()) };
  }, [entries.data, metric]);
}

function useInvalidateBody() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  return () => Promise.all([bodyKeys.entries(uid), bodyKeys.weighIns(uid), queryKeys.profile(uid)].map((queryKey) => client.invalidateQueries({ queryKey })));
}

export function useSaveBodyEntry() {
  const invalidate = useInvalidateBody();
  return useMutation({ mutationFn: (entry: BodyEntry) => saveBodyEntry(db, entry), onSuccess: invalidate });
}

export function useDeleteBodyEntry() {
  const invalidate = useInvalidateBody();
  return useMutation({ mutationFn: (date: string) => deleteBodyEntry(db, date), onSuccess: invalidate });
}

export function useSaveBodyTarget() {
  const invalidate = useInvalidateBody();
  // Refreshed on a refusal too: the database may hold a newer weigh-in than the phone, and the sheet's own check then
  // sees it, so a retry does not meet the same refusal.
  return useMutation({ mutationFn: (target: BodyTarget) => saveBodyTarget(db, target), onSettled: invalidate });
}

export function useCheckIns() {
  const uid = useUid();
  return useQuery({ queryKey: bodyKeys.checkIns(uid ?? "-"), queryFn: () => listCheckIns(db, previousDay(localDateKey(), 120)), enabled: uid !== null });
}

/**
 * This week’s nutrition check-in: shown on Today until answered with Apply or Keep. Null while loading, when it is
 * answered, or when there is not enough data yet (Body metrics then says what it needs).
 */
export function useNutritionCheckIn(): { checkIn: CheckIn | null; due: boolean; answer: (decision: "applied" | "kept") => Promise<void>; answering: boolean } {
  const uid = useUid();
  const client = useQueryClient();
  const { data: profile } = useProfile();
  const prefs = usePrefs();
  const entries = useBodyEntries();
  const checkIns = useCheckIns();
  const changes = useQuery({ queryKey: bodyKeys.changes(uid ?? "-"), queryFn: () => listCalorieChanges(db), enabled: uid !== null });
  const intake = useQuery({ queryKey: bodyKeys.intake(uid ?? "-"), queryFn: () => dailyIntake(db, previousDay(localDateKey(), 15)), enabled: uid !== null });
  const today = localDateKey();

  // Shown in the member's unit; saved in kilos, as the coach reads the saved words beside body lines in kilos.
  const pair = useMemo(() => {
    if (!profile?.sex || !entries.data || !intake.data || !changes.data) return null;
    const p = userProfileFromRow(profile);
    const age = ageOn(profile.date_of_birth, Date.now());
    const weighIns = series(entries.data, "weight").map((w) => ({ date: w.date, kg: w.value }));
    const target = checkTarget({ goal: p.goal, targetKg: profile.target_weight_kg === null ? null : Number(profile.target_weight_kg), targetDate: profile.target_date, currentKg: weighIns.at(-1)?.kg ?? null, heightCm: p.heightCm || null, age, today });
    return checkInToShowAndSave({
      weighIns,
      intake: intake.data,
      // A rest day’s target, as the check-in compares whole weeks.
      currentKcal: profileDayTargets(p, age, false).kcal,
      adjustedSoFar: changes.data.reduce((n, c) => n + c.kcal, 0),
      goal: p.goal,
      sex: p.sex,
      age,
      today,
      targetPerWeekKg: target.ok ? target.perWeekKg : null,
      hideNumbers: prefs.hideNumbers,
      weightUnit: prefs.units.weight,
    });
  }, [profile, entries.data, intake.data, changes.data, prefs.hideNumbers, prefs.units.weight, today]);
  const checkIn = pair?.shown ?? null;
  const saved = pair?.saved ?? null;

  const answered = (checkIns.data ?? []).filter((c) => c.kind === "nutrition").map((c) => c.weekOf);
  const due = checkIn !== null && checkIn.status !== "not-enough" && checkInDue(answered, today);
  const mutation = useMutation({
    mutationFn: async (decision: "applied" | "kept") => {
      if (!saved || saved.status === "not-enough") return;
      await answerNutritionCheckIn(db, saved, decision, today);
    },
    onSuccess: () => uid ? Promise.all([bodyKeys.checkIns(uid), bodyKeys.changes(uid), queryKeys.profile(uid)].map((queryKey) => client.invalidateQueries({ queryKey }))) : undefined,
  });
  return { checkIn, due, answer: (d) => mutation.mutateAsync(d), answering: mutation.isPending };
}

/** A suggested big change to the plan (fewer days), until Apply or Not now this week. */
export function usePlanChangeSuggestion() {
  const uid = useUid();
  const client = useQueryClient();
  const plan = useActivePlan();
  const history = useWorkoutHistory();
  const checkIns = useCheckIns();
  const today = localDateKey();
  const dismissed = (checkIns.data ?? []).filter((c: CheckInAnswer) => c.kind === "fewer-days").map((c) => c.weekOf);
  // The plan as built, counted as This week counts it (planDays in core), so the card and “2 of 5 done” agree.
  const days = plan.data ? planDays(plan.data.programme) : 0;
  // Only weeks on this plan count, so a new member is never told they missed weeks before they joined.
  const since = plan.data?.plan.created_at ? localDateKey(new Date(plan.data.plan.created_at)) : null;
  const suggestion = plan.data && history.data && checkIns.data ? bigChange({ today, planDays: days, trainingDays: plan.data.programme.daysPerWeek, history: history.data, since, dismissed }) : null;
  const mutation = useMutation({
    mutationFn: async (decision: "applied" | "kept") => {
      if (!suggestion) return;
      if (decision === "applied") {
        await regenerateEnginePlan(db, { replaceOwn: true, change: { trainingDays: suggestion.to } });
        await updateProfile(db, { training_days: suggestion.to });
      }
      await answerPlanChange(db, "fewer-days", checkInWeek(today), decision, suggestion.reason);
    },
    onSuccess: () => uid ? Promise.all([bodyKeys.checkIns(uid), queryKeys.activePlan(uid), queryKeys.profile(uid), trainKeys.recent(uid)].map((queryKey) => client.invalidateQueries({ queryKey }))) : undefined,
  });
  return { suggestion, answer: (d: "applied" | "kept") => mutation.mutateAsync(d), answering: mutation.isPending };
}
