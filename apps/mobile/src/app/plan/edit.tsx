import { t as tx } from "@/lib/i18n";
import { addDay, editorChecks, fitsNow, movePlanExercise, readyToSave, removeDay, removePlanExercise, renameDay, saveCheck, setDayWeekday, stillTried, topCard, updatePlanExercise, WEEKDAY_SHORT, youthLimitLine, type EditorChecks } from "@4core/core/plan-editor";
import { ageOn } from "@4core/core/game-replay";
import type { ProgrammeDay } from "@4core/core/programmes";
import { weekdaysInOrder } from "@4core/core/week-start";
import { router, Stack } from "expo-router";
import { AlertTriangle, Check, Plus, Trash2 } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { Alert, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { ExerciseList } from "@/components/train/PlanEditing";
import { CopiedHere, CopyDay, PlanExtrasHint, PlanSetsBars, type PlanExtrasEditor } from "@/components/train/PlanEditorExtras";
import { useSaveCustomPlan } from "@/data/library";
import { useActivePlan, useProfile } from "@/data/queries";
import { useWeekSetting } from "@/lib/prefs";
import { useReduceMotion } from "@/lib/motion";
import { haptic } from "@/lib/haptics";
import { draftToken, endDraft, updateDraft, useDraft } from "@/lib/plan-draft";
import { FIRST_DAY_INDEX, fitted, nextSlotMin, settlesNow, slotMinHeight } from "@/lib/ready-slot";
import { Button, Card, Chip, EmptyState, space, Text, TextField, useColours, useToast, KeyboardScroll, type KeyboardScrollRef } from "@/ui";
import { useAnnounce } from "@/ui/announce";
import { SpokenCue, type Cue } from "@/ui/spoken-cue";
import { weekdayName } from "@4core/core/i18n";

/** Build or edit your own plan: sessions on weekdays, exercises with sets, rep range, rest and RIR. */
export default function PlanEditorScreen() {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const draft = useDraft();
  const active = useActivePlan();
  const profile = useProfile();
  const save = useSaveCustomPlan();
  const [scroll, setScroll] = useState(true);
  const [tried, setTried] = useState(false);
  // Once Before you save has shown, its place at the top is kept until the next Save (topCard): Before you save while
  // anything stops Save, “Ready to save” when nothing does, and Before you save again if a problem comes back. `held` is
  // what it last listed (for the Ready line’s words); `slotMin` the tallest it has been, so it keeps its height too and
  // nothing under the member’s finger moves when it changes.
  const [held, setHeld] = useState<Pick<EditorChecks, "errors" | "youthTimeErrors"> | null>(null);
  const [slotMin, setSlotMin] = useState(0);
  // Ready to save is said once each time the card turns to it, through SpokenCue: told to VoiceOver on iOS, its live
  // region on Android. Never both, and not again on every edit while it stays.
  const [readyCue, setReadyCue] = useState<Cue | null>(null);
  // Each stopped Save: the reasons come into view and a screen reader is taken to them (said once per Save, not on
  // every edit after it).
  const [stopped, setStopped] = useState<{ words: string; n: number } | null>(null);
  const scrollRef = useRef<KeyboardScrollRef>(null);
  const reasonsRef = useRef<ComponentRef<typeof View> | null>(null);
  // Set by a stopped Save while Before you save is not yet on screen: the scroll to it waits until it is laid out, so
  // keeping the rows in view steady (maintainVisibleContentPosition) cannot cut the scroll short as the card mounts.
  const scrollWhenShown = useRef(false);
  const toReasons = () => scrollRef.current?.scrollTo({ y: 0, animated: !reduceMotion });
  const reduceMotion = useReduceMotion();
  useEffect(() => {
    const own = draftToken();
    return () => endDraft(own);
  }, []);

  const prog = draft?.kind === "plan" ? draft.programme : null;
  // The under-18 limits (plan-editor.ts). Null until the profile is read: the editor shows what it did before, and
  // Save waits for the profile (saveCheck), so an under 18 never saves a plan the limits were not checked on.
  const age = profile.data ? ageOn(profile.data.date_of_birth, Date.now()) : null;
  // Worth a look shows only what the member’s own changes caused, compared with the plan as it opened.
  const opened = draft?.kind === "plan" ? draft.opened : null;
  const checks = useMemo(() => (prog ? editorChecks(prog, age, opened) : null), [prog, age, opened]);
  const youthLine = youthLimitLine(age);
  const errors = checks?.errors ?? [];
  const warnings = checks?.warnings ?? [];
  const card = checks ? topCard(checks, tried, held !== null) : null;
  const showReasons = card === "reasons";
  // Ready to save takes its own height, with no empty band under it (UX look, round 9). It closes to it only once the
  // place has been scrolled out of sight (`settled`). Whenever the place changes height, in view or not, the rows below
  // stay where they are on screen (lib/ready-slot.ts), so nothing moves under the member's finger and nothing animates.
  const [settled, setSettled] = useState(false);
  const slotBottom = useRef(0);
  useEffect(() => {
    if (card !== "ready") setSettled(false);
  }, [card]);
  const fitCard = fitted(card, settled);
  const onScroll = (y: number) => {
    if (settlesNow(card, settled, y, slotBottom.current)) setSettled(true);
  };
  const ready = card === "ready" && held && checks ? readyToSave(held, checks) : null;
  // What Before you save lists is kept while it shows, so Ready to save knows what was fixed.
  const listed = checks ? `${checks.errors.join("\n")}|${checks.youthTimeErrors.join("\n")}` : "";
  useEffect(() => {
    if (card === "reasons" && checks) setHeld({ errors: checks.errors, youthTimeErrors: checks.youthTimeErrors });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card, listed]);
  // Said as “That fits now. Every session is within 60 min. Ready to save.”: what changed first, then the state.
  const readyWords = ready ? `${ready.body} ${ready.title}.` : null;
  useEffect(() => {
    if (readyWords) setReadyCue((last) => ({ text: readyWords, id: (last?.id ?? 0) + 1 }));
  }, [readyWords]);
  // “That fits now.” by a session is said once through SpokenCue (VoiceOver on iOS). Not when Ready to save is showing:
  // its own cue starts with the same words.
  const [fitCue, setFitCue] = useState<Cue | null>(null);
  const sayFits = () => {
    if (card !== "ready") setFitCue((last) => ({ text: tx("plan:planEditor.fitsNow"), id: (last?.id ?? 0) + 1 }));
  };
  // Before you save stays from the first stopped Save until nothing stops Save, then waits for the next Save: a time
  // line made later while editing shows by its session, never by bringing the card back at the top (stillTried).
  useEffect(() => {
    if (tried && checks && !stillTried(tried, checks)) setTried(false);
  }, [tried, checks]);
  const { region: spoken } = useAnnounce(stopped?.words, { attempt: stopped?.n, field: reasonsRef });

  if (!prog || !checks) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: "center" }}>
        <Stack.Screen options={{ title: tx("screens:plan.edit.plan") }} />
        <EmptyState title={tx("screens:plan.edit.nothingToEdit")} body={tx("screens:plan.edit.openAPlanFromYour")} action={{ label: tx("screens:plan.edit.back"), onPress: () => router.back() }} />
      </View>
    );
  }

  const submit = () => {
    setTried(true);
    const next = saveCheck(checks);
    if (next === "fix") {
      setStopped((last) => ({ words: [tx("screens:plan.edit.beforeYouSave"), ...checks.errors].join(" "), n: (last?.n ?? 0) + 1 }));
      if (showReasons) toReasons();
      else scrollWhenShown.current = true;
      return haptic.warning();
    }
    if (next === "wait") {
      void profile.refetch();
      return toast(tx("plan:planEditor.oneMomentTryAgain"));
    }
    // The place at the top is let go with this Save.
    setHeld(null);
    setSlotMin(0);
    save.mutate(
      { programme: prog, opened, preferences: active.data?.plan.preferences ?? null },
      {
        onSuccess: () => {
          haptic.success();
          toast(tx("screens:plan.edit.isNowYourActivePlan", { value: prog.name.trim() || tx("screens:plan.edit.yourPlan") }));
          endDraft();
          router.back();
        },
        onError: () => toast(tx("errors:plan.edit.couldNotSaveCheckYour"), "error"),
      },
    );
  };

  const cancel = () => {
    if (!draft?.dirty) return router.back();
    Alert.alert(tx("screens:plan.edit.discardChanges"), tx("screens:plan.edit.yourPlanStaysAsIt"), [
      { text: tx("screens:plan.edit.keepEditing"), style: "cancel" },
      { text: tx("screens:plan.edit.discard"), style: "destructive", onPress: () => router.back() },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen
        options={{
          title: tx("screens:plan.edit.editPlan"),
          headerBackVisible: false,
          gestureEnabled: !draft?.dirty,
          headerLeft: () => <HeaderButton label={tx("screens:plan.edit.cancel")} onPress={cancel} />,
          headerRight: () => <HeaderButton label={tx("screens:plan.edit.save")} primary busy={save.isPending} onPress={submit} />,
          // iOS: native bar items. Save is the prominent (filled accent) one, Cancel stays plain.
          unstable_headerLeftItems: () => [{ type: "button", label: tx("screens:plan.edit.cancel"), variant: "plain", onPress: cancel }],
          unstable_headerRightItems: () => [{ type: "button", label: tx("screens:plan.edit.save"), variant: "prominent", tintColor: c.accent, disabled: save.isPending, onPress: submit }],
        }}
      />
      {/* The rows the member can see stay where they are when something above them comes, goes or changes height
          (Before you save or Ready to save), instead of moving under their finger: the scroll view holds the first day
          in view from FIRST_DAY_INDEX, so the offset takes up the change in the same frame. The keyboard scroll view
          sets its own scroll event rate. */}
      <KeyboardScroll ref={scrollRef} scrollEnabled={scroll} maintainVisibleContentPosition={{ minIndexForVisible: FIRST_DAY_INDEX }} onScroll={(e) => onScroll(e.nativeEvent.contentOffset.y)} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.huge + insets.bottom }}>
        {/* Everything above the days is one view (never flattened), so the days start at FIRST_DAY_INDEX. */}
        <View collapsable={false} style={{ gap: space.lg }} onLayout={(e) => { slotBottom.current = e.nativeEvent.layout.y + e.nativeEvent.layout.height; }}>
        <PlanExtrasHint />
        <TextField label={tx("screens:plan.edit.planName")} value={prog.name} onChangeText={(name) => updateDraft((p) => ({ ...p, name: name.slice(0, 60) }))} maxLength={60} />
        {/* Under 18: one quiet line, so a session’s minutes against 60 are no surprise. Never from 18. */}
        {youthLine ? <Text variant="caption" tone="muted">{youthLine}</Text> : null}

        {card ? (
          // One place for both lines, at least as tall as it has been since it first showed (topCard). It is last in
          // the view above the days, so that view's bottom is its bottom (`slotBottom`).
          <View ref={reasonsRef} accessible style={{ minHeight: slotMinHeight(card, settled, slotMin) }} onLayout={(e) => { const h = e.nativeEvent.layout.height; setSlotMin((m) => nextSlotMin(m, h, fitCard)); if (!scrollWhenShown.current || !showReasons) return; scrollWhenShown.current = false; toReasons(); }}>
            {showReasons ? (
              <Card style={{ gap: space.xs, backgroundColor: c.dangerBg, minHeight: slotMin }}>
                <Text variant="bodyStrong" tone="danger">{tx("screens:plan.edit.beforeYouSave")}</Text>
                {errors.map((e) => <Text key={e} tone="danger">{e}</Text>)}
              </Card>
            ) : ready ? (
              // As tall as its words, with no empty box under them (first-time member run, round 9), and the place
              // around it too (fitCard).
              <Card style={{ gap: space.xs }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                  <Check size={18} color={c.accentText} />
                  <Text variant="bodyStrong">{ready.title}</Text>
                </View>
                <Text tone="muted">{ready.body}</Text>
              </Card>
            ) : null}
          </View>
        ) : null}
        </View>

        {prog.days.map((day) => (
          <DayCard key={day.id} day={day} checks={checks} extras={{ programme: prog, opened, age, scroll: scrollRef }} onFits={sayFits} onDragging={(d) => setScroll(!d)} canRemove={prog.days.length > 1} />
        ))}

        {prog.days.length < 7 ? <Button label={tx("screens:plan.edit.addASession")} variant="secondary" icon={<Plus size={18} color={c.text} />} onPress={() => updateDraft((p) => addDay(p, 1, opened))} /> : null}

        {warnings.length ? (
          <Card style={{ gap: space.sm }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <AlertTriangle size={18} color={c.accentText} />
              <Text variant="heading">{tx("screens:plan.edit.worthALook")}</Text>
            </View>
            {warnings.map((w) => <Text key={w}>{w}</Text>)}
            <Text variant="caption" tone="muted">{tx("screens:plan.edit.adviceOnlyYouCanSave")}</Text>
          </Card>
        ) : null}

        <PlanSetsBars programme={prog} age={age} />

        <Button label={tx("screens:plan.edit.savePlan")} loading={save.isPending} onPress={submit} />
        <Text variant="caption" tone="muted" align="center">{tx("screens:plan.edit.savingMakesItYourActive")}</Text>
      </KeyboardScroll>
      {spoken}
      <SpokenCue cue={readyCue} />
      <SpokenCue cue={fitCue} />
    </View>
  );
}

function DayCard({ day, checks, extras, onFits, onDragging, canRemove }: { day: ProgrammeDay; checks: EditorChecks; extras: PlanExtrasEditor; onFits: () => void; onDragging: (d: boolean) => void; canRemove: boolean }) {
  const c = useColours();
  const { weekStart } = useWeekSetting();
  const time = checks.session(day);
  // When a change that made this session too long is undone or cut back, “That fits now.” shows once where the red
  // reason was, quietly, until the session changes again (fitsNow in core).
  const items = JSON.stringify(day.exercises.map((e) => [e.id, e.sets, e.reps, e.restSec]));
  const last = useRef<{ tooLong: boolean; items: string } | null>(null);
  const [fitAt, setFitAt] = useState<string | null>(null);
  useEffect(() => {
    const was = last.current;
    if (was && was.items !== items) {
      const fits = fitsNow(was, time);
      setFitAt(fits ? items : null);
      if (fits) onFits();
    }
    last.current = { tooLong: time.tooLong, items };
  }, [items, time.tooLong]);
  const note = time.note ?? (fitAt === items ? tx("plan:planEditor.fitsNow") : null);
  const noteTone = time.note ? time.noteTone : "muted";
  const remove = () =>
    Alert.alert(tx("screens:plan.edit.remove", { value: day.title || tx("screens:plan.edit.removeFallback") }), tx("screens:plan.edit.itsExercisesGoWithIt"), [
      { text: tx("screens:plan.edit.cancel"), style: "cancel" },
      { text: tx("screens:plan.edit.remove2"), style: "destructive", onPress: () => updateDraft((p) => removeDay(p, day.id)) },
    ]);
  return (
    <Card style={{ gap: space.md, padding: space.lg }}>
      <CopiedHere editor={extras} day={day} />
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <TextField label={tx("screens:plan.edit.session")} value={day.title} onChangeText={(t) => updateDraft((p) => renameDay(p, day.id, t))} maxLength={40} />
        </View>
        {canRemove ? (
          <Pressable onPress={remove} accessibilityRole="button" accessibilityLabel={tx("screens:plan.edit.remove3", { value: day.title || tx("screens:plan.edit.remove3Fallback") })} hitSlop={6} style={({ pressed }) => ({ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
            <Trash2 size={20} color={c.danger} />
          </Pressable>
        ) : null}
      </View>
      <View style={{ gap: space.xs }} accessibilityRole="radiogroup" accessibilityLabel={tx("screens:plan.edit.dayFor", { title: day.title })}>
        <Text variant="label" tone="muted">{tx("screens:plan.edit.day")}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xs }}>
          {weekdaysInOrder(weekStart).map((n) => {
            const d = WEEKDAY_SHORT[n - 1]!;
            return <Chip key={d} label={weekdayName(n, "short")} selected={day.dayLabel === d} onPress={() => updateDraft((p) => setDayWeekday(p, day.id, n))} />;
          })}
        </View>
      </View>
      {/* Under 18, the time turns red while a change makes the session too long; the reason shows at the end of the card. */}
      <SectionLabel right={<Text variant="caption" tone={time.tooLong ? "danger" : "muted"}>{day.exercises.length ? time.caption : ""}</Text>}>{tx("screens:plan.edit.exercises")}</SectionLabel>
      <ExerciseList
        exercises={day.exercises}
        onDragging={onDragging}
        limitsFor={checks.limits}
        onMove={(from, to) => updateDraft((p) => movePlanExercise(p, day.id, from, to))}
        onPatch={(i, patch) => updateDraft((p) => updatePlanExercise(p, day.id, i, patch))}
        onRemove={(i) => updateDraft((p) => removePlanExercise(p, day.id, i))}
      />
      <Button label={tx("screens:plan.edit.addExercise")} variant="secondary" icon={<Plus size={18} color={c.text} />} onPress={() => router.push({ pathname: "/library/pick", params: { dayId: day.id } })} />
      <CopyDay editor={extras} day={day} />
      {/* Under 18: why this change stops Save (red), or that a session saved over 60 cannot get longer (muted). Last in
          the card, so nothing the member is tapping moves when it appears. */}
      {/* A reason is a live region; “That fits now.” is said through SpokenCue instead, so it is never said twice. */}
      {note ? <Text variant="caption" tone={noteTone === "danger" ? "danger" : "muted"} accessibilityLiveRegion={time.note ? "polite" : "none"}>{note}</Text> : null}
    </Card>
  );
}

/** A text button for the native header. The bar keeps its height, so the label grows only a little with text size. */
// Android and web. iOS uses native bar items (unstable_headerRightItems).
function HeaderButton({ label, onPress, busy = false, primary = false }: { label: string; onPress: () => void; busy?: boolean; primary?: boolean }) {
  const c = useColours();
  return (
    <Pressable onPress={onPress} disabled={busy} hitSlop={8} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ busy }} style={({ pressed }) => ({ paddingHorizontal: space.md, minHeight: 36, borderRadius: 999, justifyContent: "center", backgroundColor: primary ? c.accent : "transparent", opacity: pressed || busy ? 0.6 : 1 })}>
      <Text variant="bodyStrong" numberOfLines={1} maxFontSizeMultiplier={1.3} style={primary ? { color: c.onAccent } : undefined}>{label}</Text>
    </Pressable>
  );
}
