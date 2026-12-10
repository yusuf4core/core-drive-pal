import { suggestTemplateName, templateFromLive, templateFromWorkout, templateNameError, templateSummary } from "@4core/core/workout-templates";
import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { useSaveTemplate, useTemplates } from "@/data/library";
import { useWorkoutHistory } from "@/data/train";
import { haptic } from "@/lib/haptics";
import { getFinished, getLive } from "@/lib/live-workout";
import { Button, Text, TextField, useToast } from "@/ui";

/** Saves a workout as a template: the one on screen, or a finished one by id. */
export default function SaveTemplateSheet() {
  const toast = useToast();
  const { workoutId } = useLocalSearchParams<{ workoutId?: string }>();
  const history = useWorkoutHistory();
  const templates = useTemplates();
  const save = useSaveTemplate();
  const source = useMemo(() => {
    if (workoutId) {
      // Straight after a finish, save the workout as planned, so one finished early still saves whole.
      const finished = getFinished();
      if (finished?.entry.id === workoutId && finished.template?.length) return { title: finished.entry.title, exercises: finished.template };
      const entry = history.data?.find((w) => w.id === workoutId) ?? (finished?.entry.id === workoutId ? finished.entry : null);
      return entry ? { title: entry.title, exercises: templateFromWorkout(entry) } : null;
    }
    const live = getLive();
    return live ? { title: live.title, exercises: templateFromLive(live) } : null;
  }, [workoutId, history.data]);
  const [name, setName] = useState(() => suggestTemplateName(source?.title ?? "", templates.data ?? []));
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!source?.exercises.length) return toast("Nothing to save yet.", "error");
    const err = templateNameError(name, templates.data ?? []);
    setError(err);
    if (err) return haptic.warning();
    save.mutate(
      { name, exercises: source.exercises },
      {
        onSuccess: () => {
          haptic.success();
          toast("Saved as a template.");
          router.back();
        },
        onError: () => toast("Could not save. Check your connection.", "error"),
      },
    );
  };

  return (
    <SheetScreen title="Save as template" footer={<Button label="Save template" loading={save.isPending} onPress={submit} />}>
      <TextField label="Name" value={name} onChangeText={setName} maxLength={60} error={error} autoFocus selectTextOnFocus returnKeyType="done" onSubmitEditing={submit} />
      <Text tone="muted">{source?.exercises.length ? templateSummary(source) : "Nothing to save yet."}</Text>
      <Text variant="caption" tone="muted">Start it any time from Templates.</Text>
    </SheetScreen>
  );
}
