// Describe a meal, a photo of a meal, and describe a workout. AI only names what is there and guesses how much; the
// server matches every food to our database, so calories and macros come from the database, never the model. Each
// item shows how sure the match is. Foods go on to the confirm sheet to check portions before saving; anything not
// found goes to search. A photo is shrunk, sent once and never stored.
import { describeAsksBeforeLeaving, describedStrengthEntry, describeRefusalText, describeSearchStep, describedSearchParams, describeSubtitle, confidenceLabel, draftFromMatch, openedFrom, readDescribeReply, type Confidence, type DescribeSupport, type FoodMatch } from "@4core/core/ai-logging";
import { activityEntry, activityKcal } from "@4core/core/activities";
import { DESCRIBE_MAX } from "@4core/core/coach";
import { localDateKey } from "@4core/core/data";
import { draftNutrients, portionLabel, slotForHour } from "@4core/core/fuel";
import type { MealType } from "@4core/core/log";
import type { WorkoutEntry } from "@4core/core/programmes";
import { planWeek } from "@4core/core/train";
import { exampleLift } from "@4core/core/units";
import type { DescribedWorkout } from "@4core/api";
import { CoachRefused, memberMessage } from "@4core/api";
import { randomUUID } from "expo-crypto";
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { stackBesideFigure } from "@4core/core/display";
import { router, useIsFocused, useLocalSearchParams, useNavigation, usePreventRemove } from "expo-router";
import { CommonActions } from "expo-router/react-navigation";
import { Camera, ImageIcon, Mic, Square, X } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Pressable, useWindowDimensions, View } from "react-native";
import { SupportReply } from "@/components/coach/SupportReply";
import { SectionLabel, SheetScreen } from "@/components/fuel/SheetScreen";
import { useDescribe, usePhotoLog } from "@/data/coach";
import { useActivePlan, useProfile } from "@/data/queries";
import { useTrainActions } from "@/data/train";
import { useLoggedWorkoutToast } from "@/data/undo-workout";
import { trackPrompt } from "@/lib/analytics";
import { haptic } from "@/lib/haptics";
import { t } from "@/lib/i18n";
import { openConfirm } from "@/lib/log-draft";
import { useDictation } from "@/lib/speech";
import { useFormat } from "@/lib/units";
import { Button, IconButton, radius, space, Text, TextField, useColours, useToast } from "@/ui";

type Kind = "meal" | "workout" | "photo";
type WorkoutItem = DescribedWorkout["items"][number];

/** At most 768 px on the long side, as a plain JPEG: enough to see a plate, nothing about the phone or the place. */
async function mealPhoto(uri: string): Promise<string> {
  const image = await ImageManipulator.manipulate(uri).renderAsync();
  const scale = Math.min(1, 768 / Math.max(image.width, image.height));
  const sized = scale < 1 ? await ImageManipulator.manipulate(image).resize({ width: Math.round(image.width * scale) }).renderAsync() : image;
  const saved = await sized.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  new File(saved.uri).delete();
  if (!saved.base64) throw new Error("no image");
  return saved.base64;
}

export default function DescribeSheet() {
  // text: words carried over from a food search that found nothing (describeFromSearch), ready to send.
  // from: "search" when food search opened it, so its own Search goes back there (describeSearchStep).
  const params = useLocalSearchParams<{ kind?: string; meal?: string; text?: string; from?: string }>();
  const from = openedFrom(params.from);
  const kind: Kind = params.kind === "workout" ? "workout" : params.kind === "photo" ? "photo" : "meal";
  const meal = (params.meal as MealType | undefined) ?? slotForHour(new Date().getHours());
  const toast = useToast();
  const describe = useDescribe();
  const weightUnit = useFormat().units.weight;
  const photo = usePhotoLog();
  const [text, setText] = useState(() => (typeof params.text === "string" ? params.text.slice(0, DESCRIBE_MAX) : ""));
  const [foods, setFoods] = useState<FoodMatch[] | null>(null);
  const [workout, setWorkout] = useState<WorkoutItem[] | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [support, setSupport] = useState<DescribeSupport | null>(null);
  const dictation = useDictation(setText);
  const c = useColours();
  useEffect(() => {
    if (dictation.error) toast(dictation.error, "error");
  }, [dictation.error, toast]);

  // A refusal the coach function explains (the day's allowance, too long, a photo it cannot read) shows as it is;
  // anything else says, in this step's own voice, that it could not be read just now (describeRefusalText).
  const refused = (e: unknown) => {
    const code = e instanceof CoachRefused ? e.code : null;
    toast(describeRefusalText(code, kind, code ? memberMessage(e, "") : null), "error");
  };
  // Every answer is read by readDescribeReply: a support reply stays on this view with its message and where to find
  // help (never "Nothing matched"), and the uses line shows only with a number.
  const answered = (r: { items: unknown[]; left?: unknown; support?: unknown; message?: unknown }, show: () => void) => {
    const view = readDescribeReply(r);
    setLeft(view.left);
    setSupport(view.support);
    setNote(view.note);
    if (!view.support) show();
  };
  const find = () => {
    const words = text.trim();
    if (!words) return toast(t("errors:coach.writeSomething"), "error");
    if (dictation.listening) dictation.stop();
    if (kind === "workout") {
      describe.mutate({ kind: "workout", text: words }, { onSuccess: (r) => answered(r, () => { if (r.kind === "workout") setWorkout(r.items); }), onError: refused });
    } else {
      describe.mutate({ kind: "meal", text: words }, { onSuccess: (r) => answered(r, () => { if (r.kind === "meal") setFoods(r.items); }), onError: refused });
    }
  };

  const snap = async (camera: boolean) => {
    if (camera) {
      const before = await ImagePicker.getCameraPermissionsAsync();
      const perm = before.granted ? before : await ImagePicker.requestCameraPermissionsAsync();
      if (!before.granted) trackPrompt("camera", perm.granted);
      if (!perm.granted) return toast(t("coach:photo.cameraDenied"), "error");
    }
    const picked = camera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.8, exif: false })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8, exif: false });
    if (picked.canceled || !picked.assets[0]) return;
    let base64: string;
    try {
      base64 = await mealPhoto(picked.assets[0].uri);
    } catch {
      return toast(t("errors:coach.photoUnreadable"), "error");
    }
    photo.mutate(base64, { onSuccess: (r) => answered(r, () => setFoods(r.items)), onError: refused });
  };

  const again = () => { setFoods(null); setWorkout(null); setNote(null); setSupport(null); };
  const busy = describe.isPending || photo.isPending;
  const title = kind === "workout" ? t("coach:describe.workoutSheetTitle") : kind === "photo" ? t("coach:photo.title") : t("coach:describe.mealTitle");
  // While a support reply shows, no line about logging a meal (the member's words stay in the box).
  const subtitle = describeSubtitle(kind, left, support !== null);

  if (foods) return <FoodResults title={title} subtitle={subtitle} items={foods} meal={meal} source={kind === "photo" ? "photo" : "describe"} note={note} from={from} onAgain={again} />;
  if (workout) return <WorkoutResults title={title} subtitle={subtitle} items={workout} note={note} onAgain={again} />;

  return (
    <SheetScreen
      title={title}
      subtitle={subtitle}
      footer={kind === "photo" ? undefined : <Button label={busy ? t("coach:describe.finding") : kind === "workout" ? t("coach:describe.findWorkout") : t("coach:describe.find")} variant={support ? "secondary" : "primary"} loading={busy} onPress={find} />}
    >
      {support ? <SupportReply support={support} /> : null}
      {kind === "photo" ? (
        <View style={{ gap: space.sm }}>
          <Button label={photo.isPending ? t("coach:photo.reading") : t("coach:photo.take")} icon={<Camera size={20} color={c.onAccent} />} loading={photo.isPending} onPress={() => void snap(true)} />
          <Button label={t("coach:photo.choose")} variant="secondary" icon={<ImageIcon size={20} color={c.text} />} disabled={photo.isPending} onPress={() => void snap(false)} />
        </View>
      ) : (
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space.sm }}>
          <View style={{ flex: 1 }}>
            <TextField
              label={title}
              value={text}
              onChangeText={setText}
              placeholder={kind === "workout" ? t("coach:describe.workoutPlaceholder", { weight: exampleLift(weightUnit) }) : t("coach:describe.mealPlaceholder")}
              multiline
              maxLength={DESCRIBE_MAX}
              autoFocus
              style={{ minHeight: 96, textAlignVertical: "top" }}
            />
          </View>
          <View style={{ paddingTop: 28 }}>
            <IconButton
              icon={dictation.listening ? <Square size={18} color={c.onAccent} /> : <Mic size={20} color={c.text} />}
              label={dictation.listening ? t("coach:screen.dictateStop") : t("coach:screen.dictate")}
              variant={dictation.listening ? "accent" : "plain"}
              onPress={() => (dictation.listening ? dictation.stop() : void dictation.start())}
            />
          </View>
        </View>
      )}
      {note ? <Text tone="muted">{note}</Text> : null}
    </SheetScreen>
  );
}

function ConfidencePill({ level }: { level: Confidence }) {
  const c = useColours();
  const tone = level === "high" ? c.accentText : level === "medium" ? c.text : c.textMuted;
  return (
    <View style={{ paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.pill, borderWidth: 1, borderColor: level === "high" ? c.accentText : c.borderStrong }}>
      <Text variant="caption" style={{ color: tone }}>{confidenceLabel(level)}</Text>
    </View>
  );
}

function FoodResults({ title, subtitle, items, meal, source, note, from, onAgain }: { title: string; subtitle: string; items: FoodMatch[]; meal: MealType; source: "describe" | "photo"; note: string | null; from: "describe" | "search" | null; onAgain: () => void }) {
  const c = useColours();
  const fmt = useFormat();
  const navigation = useNavigation();
  const found = useMemo(() => items.flatMap((m) => {
    const d = draftFromMatch(m, source);
    return d ? [{ match: m, draft: d }] : [];
  }), [items, source]);
  const missing = items.filter((m) => !m.food);
  // At accessibility text sizes the match chip goes under the line, so “You said …” keeps the full width.
  const stacked = stackBesideFigure(useWindowDimensions().fontScale);
  // A use is spent on these foods: leaving with none logged (Close, Back, a swipe) asks once first. Logging happens on
  // the confirm sheet above, which closes every sheet as it saves, so it never asks then (describeAsksBeforeLeaving).
  const onTop = useIsFocused();
  const [leaving, setLeaving] = useState(false);
  const asksFirst = !leaving && describeAsksBeforeLeaving({ found: found.length, onTop });
  // Stay changes nothing; Leave runs `go`.
  const askToLeave = (go: () => void) => Alert.alert(t("fuel:describeLeave.title"), undefined, [
    { text: t("fuel:describeLeave.stay"), style: "cancel" },
    { text: t("fuel:describeLeave.leave"), style: "destructive", onPress: () => { setLeaving(true); go(); } },
  ], { cancelable: true });
  // Set once the member chose Leave from Search: the back that follows goes straight through, never asking twice
  // (removing prevention takes a render).
  const leaveChosen = useRef(false);
  usePreventRemove(asksFirst, ({ repeat }) => (leaveChosen.current ? repeat() : askToLeave(repeat)));
  const check = () => openConfirm({
    drafts: found.map((f) => f.draft),
    meal,
    date: localDateKey(),
    labels: Object.fromEntries(found.map((f) => [f.draft.key, confidenceLabel(f.match.confidence)])),
  });
  // One of each sheet: opened from food search, Search goes back to it; otherwise it opens search, marked as from here,
  // so that search never offers Describe a meal again (describeFromSearch).
  const search = (said: string) => {
    if (describeSearchStep(from) !== "back") return router.push({ pathname: "/log/food", params: { meal, q: said, from: "describe" } });
    // Mark the search below as described first, searching for this food, not the whole meal: it then offers Quick add
    // with this food's name, not Describe a meal again. With found foods not logged it asks first, and the search below
    // changes only on Leave: Stay leaves it as it was.
    const goBack = () => {
      const state = navigation.getState();
      const below = state ? state.routes[state.index - 1] : undefined;
      if (below?.name === "log/food") navigation.dispatch({ ...CommonActions.setParams(describedSearchParams(said)), source: below.key });
      router.back();
    };
    if (!asksFirst) return goBack();
    askToLeave(() => { leaveChosen.current = true; goBack(); });
  };
  return (
    <SheetScreen
      title={title}
      subtitle={subtitle}
      footer={found.length ? <Button label={t("coach:describe.check")} onPress={check} /> : <Button label={t("coach:describe.tryAgain")} variant="secondary" onPress={onAgain} />}
    >
      {note ? <Text tone="muted">{note}</Text> : null}
      {/* The heading and its note only over foods it found: with none, "Not in our database" (or "Nothing matched") leads. */}
      {found.length ? <SectionLabel>{t("coach:describe.found")}</SectionLabel> : null}
      {found.length ? <Text variant="caption" tone="muted">{t("coach:describe.foundHint")}</Text> : null}
      {found.map(({ match, draft }) => (
        <View key={draft.key} style={{ flexDirection: stacked ? "column" : "row", alignItems: stacked ? "flex-start" : "center", gap: stacked ? space.sm : space.md, padding: space.md, borderRadius: radius.inner, backgroundColor: c.surface2 }}>
          <View style={{ flex: stacked ? undefined : 1, alignSelf: stacked ? "stretch" : "auto", minWidth: 0 }}>
            <Text variant="bodyStrong" numberOfLines={2}>{draft.name}</Text>
            <Text variant="caption" tone="muted">{portionLabel(draft)}{draft.unit === "serving" && draft.amount !== 1 ? ` × ${draft.amount}` : ""} · {fmt.energy(draftNutrients(draft).kcal)}</Text>
            <Text variant="caption" tone="muted" numberOfLines={stacked ? undefined : 1}>{t("coach:describe.said", { said: match.said })}</Text>
          </View>
          <ConfidencePill level={match.confidence} />
        </View>
      ))}
      {missing.length ? <SectionLabel>{t("coach:describe.notFound")}</SectionLabel> : null}
      {missing.map((m, i) => (
        <View key={`${m.said}-${i}`} style={{ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderRadius: radius.inner, borderWidth: 1, borderColor: c.border }}>
          <Text style={{ flex: 1 }}>{m.said}</Text>
          <Button label={t("coach:describe.search")} variant="secondary" onPress={() => search(m.said)} />
        </View>
      ))}
      {!found.length && !missing.length ? <Text tone="muted">{t("coach:describe.nothingMatched")}</Text> : null}
    </SheetScreen>
  );
}

function WorkoutResults({ title, subtitle, items, note, onAgain }: { title: string; subtitle: string; items: WorkoutItem[]; note: string | null; onAgain: () => void }) {
  const c = useColours();
  const fmt = useFormat();
  const logged = useLoggedWorkoutToast();
  const plan = useActivePlan();
  const profile = useProfile();
  const { finish } = useTrainActions();
  const [kept, setKept] = useState<WorkoutItem[]>(items);
  const matched = kept.filter((i) => (i.kind === "exercise" ? i.exercise : i.activity));
  const missing = kept.filter((i) => !(i.kind === "exercise" ? i.exercise : i.activity));

  const save = () => {
    const now = Date.now();
    const date = localDateKey();
    const week = plan.data ? planWeek(plan.data.plan.created_at) : 1;
    const strength = describedStrengthEntry(matched as never, { id: randomUUID(), date, now, week });
    const saved: WorkoutEntry[] = [];
    if (strength) {
      finish(strength, { planId: null, planSessionId: null });
      saved.push(strength);
    }
    const weightKg = profile.data?.weight_kg ? Number(profile.data.weight_kg) : null;
    const sex = profile.data?.sex === "female" ? "female" : "male";
    for (const a of matched) {
      if (a.kind !== "activity" || !a.activity) continue;
      const entry = activityEntry({ id: randomUUID(), activityId: a.activity.id, minutes: a.minutes, effort: a.effort, distanceKm: a.distanceKm, kcal: activityKcal(a.activity.id, a.effort, a.minutes, weightKg, sex), date, now, programme: null, day: null, targetShare: null, week });
      finish(entry, { planId: null, planSessionId: null });
      saved.push(entry);
    }
    haptic.success();
    logged(t("coach:describe.workoutSaved", { count: Math.max(1, saved.length) }), saved);
    router.dismissAll();
  };

  return (
    <SheetScreen
      title={title}
      subtitle={subtitle}
      footer={matched.length ? <Button label={t("coach:describe.saveWorkout")} onPress={save} /> : <Button label={t("coach:describe.tryAgain")} variant="secondary" onPress={onAgain} />}
    >
      {note ? <Text tone="muted">{note}</Text> : null}
      {matched.length ? <SectionLabel>{t("coach:describe.found")}</SectionLabel> : null}
      {matched.map((item, i) => {
        const name = item.kind === "exercise" ? item.exercise!.name : item.activity!.label;
        const detail = item.kind === "exercise"
          ? item.weightKg > 0 ? t("coach:describe.setsReps", { sets: item.sets, reps: item.reps, weight: fmt.weight(item.weightKg) }) : t("coach:describe.setsRepsBodyweight", { sets: item.sets, reps: item.reps })
          : t("coach:describe.minutes", { count: item.minutes });
        return (
          <View key={`${name}-${i}`} style={{ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderRadius: radius.inner, backgroundColor: c.surface2 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text variant="bodyStrong" numberOfLines={2}>{name}</Text>
              <Text variant="caption" tone="muted">{detail}</Text>
            </View>
            <ConfidencePill level={item.confidence} />
            <Pressable onPress={() => setKept((all) => all.filter((x) => x !== item))} accessibilityRole="button" accessibilityLabel={t("coach:describe.remove", { name })} hitSlop={8}>
              <X size={18} color={c.textMuted} />
            </Pressable>
          </View>
        );
      })}
      {missing.length ? <SectionLabel>{t("coach:describe.notFound")}</SectionLabel> : null}
      {missing.map((m, i) => (
        <View key={`${m.said}-${i}`} style={{ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderRadius: radius.inner, borderWidth: 1, borderColor: c.border }}>
          <Text style={{ flex: 1 }}>{m.said}</Text>
          <Button label={t("coach:describe.logYourself")} variant="secondary" onPress={() => router.push("/log/activity")} />
        </View>
      ))}
    </SheetScreen>
  );
}
