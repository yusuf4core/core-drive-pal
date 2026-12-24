import { t as tx } from "@/lib/i18n";
import { movePlanExercise, removePlanExercise, updatePlanExercise } from "@4core/core/plan-editor";
import type { Programme } from "@4core/core/programmes";
import { TEMPLATE_PROGRAMME, templateDay, templateNameError, templateSummary } from "@4core/core/workout-templates";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Play, Plus } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { ExerciseList } from "@/components/train/PlanEditing";
import { useBeginWorkout } from "@/components/train/useBeginWorkout";
import { useDeleteTemplate, useSaveTemplate, useTemplates } from "@/data/library";
import { haptic } from "@/lib/haptics";
import { beginDraft, endDraft, updateDraft, useDraft } from "@/lib/plan-draft";
import { Button, EmptyState, space, Text, TextField, useColours, useToast, KeyboardScroll } from "@/ui";

const DAY_ID = "template-day";
const asProgramme = (exercises: Programme["days"][number]["exercises"]): Programme => ({
  id: TEMPLATE_PROGRAMME, goal: "build", name: "", daysPerWeek: 1, deloadEvery: 6, summary: "",
  days: [{ id: DAY_ID, dayLabel: "Mon", title: "", estMinutes: 0, load: "moderate", exercises }],
});

/** A template: its exercises with sets, reps, rest and RIR. Start a workout from it, edit or delete it. */
export default function TemplateScreen() {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === "new";
  const templates = useTemplates();
  const saved = isNew ? null : (templates.data ?? []).find((t) => t.id === id) ?? null;
  const save = useSaveTemplate();
  const remove = useDeleteTemplate();
  const begin = useBeginWorkout();
  const draft = useDraft();
  const [name, setName] = useState(saved?.name ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [scroll, setScroll] = useState(true);

  useEffect(() => {
    let own: number | undefined;
    if (isNew) own = beginDraft({ kind: "template", templateId: null, programme: asProgramme([]) });
    else if (saved) {
      own = beginDraft({ kind: "template", templateId: saved.id, programme: asProgramme(saved.exercises) });
      setName(saved.name);
    }
    return () => endDraft(own);
    // Only when the template itself first loads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNew, saved?.id]);

  if (!isNew && !saved) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: "center" }}>
        <Stack.Screen options={{ title: tx("screens:templates.id.template") }} />
        {templates.isPending ? null : <EmptyState title={tx("screens:templates.id.templateNotFound")} body={tx("screens:templates.id.itMayHaveBeenDeleted")} action={{ label: tx("screens:templates.id.back"), onPress: () => router.back() }} />}
      </View>
    );
  }

  const exercises = draft?.kind === "template" ? (draft.programme.days[0]?.exercises ?? []) : [];
  const persist = (then?: (t: { id: string; name: string; exercises: typeof exercises }) => void) => {
    const err = templateNameError(name, templates.data ?? [], saved?.id);
    setNameError(err);
    if (err) return haptic.warning();
    if (!exercises.length) return toast(tx("errors:templates.id.addAnExerciseFirst"), "error");
    save.mutate(
      { ...(saved ? { id: saved.id } : {}), name, exercises },
      {
        onSuccess: (t) => {
          haptic.success();
          if (then) then(t);
          else {
            toast(tx("screens:templates.id.templateSaved"));
            router.back();
          }
        },
        onError: () => toast(tx("errors:templates.id.couldNotSaveCheckYour"), "error"),
      },
    );
  };

  const startNow = () => {
    if (!exercises.length) return toast(tx("errors:templates.id.addAnExerciseFirst"), "error");
    if (saved && !draft?.dirty && name.trim() === saved.name) return begin(templateDay(saved), TEMPLATE_PROGRAMME);
    persist((t) => begin(templateDay(t), TEMPLATE_PROGRAMME));
  };

  const confirmDelete = () =>
    saved &&
    Alert.alert(tx("screens:templates.id.delete", { name: saved.name }), tx("screens:templates.id.workoutsYouDidFromIt"), [
      { text: tx("screens:templates.id.cancel"), style: "cancel" },
      { text: tx("screens:templates.id.delete2"), style: "destructive", onPress: () => remove.mutate(saved.id, { onSuccess: () => { toast(tx("screens:templates.id.templateDeleted")); router.back(); }, onError: () => toast(tx("errors:templates.id.couldNotDeleteCheckYour"), "error") }) },
    ], { cancelable: true });

  return (
    <KeyboardScroll scrollEnabled={scroll} style={{ backgroundColor: c.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl + insets.bottom }}>
      <Stack.Screen options={{ title: isNew ? tx("screens:templates.id.newTemplate") : saved?.name ?? tx("screens:templates.id.template") }} />
      <TextField label={tx("screens:templates.id.name")} value={name} onChangeText={setName} placeholder={tx("screens:templates.id.forExamplePushDay")} maxLength={60} error={nameError} />
      <SectionLabel right={<Text variant="caption" tone="muted">{exercises.length ? templateSummary({ exercises }) : ""}</Text>}>{tx("screens:templates.id.exercises")}</SectionLabel>
      {exercises.length === 0 ? <Text tone="muted">{tx("screens:templates.id.noExercisesYetAddThe")}</Text> : null}
      <ExerciseList
        exercises={exercises}
        onDragging={(d) => setScroll(!d)}
        onMove={(from, to) => updateDraft((p) => movePlanExercise(p, DAY_ID, from, to))}
        onPatch={(i, patch) => updateDraft((p) => updatePlanExercise(p, DAY_ID, i, patch))}
        onRemove={(i) => updateDraft((p) => removePlanExercise(p, DAY_ID, i))}
      />
      <Button label={tx("screens:templates.id.addExercise")} variant="secondary" icon={<Plus size={18} color={c.text} />} onPress={() => router.push({ pathname: "/library/pick", params: { dayId: DAY_ID } })} />
      <View style={{ gap: space.sm, marginTop: space.md }}>
        <Button label={tx("screens:templates.id.startWorkout")} icon={<Play size={18} color={c.onAccent} />} loading={save.isPending} onPress={startNow} />
        <Button label={tx("screens:templates.id.saveTemplate")} variant="secondary" disabled={save.isPending} onPress={() => persist()} />
        {saved ? <Button label={tx("screens:templates.id.deleteTemplate")} variant="ghost" loading={remove.isPending} onPress={confirmDelete} /> : null}
      </View>
    </KeyboardScroll>
  );
}
