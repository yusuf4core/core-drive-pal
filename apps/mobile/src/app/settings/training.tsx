// Training: Advanced mode, rest and warm-ups, plate maths, the music app, and the plan with its answers.
import { t } from "@/lib/i18n";
import { ADVANCED_TERMS, termsShown } from "@4core/core/advanced-training";
import { androidControlsLine, AUDIO_APPS, musicAppRowNote } from "@4core/core/music-player";
import { BAR_CHOICES, REST_CHOICES, restLengthText } from "@4core/core/preferences";
import { router } from "expo-router";
import { ActionSheetIOS, Alert, Platform } from "react-native";
import { useAge } from "@/data/body";
import { useActivePlan } from "@/data/queries";
import { setAdvancedMode, useAdvancedMode } from "@/lib/advanced-mode";
import { haptic } from "@/lib/haptics";
import { chooseApp, hasMediaControls, hasNotificationAccess, useInstalledApps, useMusic } from "@/lib/music";
import { useMusicProblem } from "@/components/music/MusicPlayer";
import { setPrefs, usePrefs } from "@/lib/prefs";
import { ChevronLeft, Header, IconButton, ListGroup, ListRow, Screen, space, Text, useColours } from "@/ui";


/** A short list to pick from: the iOS action sheet, or an alert with buttons elsewhere. */
export function pickFrom<T extends string | number>(title: string, options: readonly T[], label: (o: T) => string, onPick: (o: T) => void) {
  if (Platform.OS === "ios") {
    ActionSheetIOS.showActionSheetWithOptions({ title, options: [...options.map(label), t("screens:lib.choose.cancel")], cancelButtonIndex: options.length }, (i) => {
      if (i < options.length) onPick(options[i]!);
    });
    return;
  }
  Alert.alert(title, undefined, [...options.map((o) => ({ text: label(o), onPress: () => onPick(o) })), { text: t("screens:settings.training.cancel"), style: "cancel" as const }]);
}

export default function TrainingSettingsScreen() {
  const c = useColours();
  const advanced = useAdvancedMode();
  // Under 18s see no one-rep max, so the 1RM terms are not explained to them.
  const age = useAge();
  const prefs = usePrefs();
  const music = useMusic();
  const installed = useInstalledApps();
  const problem = useMusicProblem();
  const plan = useActivePlan().data;
  const unit = prefs.units.weight;
  return (
    <Screen header={<Header title={t("screens:settings.training.training")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.training.back")} onPress={() => router.back()} />} />}>
      <ListGroup title={t("screens:settings.training.yourPlan")}>
        <ListRow label={t("screens:settings.training.yourPlans")} {...(plan ? { detail: plan.plan.name } : {})} onPress={() => router.push("/plan")} />
        <ListRow label={t("screens:settings.training.planAnswers")} detail={t("screens:settings.training.goalDaysSessionLengthEquipment")} onPress={() => router.push("/settings/plan-answers")} />
        <ListRow label={t("screens:settings.training.fineTuneYourPlan")} detail={t("screens:settings.training.sessionLengthBestLiftsInjuries")} onPress={() => router.push("/plan/fine-tune")} />
      </ListGroup>

      <ListGroup title={t("screens:settings.training.rest")}>
        <ListRow label={t("screens:settings.training.startRestTimerAfterEach")} toggle={{ value: prefs.autoStartRest, onChange: (v) => setPrefs({ autoStartRest: v }) }} />
        <ListRow label={t("screens:settings.training.bigLifts")} detail={t("screens:settings.training.squatsPressesRows")} value={restLengthText(prefs.restCompoundSec)} onPress={() => pickFrom(t("screens:settings.training.restAfterBigLifts"), REST_CHOICES, restLengthText, (v) => setPrefs({ restCompoundSec: v }))} />
        <ListRow label={t("screens:settings.training.smallerLifts")} detail={t("screens:settings.training.curlsRaisesExtensions")} value={restLengthText(prefs.restIsolationSec)} onPress={() => pickFrom(t("screens:settings.training.restAfterSmallerLifts"), REST_CHOICES, restLengthText, (v) => setPrefs({ restIsolationSec: v }))} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("screens:settings.training.forExercisesYouAddIn")}</Text>

      <ListGroup title={t("screens:settings.training.sets")}>
        <ListRow label={t("screens:settings.training.warmUpSets")} detail={t("screens:settings.training.oneLighterSetBeforeHeavy")} toggle={{ value: prefs.warmupSets, onChange: (v) => setPrefs({ warmupSets: v }) }} />
        <ListRow label={t("screens:settings.training.barbell")} detail={t("screens:settings.training.forThePlatesOnEach")} value={`${prefs.barWeight} ${unit}`} onPress={() => pickFrom(t("screens:settings.training.barbellWeight"), BAR_CHOICES[unit], (b) => `${b} ${unit}`, (b) => setPrefs({ barWeight: b }))} />
      </ListGroup>

      <ListGroup title={t("screens:settings.training.musicApp")}>
        {AUDIO_APPS.map((a) => {
          // As in Audio apps: an app not on this phone says so and cannot be picked.
          const note = musicAppRowNote(installed === null ? null : installed.includes(a.id));
          return (
            <ListRow key={a.id} label={a.label} detail={note ?? undefined} disabled={note !== null} selected={music.active === a.id} onPress={() => { haptic.selection(); void chooseApp(a.id).then((kind) => problem(kind, a.id)); }} />
          );
        })}
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{hasMediaControls ? `${t("screens:settings.training.opensFromTheMusicButton")} ${androidControlsLine(hasNotificationAccess())}` : t("screens:settings.training.opensFromTheMusicButton")}</Text>
      <ListGroup>
        <ListRow label={t("screens:settings.training.advancedMode")} detail={t("screens:settings.training.theNumbersBehindYourPlan")} toggle={{ value: advanced, onChange: (v) => { haptic.selection(); setAdvancedMode(v); } }} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>
        {advanced ? t("screens:settings.training.sessionsShowTheseTapOne") : t("screens:settings.training.offSessionsSayHowHard")}
      </Text>
      {advanced ? (
        <ListGroup title={t("screens:settings.training.whatItShows")}>
          {termsShown(age).map((id) => (
            <ListRow key={id} label={ADVANCED_TERMS[id].title} onPress={() => Alert.alert(ADVANCED_TERMS[id].title, ADVANCED_TERMS[id].body)} />
          ))}
        </ListGroup>
      ) : null}

    </Screen>
  );
}
