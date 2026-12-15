import { addDay, movePlanExercise, planErrors, planWarnings, removeDay, removePlanExercise, renameDay, setDayWeekday, updatePlanExercise, WEEKDAY_SHORT } from "@4core/core/plan-editor";
import type { ProgrammeDay } from "@4core/core/programmes";
import { weekdaysInOrder } from "@4core/core/week-start";
import { estimateSessionMinutes } from "@4core/core/training-plan";
import { router, Stack } from "expo-router";
import { AlertTriangle, Plus, Trash2 } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { ExerciseList } from "@/components/train/PlanEditing";
import { useSaveCustomPlan } from "@/data/library";
import { useActivePlan } from "@/data/queries";
import { useWeekSetting } from "@/lib/prefs";
import { haptic } from "@/lib/haptics";
import { draftToken, endDraft, updateDraft, useDraft } from "@/lib/plan-draft";
import { Button, Card, Chip, EmptyState, space, Text, TextField, useColours, useToast } from "@/ui";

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
  const warnings = useMemo(() => (prog ? planWarnings(prog) : []), [prog]);
  const errors = useMemo(() => (prog ? planErrors(prog) : []), [prog]);

  if (!prog) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: "center" }}>
        <Stack.Screen options={{ title: "Plan" }} />
        <EmptyState title="Nothing to edit" body="Open a plan from Your plans." action={{ label: "Back", onPress: () => router.back() }} />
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
          toast(`${prog.name.trim() || "Your plan"} is now your active plan.`);
          endDraft();
          router.back();
        },
        onError: () => toast("Could not save. Check your connection.", "error"),
      },
    );
  };

  const cancel = () => {
    if (!draft?.dirty) return router.back();
    Alert.alert("Discard changes?", "Your plan stays as it was.", [
      { text: "Keep editing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: () => router.back() },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen
        options={{
          title: "Edit plan",
          headerBackVisible: false,
          gestureEnabled: !draft?.dirty,
          headerLeft: () => <HeaderButton label="Cancel" onPress={cancel} />,
          headerRight: () => <HeaderButton label="Save" primary busy={save.isPending} onPress={submit} />,
          // iOS: native bar items. Save is the prominent (filled accent) one, Cancel stays plain.
          unstable_headerLeftItems: () => [{ type: "button", label: "Cancel", variant: "plain", onPress: cancel }],
          unstable_headerRightItems: () => [{ type: "button", label: "Save", variant: "prominent", tintColor: c.accent, disabled: save.isPending, onPress: submit }],
        }}
      />
      <ScrollView scrollEnabled={scroll} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.huge + insets.bottom }}>
        <TextField label="Plan name" value={prog.name} onChangeText={(name) => updateDraft((p) => ({ ...p, name: name.slice(0, 60) }))} maxLength={60} />

        {tried && errors.length ? (
          <Card style={{ gap: space.xs, backgroundColor: c.dangerBg }}>
            <Text variant="bodyStrong" tone="danger">Before you save</Text>
            {errors.map((e) => <Text key={e} tone="danger">{e}</Text>)}
          </Card>
        ) : null}

        {prog.days.map((day) => (
          <DayCard key={day.id} day={day} onDragging={(d) => setScroll(!d)} canRemove={prog.days.length > 1} />
        ))}

        {prog.days.length < 7 ? <Button label="Add a session" variant="secondary" icon={<Plus size={18} color={c.text} />} onPress={() => updateDraft((p) => addDay(p, 1))} /> : null}

        {warnings.length ? (
          <Card style={{ gap: space.sm }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <AlertTriangle size={18} color={c.accentText} />
              <Text variant="heading">Worth a look</Text>
            </View>
            {warnings.map((w) => <Text key={w}>{w}</Text>)}
            <Text variant="caption" tone="muted">Advice only. You can save the plan as it is.</Text>
          </Card>
        ) : null}

        <Button label="Save plan" loading={save.isPending} onPress={submit} />
        <Text variant="caption" tone="muted" align="center">Saving makes it your active plan. Suggested weights and progression still come from your history.</Text>
      </ScrollView>
    </View>
  );
}

function DayCard({ day, onDragging, canRemove }: { day: ProgrammeDay; onDragging: (d: boolean) => void; canRemove: boolean }) {
  const c = useColours();
  const { weekStart } = useWeekSetting();
  const sets = day.exercises.reduce((n, e) => n + e.sets, 0);
  const remove = () =>
    Alert.alert(`Remove ${day.title || "this session"}?`, "Its exercises go with it.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => updateDraft((p) => removeDay(p, day.id)) },
    ]);
  return (
    <Card style={{ gap: space.md, padding: space.lg }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <TextField label="Session" value={day.title} onChangeText={(t) => updateDraft((p) => renameDay(p, day.id, t))} maxLength={40} />
        </View>
        {canRemove ? (
          <Pressable onPress={remove} accessibilityRole="button" accessibilityLabel={`Remove ${day.title || "session"}`} hitSlop={6} style={({ pressed }) => ({ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
            <Trash2 size={20} color={c.danger} />
          </Pressable>
        ) : null}
      </View>
      <View style={{ gap: space.xs }} accessibilityRole="radiogroup" accessibilityLabel={`Day for ${day.title}`}>
        <Text variant="label" tone="muted">Day</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xs }}>
          {weekdaysInOrder(weekStart).map((n) => {
            const d = WEEKDAY_SHORT[n - 1]!;
            return <Chip key={d} label={d} selected={day.dayLabel === d} onPress={() => updateDraft((p) => setDayWeekday(p, day.id, n))} />;
          })}
        </View>
      </View>
      <SectionLabel right={<Text variant="caption" tone="muted">{day.exercises.length ? `${sets} ${sets === 1 ? "set" : "sets"} · about ${estimateSessionMinutes(day.exercises)} min` : ""}</Text>}>Exercises</SectionLabel>
      <ExerciseList
        exercises={day.exercises}
        onDragging={onDragging}
        onMove={(from, to) => updateDraft((p) => movePlanExercise(p, day.id, from, to))}
        onPatch={(i, patch) => updateDraft((p) => updatePlanExercise(p, day.id, i, patch))}
        onRemove={(i) => updateDraft((p) => removePlanExercise(p, day.id, i))}
      />
      <Button label="Add exercise" variant="secondary" icon={<Plus size={18} color={c.text} />} onPress={() => router.push({ pathname: "/library/pick", params: { dayId: day.id } })} />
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
