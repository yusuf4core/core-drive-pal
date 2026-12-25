// Plan answers: the goal, days, session length, equipment and injuries the plan is made from. Change any, then
// Rebuild my plan makes it again. Nothing changes until then.
import { t } from "@/lib/i18n";
import { currentPlanAnswers, rebuildPlanWithAnswers, YouthTargetError } from "@4core/api";
import { ageOn } from "@4core/core/game-replay";
import { effectiveSessionMinutes, EQUIPMENT_OPTIONS, fineTuneSessionLengths, GOAL_OPTIONS_PLAIN, planAnswersChange, planRuns, rebuiltPlanName, type OnboardingAnswers } from "@4core/core/onboarding-flow";
import { goalLabel } from "@4core/core/goals";
import { INJURIES, INJURY_LABELS, RUNNING_LEVEL_LABELS, RUNNING_LEVELS, type Injury } from "@4core/core/plan-engine";
import { sessionLengthLabel } from "@4core/core/getting-started";
import { plannedStrengthMinutes } from "@4core/core/session-length";
import { planRebuiltLine } from "@4core/core/train";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { PlanAnswerGoals } from "@/components/PlanAnswerGoals";
import { Alert, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { queryKeys, useActivePlan } from "@/data/queries";
import { libraryKeys } from "@/data/library";
import { useAuth } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { db } from "@/lib/supabase";
import { FEATURES } from "@/lib/features";
import { Button, ChevronLeft, Header, IconButton, ListGroup, ListRow, Screen, space, Text, useColours, useFooterInForm, useToast } from "@/ui";
import { pickFrom } from "./training";

type Editable = Pick<OnboardingAnswers, "goal" | "trainingDays" | "sessionMinutes" | "sessionMinutesChosen" | "equipment" | "injuryAnswer" | "injuries" | "runningLevel">;
const DAYS = [2, 3, 4, 5, 6] as const;

export default function PlanAnswersScreen() {
  const c = useColours();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const inline = useFooterInForm();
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
      // A goal or days picked here answers a question skipped in onboarding: off the skipped list, as Getting started
      // does, so the plan is built from it rather than as the Starter plan (planAnswersChange in core).
      const change = saved.data ? planAnswersChange(saved.data, edit) : edit;
      const r = await rebuildPlanWithAnswers(db, change, { replaceOwn });
      if (r.kind === "ask") {
        Alert.alert(t("screens:settings.planAnswers.replaceYourOwnPlan"), t("screens:settings.planAnswers.aNewPlanIsMade"), [
          { text: t("screens:settings.planAnswers.cancel"), style: "cancel" },
          { text: t("screens:settings.planAnswers.replace"), onPress: () => void rebuild(true) },
        ], { cancelable: true });
        return;
      }
      client.setQueryData(queryKeys.activePlan(uid), r.plan);
      void client.invalidateQueries({ queryKey: queryKeys.profile(uid) });
      void client.invalidateQueries({ queryKey: libraryKeys.plans(uid) });
      void client.invalidateQueries({ queryKey: ["plan-answers", uid] });
      setEdit({});
      haptic.success();
      // What the plan is now, from what the rebuild returned (planRebuiltLine in core).
      // Named from the answers the rebuild used: an event by its name, a skipped goal or days as the Starter plan.
      const used = saved.data ? { ...saved.data, ...change } : null;
      const name = used ? rebuiltPlanName(used, r.goal) : goalLabel(r.goal);
      toast(planRebuiltLine({ name, days: r.plan.plan.days_per_week, goalChanged: edit.goal !== undefined && edit.goal !== saved.data?.goal }));
    } catch (error) {
      // Not reachable today (no answer here writes a target), but if the database ever refuses an under 18's target,
      // say so in core's words rather than blame the connection.
      toast(error instanceof YouthTargetError ? error.message : t("errors:settings.planAnswers.couldNotRebuildYourPlan"), "error");
    } finally {
      setBusy(false);
    }
  };

  // Rebuild my plan and its line stay pinned under the list, so they are in reach without scrolling. At accessibility
  // text sizes they join the end of the list instead, as on other forms (useFooterInForm).
  const action = a ? (
    <>
      <Button label={busy ? t("screens:settings.planAnswers.rebuildingYourPlan") : t("screens:settings.planAnswers.rebuildMyPlan")} disabled={!changed || busy} loading={busy} onPress={() => void rebuild()} />
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>
        {changed ? t("screens:settings.planAnswers.yourWorkoutsXpAndLevels") : t("screens:settings.planAnswers.changeAnAnswerThenRebuild")}
      </Text>
    </>
  ) : null;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Screen header={<Header title={t("screens:settings.planAnswers.planAnswers")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.planAnswers.back")} onPress={() => router.back()} />} />}>
        {saved.isError ? <Text tone="muted">{t("screens:settings.planAnswers.couldNotLoadYourAnswers")}</Text> : null}
        {a ? (
          <>
            {/* Plain descriptions whatever the onboarding flag says: here there is no onboarding around them to explain
                a surplus or a deficit. Onboarding keeps following the flag. */}
            <PlanAnswerGoals options={GOAL_OPTIONS_PLAIN} goal={a.goal} age={age} onPick={(goal) => set({ goal })} />
            <ListGroup title={t("screens:settings.planAnswers.yourWeek")}>
              <ListRow label={t("screens:settings.planAnswers.daysAWeek")} value={`${a.trainingDays}`} onPress={() => pickFrom(t("screens:settings.planAnswers.daysAWeek"), DAYS, (d) => t("screens:settings.planAnswers.days", { d }), (d) => set({ trainingDays: d }))} />
              <ListRow label={t("screens:settings.planAnswers.sessionLength")} value={sessionLengthLabel(planned, minutes)} onPress={() => pickFrom(t("screens:settings.planAnswers.sessionLength"), lengths, (m) => t("screens:settings.planAnswers.min", { m }), (m) => set({ sessionMinutes: m, sessionMinutesChosen: true }))} />
            </ListGroup>
            {/* In plain words (PR 121), whenever the plan has running in it, so a goal changed to sport asks it too (planRuns). */}
            {FEATURES.onboardingPlainWords && planRuns(a) ? (
              <ListGroup title={t("screens:settings.planAnswers.howMuchDoYouRun")}>
                {RUNNING_LEVELS.map((o) => <ListRow key={o} label={RUNNING_LEVEL_LABELS[o]} selected={a.runningLevel === o} onPress={() => set({ runningLevel: o })} />)}
              </ListGroup>
            ) : null}
            <ListGroup title={t("screens:settings.planAnswers.equipment")}>
              {EQUIPMENT_OPTIONS.map((o) => <ListRow key={o.id} label={o.label} selected={a.equipment === o.id} onPress={() => set({ equipment: o.id })} />)}
            </ListGroup>
            <ListGroup title={t("screens:settings.planAnswers.injuriesToWorkAround")}>
              {INJURIES.map((i) => <ListRow key={i} label={INJURY_LABELS[i]} toggle={{ value: a.injuries.includes(i), onChange: () => toggleInjury(i) }} />)}
            </ListGroup>
            {inline ? action : null}
          </>
        ) : null}
      </Screen>
      {action && !inline ? (
        <View style={{ gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: Math.max(insets.bottom, space.lg), borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.bg }}>{action}</View>
      ) : null}
    </View>
  );
}
