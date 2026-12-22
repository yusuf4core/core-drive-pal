import { t } from "@/lib/i18n";
import { suggestTemplateName, templateFromLive, templateFromWorkout, templateNameError, templateSummary } from "@4core/core/workout-templates";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { useSaveTemplate, useTemplates } from "@/data/library";
import { WorkoutLookup } from "@/components/train/WorkoutLookup";
import { useHistoryWorkout } from "@/data/train";
import { haptic } from "@/lib/haptics";
import { getFinished, getLive } from "@/lib/live-workout";
import { Button, Text, TextField, useToast } from "@/ui";

/** Saves a workout as a template: the one on screen, or a finished one by id. */
export default function SaveTemplateSheet() {
  const toast = useToast();
  const { workoutId } = useLocalSearchParams<{ workoutId?: string }>();
  const history = useHistoryWorkout(workoutId);
  const templates = useTemplates();
  const save = useSaveTemplate();
  const source = useMemo(() => {
    if (workoutId) {
      // Straight after a finish, save the workout as planned, so one finished early still saves whole.
      const finished = getFinished();
      if (finished?.entry.id === workoutId && finished.template?.length) return { title: finished.entry.title, exercises: finished.template };
      const entry = history.data?.workouts.find((w) => w.id === workoutId) ?? (finished?.entry.id === workoutId ? finished.entry : null);
      return entry ? { title: entry.title, exercises: templateFromWorkout(entry) } : null;
    }
    const live = getLive();
    return live ? { title: live.title, exercises: templateFromLive(live) } : null;
  }, [workoutId, history.data]);
  const [name, setName] = useState(() => (source ? suggestTemplateName(source.title, templates.data ?? []) : ""));
  const [error, setError] = useState<string | null>(null);
  // Opened before the workout arrived: its name goes in when it does, unless the member has typed one.
  const typed = useRef(false);
  const seeded = useRef(source !== null);
  useEffect(() => {
    if (!source || seeded.current) return;
    seeded.current = true;
    if (!typed.current) setName(suggestTemplateName(source.title, templates.data ?? []));
  }, [source, templates.data]);
  const waiting = Boolean(workoutId) && !source && history.state !== "not-found";

  const submit = () => {
    if (waiting) return;
    if (!source?.exercises.length) return toast(t("errors:templates.save.nothingToSaveYet"), "error");
    const err = templateNameError(name, templates.data ?? []);
    setError(err);
    if (err) return haptic.warning();
    save.mutate(
      { name, exercises: source.exercises },
      {
        onSuccess: () => {
          haptic.success();
          toast(t("screens:templates.save.savedAsATemplate"));
          router.back();
        },
        onError: () => toast(t("errors:templates.save.couldNotSaveCheckYour"), "error"),
      },
    );
  };

  return (
    <SheetScreen title={t("screens:templates.save.saveAsTemplate")} footer={<Button label={t("screens:templates.save.saveTemplate")} loading={save.isPending} onPress={submit} />}>
      <TextField label={t("screens:templates.save.name")} value={name} onChangeText={(v) => { typed.current = true; setName(v); }} maxLength={60} error={error} autoFocus selectTextOnFocus returnKeyType="done" onSubmitEditing={submit} />
      {waiting ? (
        <WorkoutLookup state={history.state === "error" ? "error" : "loading"} onRetry={history.retry} />
      ) : (
        <Text tone="muted">{source?.exercises.length ? templateSummary(source) : t("screens:templates.save.nothingToSaveYet")}</Text>
      )}
      <Text variant="caption" tone="muted">{t("screens:templates.save.startItAnyTimeFrom")}</Text>
    </SheetScreen>
  );
}
