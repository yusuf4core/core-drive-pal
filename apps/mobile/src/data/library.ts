// The exercise library, custom exercises, templates and plans on the phone. Reads are cached (and saved with the
// cache, so the library works offline); writes go through packages/api and need a connection.
import {
  activatePlan, deleteCustomExercise, deleteTemplate, getPlan, listCustomExercises, listPlans, listTemplates, savePlan, saveCustomExercise, saveTemplate,
  type SavedPlan,
} from "@4core/api";
import type { CustomExerciseInput } from "@4core/core/custom-exercises";
import { setCustomExercises, type Exercise } from "@4core/core/exercises";
import { finalisePlan, planChoices } from "@4core/core/plan-editor";
import type { ExerciseTemplate, Programme } from "@4core/core/programmes";
import type { WorkoutTemplate } from "@4core/core/workout-templates";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { queryKeys } from "./queries";

const useUid = () => useAuth().session?.user.id ?? null;

export const libraryKeys = {
  custom: (uid: string) => [uid, "library", "custom"] as const,
  templates: (uid: string) => [uid, "library", "templates"] as const,
  plans: (uid: string) => [uid, "plans"] as const,
  plan: (uid: string, id: string) => [uid, "plans", id] as const,
};

export function useCustomExercises() {
  const uid = useUid();
  const q = useQuery({ queryKey: libraryKeys.custom(uid ?? "-"), queryFn: () => listCustomExercises(db), enabled: uid !== null });
  // In render, not an effect: a list that reads the registry in this same render must already see the new ones.
  useMemo(() => {
    if (uid && q.data) setCustomExercises(q.data);
  }, [uid, q.data]);
  return q;
}

/** Puts a changed list in the cache and in core's registry at once. */
function putCustom(client: ReturnType<typeof useQueryClient>, uid: string, change: (old: Exercise[]) => Exercise[]) {
  const next = change(client.getQueryData<Exercise[]>(libraryKeys.custom(uid)) ?? []);
  setCustomExercises(next);
  client.setQueryData<Exercise[]>(libraryKeys.custom(uid), next);
}

/** Keeps core's registry of the member's own exercises in step with the cache, so every list includes them. */
export function useCustomExerciseSync() {
  const uid = useUid();
  const custom = useCustomExercises();
  useEffect(() => {
    setCustomExercises(uid ? (custom.data ?? []) : []);
  }, [uid, custom.data]);
}

export function useSaveCustomExercise() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ input, id }: { input: CustomExerciseInput; id?: string }) => saveCustomExercise(db, input, id),
    onSuccess: (saved: Exercise) => putCustom(client, uid, (old) => [...old.filter((e) => e.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name))),
  });
}

export function useDeleteCustomExercise() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteCustomExercise(db, id),
    onSuccess: (_d, id) => putCustom(client, uid, (old) => old.filter((e) => e.id !== id)),
  });
}

export function useTemplates() {
  const uid = useUid();
  return useQuery({ queryKey: libraryKeys.templates(uid ?? "-"), queryFn: () => listTemplates(db), enabled: uid !== null });
}

export function useSaveTemplate() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  return useMutation({
    mutationFn: (t: { id?: string; name: string; exercises: ExerciseTemplate[] }) => saveTemplate(db, t),
    onSuccess: (saved: WorkoutTemplate) => client.setQueryData<WorkoutTemplate[]>(libraryKeys.templates(uid), (old) => [saved, ...(old ?? []).filter((t) => t.id !== saved.id)]),
  });
}

export function useDeleteTemplate() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteTemplate(db, id),
    onSuccess: (_d, id) => client.setQueryData<WorkoutTemplate[]>(libraryKeys.templates(uid), (old) => (old ?? []).filter((t) => t.id !== id)),
  });
}

/** The plans to switch between: generated and custom, latest version of each. */
export function usePlanChoices() {
  const uid = useUid();
  const q = useQuery({ queryKey: libraryKeys.plans(uid ?? "-"), queryFn: () => listPlans(db), enabled: uid !== null });
  const choices = useMemo(() => planChoices(q.data ?? []), [q.data]);
  return { ...q, choices };
}

export function usePlan(planId: string | null) {
  const uid = useUid();
  return useQuery({ queryKey: libraryKeys.plan(uid ?? "-", planId ?? "-"), queryFn: () => getPlan(db, planId!), enabled: uid !== null && planId !== null });
}

/**
 * Saves a custom plan as a new version and makes it the active one. Keeps the member's setup from the plan it replaces.
 * `opened` is the plan before the change (the editor's opened plan, the plan the coach saw): each session keeps the
 * minutes it was saved with, moved by the change (finalisePlan).
 */
export function useSaveCustomPlan() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ programme, opened, preferences }: { programme: Programme; opened: Programme | null; preferences: SavedPlan["plan"]["preferences"] }) =>
      savePlan(db, finalisePlan(programme, opened), { source: "custom", active: true, preferences }),
    onSuccess: (saved: SavedPlan) => {
      client.setQueryData(queryKeys.activePlan(uid), saved);
      void client.invalidateQueries({ queryKey: libraryKeys.plans(uid) });
    },
  });
}

export function useActivatePlan() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  return useMutation({
    mutationFn: (planId: string) => activatePlan(db, planId),
    onSuccess: () =>
      Promise.all([client.invalidateQueries({ queryKey: queryKeys.activePlan(uid) }), client.invalidateQueries({ queryKey: libraryKeys.plans(uid) })]),
  });
}
