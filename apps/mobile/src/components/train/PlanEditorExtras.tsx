import { t } from "@/lib/i18n";
// The plan editor extras joined to the editor (app/plan/edit.tsx): the first-use hint, the sets-a-week bars and
// Copy to another day. Each one is behind FEATURES.planEditorExtras and, with it off, draws nothing and reads nothing,
// so the editor is main's (tests/plan-editor-extras-flag.test.ts). The copy changes only the draft: it is kept when
// the member saves the plan, the way every other edit is.
import { ageOn } from "@4core/core/game-replay";
import { engineSetsBand } from "@4core/core/onboarding-flow";
import { copyBlock, copyDay, copyTargets, sessionName, setsAWeek, type CopyResult, type CopyTarget } from "@4core/core/plan-editor-extras";
import type { Programme, ProgrammeDay } from "@4core/core/programmes";
import type { PlanDetails } from "@4core/core/train";
import { weekdaysInOrder } from "@4core/core/week-start";
import { createRef, useEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from "react";
import { useWindowDimensions, View } from "react-native";
import { useActivePlan, useProfile } from "@/data/queries";
import { FEATURES } from "@/lib/features";
import { haptic } from "@/lib/haptics";
import { useReduceMotion } from "@/lib/motion";
import { getDraft, updateDraft } from "@/lib/plan-draft";
import { dismissPlanExtrasHint, usePlanExtrasHint } from "@/lib/plan-extras-hint";
import { useWeekSetting } from "@/lib/prefs";
import { useToast, type KeyboardScrollRef } from "@/ui";
import { CopyDayButtonView, CopyDaySheetView, ExtrasHintView, SetsAWeekView } from "./PlanEditorExtrasViews";

/** The member's age once the profile has loaded, else null. An unknown birthday is 0 (the rules then treat them as under 18). */
function useAge(): number | null {
  const profile = useProfile();
  return profile.data === undefined ? null : ageOn(profile.data?.date_of_birth, Date.now());
}

const editorScroll = createRef<KeyboardScrollRef>();
/** The editor's scroll view, so a copy can be scrolled into view. Undefined with the flag off: no ref, as on main. */
export function planExtrasScrollRef(): RefObject<KeyboardScrollRef | null> | undefined {
  return FEATURES.planEditorExtras ? editorScroll : undefined;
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
  // The guide as "Why this plan" reads it (why-plan.tsx): the setup answers' band, then the band saved with the plan.
  const band = age === null ? null : engineSetsBand(active.data?.plan.preferences ?? null, age);
  const details = (active.data?.plan.details ?? null) as PlanDetails | null;
  const data = useMemo(() => (age === null ? null : setsAWeek(programme, age, { band, details })), [programme, age, band?.[0], band?.[1], details]);
  // Nothing until the age is known, so an adult never sees the counts-only card turn into the guide.
  return data ? <SetsAWeekView data={data} /> : null;
}

export function CopyDay({ programme, day }: { programme: Programme; day: ProgrammeDay }) {
  if (!FEATURES.planEditorExtras) return null;
  return <Copy programme={programme} day={day} />;
}

/**
 * Copies a session on the draft as it is now, so nothing changed since the sheet opened is lost. A copy that is
 * refused leaves the draft alone, not even marked as changed.
 */
export function placeCopy(dayId: string, weekday: number, age: number): CopyResult | null {
  const draft = getDraft();
  if (!draft) return null;
  const r = copyDay(draft.programme, dayId, weekday, age);
  if (r.ok) updateDraft(() => r.programme);
  return r;
}

// The session a copy just made: its card scrolls into view when it first draws.
let justCopied: string | null = null;

function Copy({ programme, day }: { programme: Programme; day: ProgrammeDay }) {
  const age = useAge();
  const toast = useToast();
  const still = useReduceMotion();
  const { height } = useWindowDimensions();
  const { weekStart } = useWeekSetting();
  const anchor = useRef<ComponentRef<typeof View>>(null);
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState<CopyTarget | null>(null);
  // Until the age is known the copy waits, with no reason shown: an adult never sees the under-18 line.
  const blocked = age === null ? null : copyBlock(programme, day.id, age);
  const session = sessionName(programme, day.id);
  const targets = useMemo(() => copyTargets(programme, day.id, weekdaysInOrder(weekStart)), [programme, day.id, weekStart]);

  useEffect(() => {
    if (justCopied !== day.id) return;
    justCopied = null;
    const scroll = editorScroll.current;
    const content = scroll?.getInnerViewRef?.();
    if (!scroll || !content) return;
    // The new card's last row (this button) comes up to two thirds of the screen, with the session above it.
    requestAnimationFrame(() => anchor.current?.measureLayout(content, (_x, y, _w, h) => scroll.scrollTo({ y: Math.max(0, y + h - height * 0.66), animated: !still })));
  }, [day.id]);

  const place = (target: CopyTarget) => {
    if (age === null) return;
    const r = placeCopy(day.id, target.weekday, age);
    if (!r) return;
    if (!r.ok) {
      haptic.warning();
      toast(r.reason, "error");
      return;
    }
    justCopied = r.copyId;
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
    <View ref={anchor} collapsable={false}>
      <CopyDayButtonView session={session} blocked={blocked} waiting={age === null} onPress={() => setOpen(true)} />
      <CopyDaySheetView visible={open} session={session} targets={targets} confirming={confirming} onPick={pick} onConfirm={confirm} onBack={() => setConfirming(null)} onClose={close} />
    </View>
  );
}
