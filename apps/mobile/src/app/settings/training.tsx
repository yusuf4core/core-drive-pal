// Training: Advanced mode, rest and warm-ups, plate maths, the music app, and the plan with its answers.
import { ADVANCED_TERMS, type TermId } from "@4core/core/advanced-training";
import { AUDIO_APPS } from "@4core/core/music-player";
import { BAR_CHOICES, REST_CHOICES, restLengthText } from "@4core/core/preferences";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { ActionSheetIOS, Alert, Platform } from "react-native";
import { useActivePlan } from "@/data/queries";
import { setAdvancedMode, useAdvancedMode } from "@/lib/advanced-mode";
import { haptic } from "@/lib/haptics";
import { chooseApp, useMusic } from "@/lib/music";
import { setPrefs, usePrefs } from "@/lib/prefs";
import { Header, IconButton, ListGroup, ListRow, Screen, Text, space, useColours } from "@/ui";

const SHOWN: TermId[] = ["rir", "rpe", "pct1rm", "e1rm", "weekly-sets", "deload", "failure"];

/** A short list to pick from: the iOS action sheet, or an alert with buttons elsewhere. */
export function pickFrom<T extends string | number>(title: string, options: readonly T[], label: (o: T) => string, onPick: (o: T) => void) {
  if (Platform.OS === "ios") {
    ActionSheetIOS.showActionSheetWithOptions({ title, options: [...options.map(label), "Cancel"], cancelButtonIndex: options.length }, (i) => {
      if (i < options.length) onPick(options[i]!);
    });
    return;
  }
  Alert.alert(title, undefined, [...options.map((o) => ({ text: label(o), onPress: () => onPick(o) })), { text: "Cancel", style: "cancel" as const }]);
}

export default function TrainingSettingsScreen() {
  const c = useColours();
  const advanced = useAdvancedMode();
  const prefs = usePrefs();
  const music = useMusic();
  const plan = useActivePlan().data;
  const unit = prefs.units.weight;
  return (
    <Screen header={<Header title="Training" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      <ListGroup title="Your plan">
        <ListRow label="Your plans" {...(plan ? { detail: plan.plan.name } : {})} onPress={() => router.push("/plan")} />
        <ListRow label="Plan answers" detail="Goal, days, session length, equipment, injuries" onPress={() => router.push("/settings/plan-answers")} />
        <ListRow label="Fine-tune your plan" detail="Session length, best lifts, injuries and skipped questions" onPress={() => router.push("/plan/fine-tune")} />
      </ListGroup>

      <ListGroup title="Rest">
        <ListRow label="Start rest timer after each set" toggle={{ value: prefs.autoStartRest, onChange: (v) => setPrefs({ autoStartRest: v }) }} />
        <ListRow label="Big lifts" detail="Squats, presses, rows" value={restLengthText(prefs.restCompoundSec)} onPress={() => pickFrom("Rest after big lifts", REST_CHOICES, restLengthText, (v) => setPrefs({ restCompoundSec: v }))} />
        <ListRow label="Smaller lifts" detail="Curls, raises, extensions" value={restLengthText(prefs.restIsolationSec)} onPress={() => pickFrom("Rest after smaller lifts", REST_CHOICES, restLengthText, (v) => setPrefs({ restIsolationSec: v }))} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>For exercises you add in a workout. Your plan sets its own rest for each exercise.</Text>

      <ListGroup title="Sets">
        <ListRow label="Warm-up sets" detail="One lighter set before heavy lifts" toggle={{ value: prefs.warmupSets, onChange: (v) => setPrefs({ warmupSets: v }) }} />
        <ListRow label="Barbell" detail="For the plates on each side" value={`${prefs.barWeight} ${unit}`} onPress={() => pickFrom("Barbell weight", BAR_CHOICES[unit], (b) => `${b} ${unit}`, (b) => setPrefs({ barWeight: b }))} />
      </ListGroup>

      <ListGroup title="Music app">
        {AUDIO_APPS.map((a) => (
          <ListRow key={a.id} label={a.label} selected={music.active === a.id} onPress={() => { haptic.selection(); void chooseApp(a.id); }} />
        ))}
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>Opens from the music button in a workout. Spotify and Apple Music can be controlled from 4Core.</Text>
      <ListGroup>
        <ListRow label="Advanced mode" detail="The numbers behind your plan" toggle={{ value: advanced, onChange: (v) => { haptic.selection(); setAdvancedMode(v); } }} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>
        {advanced ? "Sessions show these. Tap one to see what it means." : "Off, sessions say how hard to go in plain words, such as “Stop with 2 reps left”."}
      </Text>
      {advanced ? (
        <ListGroup title="What it shows">
          {SHOWN.map((id) => (
            <ListRow key={id} label={ADVANCED_TERMS[id].title} onPress={() => Alert.alert(ADVANCED_TERMS[id].title, ADVANCED_TERMS[id].body)} />
          ))}
        </ListGroup>
      ) : null}

    </Screen>
  );
}
