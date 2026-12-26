import { t } from "@/lib/i18n";
// The plan editor extras joined to the editor (app/plan/edit.tsx): the first-use hint, the sets-a-week bars and
// Copy to another day. Each one is behind FEATURES.planEditorExtras and, with it off, draws nothing and reads nothing,
// so the editor is main's (tests/plan-editor-extras-flag.test.ts). The copy changes only the draft: it is kept when
// the member saves the plan, the way every other edit is. The age is the editor's own (the one its under-18 checks
// use): null while the profile loads, when the extras keep the under-18 limits.
import { engineSetsBand } from "@4core/core/onboarding-flow";
import { copyBlock, copyDay, copyTargets, sessionName, setsAWeek, type CopyResult, type CopyTarget } from "@4core/core/plan-editor-extras";
import type { Programme, ProgrammeDay } from "@4core/core/programmes";
import type { PlanDetails } from "@4core/core/train";
import { weekdaysInOrder } from "@4core/core/week-start";
import { useEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from "react";
import { useWindowDimensions, View } from "react-native";
import { useActivePlan } from "@/data/queries";
import { useAuth } from "@/lib/auth";
import { FEATURES } from "@/lib/features";
import { haptic } from "@/lib/haptics";
import { useReduceMotion } from "@/lib/motion";
import { getDraft, updateDraft } from "@/lib/plan-draft";
import { dismissPlanExtrasHint, usePlanExtrasHint } from "@/lib/plan-extras-hint";
import { useWeekSetting } from "@/lib/prefs";
import { useToast, type KeyboardScrollRef } from "@/ui";
import { CopyDayButtonView, CopyDaySheetView, ExtrasHintView, SetsAWeekView } from "./PlanEditorExtrasViews";

/** What the editor hands the extras: the plan as drawn, the age its checks use (null while loading) and its scroll view. */
/** `opened` is the plan as the editor opened it, so a copy is counted with the warm-up of the session it copies. */
export type PlanExtrasEditor = { programme: Programme; opened: Programme | null; age: number | null; scroll: RefObject<KeyboardScrollRef | null> };

export function PlanExtrasHint() {
  if (!FEATURES.planEditorExtras) return null;
  return <Hint />;
}

/** The signed-in member's id: the hint is remembered per member, not per phone. */
const useMemberId = () => useAuth().session?.user.id ?? null;

function Hint() {
  const uid = useMemberId();
  const show = usePlanExtrasHint(uid);
  return show ? <ExtrasHintView onDismiss={() => dismissPlanExtrasHint(uid)} /> : null;
}

export function PlanSetsBars({ programme, age }: { programme: Programme; age: number | null }) {
  if (!FEATURES.planEditorExtras) return null;
  return <Bars programme={programme} age={age} />;
}

function Bars({ programme, age }: { programme: Programme; age: number | null }) {
  const active = useActivePlan();
  // The guide as "Why this plan" reads it (why-plan.tsx): the setup answers' band, then the band saved with the plan.
  const band = age === null ? null : engineSetsBand(active.data?.plan.preferences ?? null, age);
  const details = (active.data?.plan.details ?? null) as PlanDetails | null;
  // While the age is not known: counts only, as under 18 (setsAWeek gives no guide for a null age).
  const data = useMemo(() => setsAWeek(programme, age, { band, details }), [programme, age, band?.[0], band?.[1], details]);
  return <SetsAWeekView data={data} />;
}

export function CopyDay({ editor, day }: { editor: PlanExtrasEditor; day: ProgrammeDay }) {
  if (!FEATURES.planEditorExtras) return null;
  return <Copy editor={editor} day={day} />;
}

/**
 * Copies a session on the draft as it is now, so nothing changed since the sheet opened is lost. A copy that is
 * refused leaves the draft alone, not even marked as changed.
 */
export function placeCopy(dayId: string, weekday: number, age: number | null): CopyResult | null {
  const draft = getDraft();
  if (!draft) return null;
  const r = copyDay(draft.programme, dayId, weekday, age, draft.kind === "plan" ? draft.opened : null);
  if (r.ok) updateDraft(() => r.programme);
  return r;
}

// The session a copy just made: its card scrolls into view when it first draws.
let justCopied: string | null = null;

/**
 * A marker at the top of each session card (out of the card's flow, so it moves nothing). When the card is the one a
 * copy just made, the editor scrolls its top (the session name and its new day) into view, a fifth of the way down the
 * screen, with no animation under Reduce Motion. Nothing with the flag off.
 */
export function CopiedHere({ editor, day }: { editor: PlanExtrasEditor; day: ProgrammeDay }) {
  if (!FEATURES.planEditorExtras) return null;
  return <Landing editor={editor} dayId={day.id} />;
}

function Landing({ editor, dayId }: { editor: PlanExtrasEditor; dayId: string }) {
  const still = useReduceMotion();
  const { height } = useWindowDimensions();
  const anchor = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (justCopied !== dayId) return;
    justCopied = null;
    const scroll = editor.scroll.current;
    const content = scroll?.getInnerViewRef?.();
    if (!scroll || !content) return;
    requestAnimationFrame(() => anchor.current?.measureLayout(content, (_x, y) => scroll.scrollTo({ y: Math.max(0, y - height * 0.2), animated: !still })));
  }, [dayId]);
  return <View ref={anchor} collapsable={false} pointerEvents="none" style={{ position: "absolute", top: 0, start: 0, width: 1, height: 1 }} />;
}

function Copy({ editor, day }: { editor: PlanExtrasEditor; day: ProgrammeDay }) {
  const { programme, opened, age } = editor;
  const uid = useMemberId();
  const toast = useToast();
  const { weekStart } = useWeekSetting();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState<CopyTarget | null>(null);
  // Until the age is known the under-18 limits hold; a session they would stop says it is waiting (copyBlock).
  const blocked = copyBlock(programme, day.id, age, opened);
  const session = sessionName(programme, day.id);
  const targets = useMemo(() => copyTargets(programme, day.id, weekdaysInOrder(weekStart)), [programme, day.id, weekStart]);

  const place = (target: CopyTarget) => {
    const r = placeCopy(day.id, target.weekday, age);
    if (!r) return;
    if (!r.ok) {
      haptic.warning();
      toast(r.reason, "error");
      return;
    }
    justCopied = r.copyId;
    haptic.success();
    dismissPlanExtrasHint(uid);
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
    <View>
      <CopyDayButtonView session={session} blocked={blocked} onPress={() => setOpen(true)} />
      <CopyDaySheetView visible={open} session={session} targets={targets} confirming={confirming} onPick={pick} onConfirm={confirm} onBack={() => setConfirming(null)} onClose={close} />
    </View>
  );
}
