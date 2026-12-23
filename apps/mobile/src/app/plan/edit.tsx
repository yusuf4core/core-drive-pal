import { t as tx } from "@/lib/i18n";
import { addDay, movePlanExercise, planErrors, planWarnings, removeDay, removePlanExercise, renameDay, setDayWeekday, updatePlanExercise, WEEKDAY_SHORT } from "@4core/core/plan-editor";
import type { Programme, ProgrammeDay } from "@4core/core/programmes";
import { weekdaysInOrder } from "@4core/core/week-start";
import { estimateSessionMinutes } from "@4core/core/training-plan";
import { router, Stack } from "expo-router";
import { AlertTriangle, Plus, Trash2 } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { ExerciseList } from "@/components/train/PlanEditing";
import { CopyDay, PlanExtrasHint, PlanSetsBars, planExtrasScrollRef } from "@/components/train/PlanEditorExtras";
import { useSaveCustomPlan } from "@/data/library";
import { useActivePlan } from "@/data/queries";
import { useWeekSetting } from "@/lib/prefs";
import { haptic } from "@/lib/haptics";
import { draftToken, endDraft, updateDraft, useDraft } from "@/lib/plan-draft";
import { Button, Card, Chip, EmptyState, space, Text, TextField, useColours, useToast, KeyboardScroll } from "@/ui";
import { weekdayName } from "@4core/core/i18n";

/** Build or edit your own plan: sessions on weekdays, exercises with sets, rep range, rest and RIR. */
export default function PlanEditorScreen() {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const draft = useDraft();
  const active = useActivePlan();
  const save = useSaveCustomPlan();
  const [scroll, setScroll] = useState(true);
  const [tried, setTried] = useState(false);
  useEffect(() => {
    const own = draftToken();
    return () => endDraft(own);
  }, []);

  const prog = draft?.kind === "plan" ? draft.programme : null;
  const warnings = useMemo(() => (prog ? [...new Set(planWarnings(prog))] : []), [prog]);
  const errors = useMemo(() => (prog ? planErrors(prog) : []), [prog]);

  if (!prog) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: "center" }}>
        <Stack.Screen options={{ title: tx("screens:plan.edit.plan") }} />
        <EmptyState title={tx("screens:plan.edit.nothingToEdit")} body={tx("screens:plan.edit.openAPlanFromYour")} action={{ label: tx("screens:plan.edit.back"), onPress: () => router.back() }} />
      </View>
    );
  }

  const submit = () => {
    setTried(true);
    if (errors.length) return haptic.warning();
    save.mutate(
      { programme: prog, preferences: active.data?.plan.preferences ?? null },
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
      <KeyboardScroll ref={planExtrasScrollRef()} scrollEnabled={scroll} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.huge + insets.bottom }}>
        <PlanExtrasHint />
        <TextField label={tx("screens:plan.edit.planName")} value={prog.name} onChangeText={(name) => updateDraft((p) => ({ ...p, name: name.slice(0, 60) }))} maxLength={60} />

        {tried && errors.length ? (
          <Card style={{ gap: space.xs, backgroundColor: c.dangerBg }}>
            <Text variant="bodyStrong" tone="danger">{tx("screens:plan.edit.beforeYouSave")}</Text>
            {errors.map((e) => <Text key={e} tone="danger">{e}</Text>)}
          </Card>
        ) : null}

        {prog.days.map((day) => (
          <DayCard key={day.id} day={day} programme={prog} onDragging={(d) => setScroll(!d)} canRemove={prog.days.length > 1} />
        ))}

        {prog.days.length < 7 ? <Button label={tx("screens:plan.edit.addASession")} variant="secondary" icon={<Plus size={18} color={c.text} />} onPress={() => updateDraft((p) => addDay(p, 1))} /> : null}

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

        <PlanSetsBars programme={prog} />

        <Button label={tx("screens:plan.edit.savePlan")} loading={save.isPending} onPress={submit} />
        <Text variant="caption" tone="muted" align="center">{tx("screens:plan.edit.savingMakesItYourActive")}</Text>
      </KeyboardScroll>
    </View>
  );
}

function DayCard({ day, programme, onDragging, canRemove }: { day: ProgrammeDay; programme: Programme; onDragging: (d: boolean) => void; canRemove: boolean }) {
  const c = useColours();
  const { weekStart } = useWeekSetting();
  const sets = day.exercises.reduce((n, e) => n + e.sets, 0);
  const remove = () =>
    Alert.alert(tx("screens:plan.edit.remove", { value: day.title || tx("screens:plan.edit.removeFallback") }), tx("screens:plan.edit.itsExercisesGoWithIt"), [
      { text: tx("screens:plan.edit.cancel"), style: "cancel" },
      { text: tx("screens:plan.edit.remove2"), style: "destructive", onPress: () => updateDraft((p) => removeDay(p, day.id)) },
    ]);
  return (
    <Card style={{ gap: space.md, padding: space.lg }}>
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
      <SectionLabel right={<Text variant="caption" tone="muted">{day.exercises.length ? tx("screens:plan.edit.setAboutMin", { count: sets, estimateSessionMinutes: estimateSessionMinutes(day.exercises) }) : ""}</Text>}>{tx("screens:plan.edit.exercises")}</SectionLabel>
      <ExerciseList
        exercises={day.exercises}
        onDragging={onDragging}
        onMove={(from, to) => updateDraft((p) => movePlanExercise(p, day.id, from, to))}
        onPatch={(i, patch) => updateDraft((p) => updatePlanExercise(p, day.id, i, patch))}
        onRemove={(i) => updateDraft((p) => removePlanExercise(p, day.id, i))}
      />
      <Button label={tx("screens:plan.edit.addExercise")} variant="secondary" icon={<Plus size={18} color={c.text} />} onPress={() => router.push({ pathname: "/library/pick", params: { dayId: day.id } })} />
      <CopyDay programme={programme} day={day} />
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
