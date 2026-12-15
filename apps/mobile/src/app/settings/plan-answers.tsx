// Plan answers: the goal, days, session length, equipment and injuries the plan is made from. Change any, then
// Rebuild my plan makes it again. Nothing changes until then.
import { currentPlanAnswers, rebuildPlanWithAnswers } from "@4core/api";
import { ageOn } from "@4core/core/game-replay";
import { effectiveSessionMinutes, EQUIPMENT_OPTIONS, fineTuneSessionLengths, GOAL_OPTIONS, type OnboardingAnswers } from "@4core/core/onboarding-flow";
import { INJURIES, INJURY_LABELS, type Injury } from "@4core/core/plan-engine";
import { sessionLengthLabel } from "@4core/core/getting-started";
import { plannedStrengthMinutes } from "@4core/core/session-length";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useState } from "react";
import { Alert } from "react-native";
import { queryKeys, useActivePlan } from "@/data/queries";
import { libraryKeys } from "@/data/library";
import { useAuth } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { db } from "@/lib/supabase";
import { Button, Header, IconButton, ListGroup, ListRow, Screen, Text, space, useColours, useToast } from "@/ui";
import { pickFrom } from "./training";

type Editable = Pick<OnboardingAnswers, "goal" | "trainingDays" | "sessionMinutes" | "sessionMinutesChosen" | "equipment" | "injuryAnswer" | "injuries">;
const DAYS = [2, 3, 4, 5, 6] as const;

export default function PlanAnswersScreen() {
  const c = useColours();
  const toast = useToast();
  const client = useQueryClient();
  const uid = useAuth().session?.user.id ?? "-";
  const saved = useQuery({ queryKey: ["plan-answers", uid], queryFn: () => currentPlanAnswers(db) });
  const [edit, setEdit] = useState<Partial<Editable>>({});
  const [busy, setBusy] = useState(false);
  const a = saved.data ? { ...saved.data, ...edit } : null;
  const changed = Object.keys(edit).length > 0;
  // Until chosen, the length comes from the goal. Under 18s are offered up to 60 minutes.
  const age = a ? ageOn(`${a.dob.y}-${a.dob.m}-${a.dob.d}`, Date.now()) : 30;
  const minutes = a ? effectiveSessionMinutes(a, age) : 60;
  const lengths = fineTuneSessionLengths(age);
  // What the plan's sessions take now, with the most they may take: “About 45 min (up to 60)”. A new length shows as
  // “Up to 75 min” until the plan is rebuilt.
  const active = useActivePlan();
  const planned = edit.sessionMinutes === undefined && active.data ? plannedStrengthMinutes(active.data.programme.days) : null;
  const set = (patch: Partial<Editable>) => {
    haptic.selection();
    setEdit((e) => ({ ...e, ...patch }));
  };
  const toggleInjury = (i: Injury) => {
    const now = a?.injuries ?? [];
    const injuries = now.includes(i) ? now.filter((x) => x !== i) : [...now, i];
    set({ injuries, injuryAnswer: injuries.length ? "yes" : "no" });
  };

  const rebuild = async (replaceOwn = false) => {
    setBusy(true);
    try {
      const r = await rebuildPlanWithAnswers(db, edit, { replaceOwn });
      if (r.kind === "ask") {
        Alert.alert("Replace your own plan?", "A new plan is made from your answers. Your own plan stays in Your plans to switch back to, and your workouts, XP and levels stay.", [
          { text: "Cancel", style: "cancel" },
          { text: "Replace", onPress: () => void rebuild(true) },
        ]);
        return;
      }
      client.setQueryData(queryKeys.activePlan(uid), r.plan);
      void client.invalidateQueries({ queryKey: queryKeys.profile(uid) });
      void client.invalidateQueries({ queryKey: libraryKeys.plans(uid) });
      void client.invalidateQueries({ queryKey: ["plan-answers", uid] });
      setEdit({});
      haptic.success();
      toast("Your plan is rebuilt from your answers.");
    } catch {
      toast("Could not rebuild your plan. Check your connection.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<Header title="Plan answers" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      {saved.isError ? <Text tone="muted">Could not load your answers. Check your connection.</Text> : null}
      {a ? (
        <>
          <ListGroup title="Goal">
            {GOAL_OPTIONS.filter((g) => g.id !== "event").map((g) => <ListRow key={g.id} label={g.label} selected={a.goal === g.id} onPress={() => set({ goal: g.id })} />)}
          </ListGroup>
          <ListGroup title="Your week">
            <ListRow label="Days a week" value={`${a.trainingDays}`} onPress={() => pickFrom("Days a week", DAYS, (d) => `${d} days`, (d) => set({ trainingDays: d }))} />
            <ListRow label="Session length" value={sessionLengthLabel(planned, minutes)} onPress={() => pickFrom("Session length", lengths, (m) => `${m} min`, (m) => set({ sessionMinutes: m, sessionMinutesChosen: true }))} />
          </ListGroup>
          <ListGroup title="Equipment">
            {EQUIPMENT_OPTIONS.map((o) => <ListRow key={o.id} label={o.label} selected={a.equipment === o.id} onPress={() => set({ equipment: o.id })} />)}
          </ListGroup>
          <ListGroup title="Injuries to work around">
            {INJURIES.map((i) => <ListRow key={i} label={INJURY_LABELS[i]} toggle={{ value: a.injuries.includes(i), onChange: () => toggleInjury(i) }} />)}
          </ListGroup>
          <Button label={busy ? "Rebuilding your plan" : "Rebuild my plan"} disabled={!changed || busy} loading={busy} onPress={() => void rebuild()} />
          <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>
            {changed ? "Your workouts, XP and levels stay. The new plan starts this week." : "Change an answer, then rebuild."}
          </Text>
        </>
      ) : null}
    </Screen>
  );
}
