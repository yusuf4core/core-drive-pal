import { t as tx } from "@/lib/i18n";
import { addDay, editorChecks, movePlanExercise, readyShown, readyToSave, reasonsShown, removeDay, removePlanExercise, renameDay, saveCheck, setDayWeekday, stillTried, updatePlanExercise, WEEKDAY_SHORT, type EditorChecks, type ReadyLine } from "@4core/core/plan-editor";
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
import { Button, Card, Chip, EmptyState, space, Text, TextField, useColours, useToast, KeyboardScroll, type KeyboardScrollRef } from "@/ui";
import { useAnnounce } from "@/ui/announce";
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
  // Once a stopped Save is fixed, Before you save turns into “Ready to save” in the same place until the next Save, so
  // the form below does not jump up under the member’s finger (readyToSave).
  const [ready, setReady] = useState<ReadyLine | null>(null);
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
  const errors = checks?.errors ?? [];
  const warnings = checks?.warnings ?? [];
  const showReasons = checks ? reasonsShown(checks, tried) : false;
  const showReady = checks ? readyShown(ready, checks, showReasons) : false;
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
      setReady(readyToSave(checks));
      setStopped((last) => ({ words: [tx("screens:plan.edit.beforeYouSave"), ...checks.errors].join(" "), n: (last?.n ?? 0) + 1 }));
      if (showReasons) toReasons();
      else scrollWhenShown.current = true;
      return haptic.warning();
    }
    setReady(null);
    if (next === "wait") {
      void profile.refetch();
      return toast(tx("plan:planEditor.oneMomentTryAgain"));
    }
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
      {/* The rows the member can see stay where they are when something above them comes or goes (Before you save
          closing once the day is fixed), instead of jumping up under their finger. */}
      <KeyboardScroll ref={scrollRef} scrollEnabled={scroll} maintainVisibleContentPosition={{ minIndexForVisible: 0 }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.huge + insets.bottom }}>
        <PlanExtrasHint />
        <TextField label={tx("screens:plan.edit.planName")} value={prog.name} onChangeText={(name) => updateDraft((p) => ({ ...p, name: name.slice(0, 60) }))} maxLength={60} />

        {showReasons ? (
          <View ref={reasonsRef} accessible onLayout={() => { if (!scrollWhenShown.current) return; scrollWhenShown.current = false; toReasons(); }}>
            <Card style={{ gap: space.xs, backgroundColor: c.dangerBg }}>
              <Text variant="bodyStrong" tone="danger">{tx("screens:plan.edit.beforeYouSave")}</Text>
              {errors.map((e) => <Text key={e} tone="danger">{e}</Text>)}
            </Card>
          </View>
        ) : showReady && ready ? (
          <View accessible accessibilityLiveRegion="polite">
            <Card style={{ gap: space.xs }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                <Check size={18} color={c.accentText} />
                <Text variant="bodyStrong">{ready.title}</Text>
              </View>
              <Text tone="muted">{ready.body}</Text>
            </Card>
          </View>
        ) : null}

        {prog.days.map((day) => (
          <DayCard key={day.id} day={day} checks={checks} extras={{ programme: prog, opened, age, scroll: scrollRef }} onDragging={(d) => setScroll(!d)} canRemove={prog.days.length > 1} />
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
    </View>
  );
}

function DayCard({ day, checks, extras, onDragging, canRemove }: { day: ProgrammeDay; checks: EditorChecks; extras: PlanExtrasEditor; onDragging: (d: boolean) => void; canRemove: boolean }) {
  const c = useColours();
  const { weekStart } = useWeekSetting();
  const time = checks.session(day);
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
      {time.note ? <Text variant="caption" tone={time.noteTone === "danger" ? "danger" : "muted"} accessibilityLiveRegion="polite">{time.note}</Text> : null}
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
