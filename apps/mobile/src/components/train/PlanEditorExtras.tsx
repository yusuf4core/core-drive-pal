import { t } from "@/lib/i18n";
// The plan editor extras joined to the editor (app/plan/edit.tsx): the first-use hint, the sets-a-week bars and
// Copy to another day. Each one is behind FEATURES.planEditorExtras and, with it off, draws nothing and reads nothing,
// so the editor is main's (tests/plan-editor-extras-flag.test.ts). The copy changes only the draft: it is kept when
// the member saves the plan, the way every other edit is.
import { ageOn } from "@4core/core/game-replay";
import { engineSetsBand } from "@4core/core/onboarding-flow";
import { copyBlock, copyDay, copyTargets, setsAWeek, type CopyTarget } from "@4core/core/plan-editor-extras";
import type { Programme, ProgrammeDay } from "@4core/core/programmes";
import { weekdaysInOrder } from "@4core/core/week-start";
import { useMemo, useState } from "react";
import { useActivePlan, useProfile } from "@/data/queries";
import { FEATURES } from "@/lib/features";
import { haptic } from "@/lib/haptics";
import { updateDraft } from "@/lib/plan-draft";
import { dismissPlanExtrasHint, usePlanExtrasHint } from "@/lib/plan-extras-hint";
import { useWeekSetting } from "@/lib/prefs";
import { useToast } from "@/ui";
import { CopyDayButtonView, CopyDaySheetView, ExtrasHintView, SetsAWeekView } from "./PlanEditorExtrasViews";

/** The member's age, or 0 while it is not known (the rules then treat them as under 18). */
function useAge(): number {
  const profile = useProfile();
  return ageOn(profile.data?.date_of_birth, Date.now());
}

export function PlanExtrasHint() {
  if (!FEATURES.planEditorExtras) return null;
  return <Hint />;
}

function Hint() {
  const show = usePlanExtrasHint();
  return show ? <ExtrasHintView onDismiss={dismissPlanExtrasHint} /> : null;
}

export function PlanSetsBars({ programme }: { programme: Programme }) {
  if (!FEATURES.planEditorExtras) return null;
  return <Bars programme={programme} />;
}

function Bars({ programme }: { programme: Programme }) {
  const age = useAge();
  const active = useActivePlan();
  const band = engineSetsBand(active.data?.plan.preferences ?? null, age);
  const data = useMemo(() => setsAWeek(programme, age, band), [programme, age, band?.[0], band?.[1]]);
  return <SetsAWeekView data={data} />;
}

export function CopyDay({ programme, day }: { programme: Programme; day: ProgrammeDay }) {
  if (!FEATURES.planEditorExtras) return null;
  return <Copy programme={programme} day={day} />;
}

function Copy({ programme, day }: { programme: Programme; day: ProgrammeDay }) {
  const age = useAge();
  const toast = useToast();
  const { weekStart } = useWeekSetting();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState<CopyTarget | null>(null);
  const blocked = copyBlock(programme, day.id, age);
  const targets = useMemo(() => copyTargets(programme, day.id, weekdaysInOrder(weekStart)), [programme, day.id, weekStart]);

  const place = (target: CopyTarget) => {
    // Worked out on the draft as it is now, so nothing changed since the sheet opened is lost.
    let result: ReturnType<typeof copyDay> | null = null;
    updateDraft((p) => {
      const r = copyDay(p, day.id, target.weekday, age);
      result = r;
      return r.ok ? r.programme : p;
    });
    const r = result as ReturnType<typeof copyDay> | null;
    if (!r) return;
    if (!r.ok) {
      haptic.warning();
      toast(r.reason, "error");
      return;
    }
    haptic.success();
    dismissPlanExtrasHint();
    toast(t("planExtras:copy.done", { day: target.name }));
  };

  const close = () => {
    setOpen(false);
    setConfirming(null);
  };
  const pick = (target: CopyTarget) => {
    if (target.replaces) return setConfirming(target);
    close();
    place(target);
  };
  const confirm = (target: CopyTarget) => {
    close();
    place(target);
  };

  // An empty session has nothing to copy: no button until it has an exercise (Add exercise sits just above).
  if (day.exercises.length === 0) return null;
  return (
    <>
      <CopyDayButtonView title={day.title} blocked={blocked} onPress={() => setOpen(true)} />
      <CopyDaySheetView visible={open} title={day.title} targets={targets} confirming={confirming} onPick={pick} onConfirm={confirm} onBack={() => setConfirming(null)} onClose={close} />
    </>
  );
}
