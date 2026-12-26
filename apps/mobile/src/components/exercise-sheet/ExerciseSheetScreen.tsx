// The exercise sheet with its data: the one source's content (exerciseSheet), the member's history with it
// (exerciseHistory, with their age), their body for the figure and the map, and, in a workout, Swap through the logger's
// own swap (swapExercise, as logger/swap.tsx does it). Drawn by ExerciseSheetView. Two presentations of the same thing:
// the pop-up sheet (exercise/[id]) and the pushed exercise page (library/[id], with the sheet on).
import { localDateKey } from "@4core/core/data";
import { exerciseHistory, exerciseSheet, isForLaunch, type SheetAlternative } from "@4core/core/exercise-sheet";
import { backToWords, sheetFigure, sheetMode, sheetMuscles, sheetRestLine, sheetWords, swappedToast } from "@4core/core/exercise-sheet-view";
import { exerciseById, type EquipmentType } from "@4core/core/exercises";
import { swapExercise } from "@4core/core/workout-session";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Alert, View } from "react-native";
import { useAge } from "@/data/body";
import { useCustomExercises, useDeleteCustomExercise } from "@/data/library";
import { useBodyMap } from "@/data/progress";
import { usePrefill, useWorkoutHistory } from "@/data/train";
import { useExerciseSheetHint } from "@/lib/exercise-sheet-hint";
import { FEATURES } from "@/lib/features";
import { hasSheetFigureImage, SHEET_FIGURE_IMAGES } from "@/lib/exercise-sheet-figures";
import { haptic } from "@/lib/haptics";
import { t } from "@/lib/i18n";
import { updateLive, useLive } from "@/lib/live-workout";
import { useReduceMotion } from "@/lib/motion";
import { useOnce } from "@/lib/once";
import { useFormat } from "@/lib/units";
import { Button, EmptyState, useColours, useScheme, useToast, type KeyboardScrollRef } from "@/ui";
import { ExerciseSheetView } from "./ExerciseSheetView";

/**
 * The sheet's content for an exercise. `_registry` is the member's own exercises as loaded: the one source reads them
 * from its registry, so passing them here makes the sheet read again when they arrive.
 */
function sheetFor(id: string, owned: readonly EquipmentType[] | null, _registry: unknown) {
  return exerciseSheet(id, owned ? { owned } : {});
}

/** A clock for the rest line, ticking once a second only while a rest is shown (the rest itself is the workout's). */
function useTick(on: boolean): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!on) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [on]);
  return now;
}

export function ExerciseSheetScreen({ presentation }: { presentation: "sheet" | "page" }) {
  const c = useColours();
  const fmt = useFormat();
  const toast = useToast();
  const scheme = useScheme();
  const body = useBodyMap();
  const age = useAge();
  const reduceMotion = useReduceMotion();
  // `prev`: outside a workout, the exercise this one replaced after an alternative was tapped (one level back).
  const params = useLocalSearchParams<{ id: string; key?: string; from?: string; prev?: string }>();
  // The page opened from a collection (FEATURES.collections): the back button shows only its arrow, as today's page does,
  // since back goes to the collection, not to Exercises.
  const back = presentation === "page" && FEATURES.collections && params.from === "collection" ? ({ headerBackButtonDisplayMode: "minimal" } as const) : {};
  const id = params.id ?? "";
  const custom = useCustomExercises();
  const workouts = useWorkoutHistory();
  const live = useLive();
  const { ctx } = usePrefill(live?.dayId ?? null);
  const mode = sheetMode(id, params.key, live);
  const resting = mode === "swap" && presentation === "sheet" && live ? Boolean(live.rest || live.restFrom) : false;
  const now = useTick(resting);
  // Opening a sheet from a workout is what the first-use hint teaches: once done, the hint has done its job.
  const [, hintSeen] = useExerciseSheetHint(mode === "swap");
  useEffect(() => {
    if (mode === "swap") hintSeen();
  }, [mode, hintSeen]);
  // In a workout, Swap offers what the logger's Swap offers: equipment the member has.
  const sheet = sheetFor(id, mode === "swap" ? ctx.equipment : null, custom.data);
  const scroll = useRef<KeyboardScrollRef | null>(null);
  // Another exercise's sheet in place of this one starts at its top.
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [id]);
  const remove = useDeleteCustomExercise();
  const once = useOnce();
  const words = sheetWords();

  if (!sheet) {
    return (
      <View style={{ flex: 1, backgroundColor: presentation === "sheet" ? c.surface : c.bg, justifyContent: "center" }}>
        {presentation === "page" ? <Stack.Screen options={{ title: t("screens:library.id.exercise"), ...back }} /> : null}
        {custom.isPending ? null : <EmptyState title={words.notFound} body={words.notFoundBody} action={{ label: words.back, onPress: () => router.back() }} />}
      </View>
    );
  }
  const ex = exerciseById(sheet.id);
  // In a workout, the sets of it done so far today come first in Your history.
  const todaySets = mode === "swap" ? live?.exercises.find((e) => e.key === params.key)?.sets ?? [] : [];
  const history = exerciseHistory(ex!, workouts.data ?? [], age, localDateKey(), fmt.units.weight, todaySets);
  const prev = mode === "browse" && params.prev ? exerciseById(params.prev) : null;

  const onAlternative = (alt: SheetAlternative) => {
    if (mode === "swap" && params.key) {
      const next = exerciseById(alt.id);
      const key = params.key;
      if (!next) return;
      // One swap per sheet: the done sets keep this key, so a second quick tap would swap again and go back twice.
      once(() => {
        haptic.success();
        updateLive((w) => swapExercise(w, key, next, ctx.history));
        router.back();
        toast(swappedToast(next.name), "default", { afterSheet: true });
      });
      return;
    }
    // Outside a workout: the other exercise's sheet takes this one's place, so close and back still lead where they did,
    // and Back to (one level) returns to this one.
    router.setParams({ id: alt.id, key: undefined, prev: sheet.id });
  };

  const confirmDelete = () =>
    Alert.alert(t("screens:library.id.delete", { name: sheet.name }), t("screens:library.id.pastWorkoutsKeepTheirSets"), [
      { text: t("screens:library.id.cancel"), style: "cancel" },
      {
        text: t("screens:library.id.delete2"),
        style: "destructive",
        onPress: () =>
          remove.mutate(sheet.id, {
            onSuccess: () => {
              toast(t("screens:library.id.exerciseDeleted"));
              router.back();
            },
            onError: () => toast(t("errors:library.id.couldNotDeleteCheckYour"), "error"),
          }),
      },
    ], { cancelable: true });
  const ownActions = sheet.own && mode === "browse" ? (
    <>
      <Button label={words.editExercise} variant="secondary" onPress={() => router.push({ pathname: "/library/new", params: { id: sheet.id } })} />
      <Button label={t("screens:library.id.deleteExercise")} variant="ghost" loading={remove.isPending} onPress={confirmDelete} />
    </>
  ) : null;

  return (
    <>
      {presentation === "page" ? <Stack.Screen options={{ title: sheet.name, ...back }} /> : null}
      <ExerciseSheetView
        sheet={sheet}
        history={history}
        oneRepMaxText={history.oneRepMax ? fmt.weight(history.oneRepMax.kg, 0) : null}
        figure={sheetFigure(sheet, { body, scheme }, hasSheetFigureImage, reduceMotion)}
        images={SHEET_FIGURE_IMAGES}
        muscles={sheetMuscles(sheet, scheme)}
        body={body}
        mode={mode}
        onAlternative={onAlternative}
        {...(presentation === "sheet" ? { onClose: () => router.back() } : {})}
        ownActions={ownActions}
        {...(mode === "browse" ? { onAddOwnCues: () => router.push({ pathname: "/library/new", params: { id: sheet.id } }) } : {})}
        scrollRef={scroll}
        restLine={resting && live ? sheetRestLine(live, now) : null}
        {...(prev ? { back: { ...backToWords(prev.name), onPress: () => router.setParams({ id: prev.id, prev: undefined }) } } : {})}
      />
    </>
  );
}

/**
 * The exercise page and the sheet as one thing: with the sheet on, library/[id] draws the sheet's own view, pushed. A
 * not-for-launch exercise (which the sheet never shows) keeps today's page, `fallback`, until the owner decides.
 */
export function ExerciseSheetPage({ fallback }: { fallback: ReactNode }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (!isForLaunch(id ?? "")) return fallback;
  return <ExerciseSheetScreen presentation="page" />;
}
