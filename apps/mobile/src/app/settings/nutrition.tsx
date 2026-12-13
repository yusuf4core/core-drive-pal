// Nutrition: targets on training and rest days and how they're worked out, Hide numbers, how sessions add calories
// (the switch for connected apps and watches is 18 and over only) and water reminders.
import { ACTIVITY_DAY_KCAL_CAP } from "@4core/core/activities";
import { BURN_BACK_CAP_KCAL, BURN_BACK_MIN_AGE } from "@4core/core/goals";
import { ageOn } from "@4core/core/game-replay";
import { WATER_EVERY } from "@4core/core/preferences";
import { fmtInt } from "@4core/core/simple";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useTodayCores } from "@/data/fuel";
import { useSettings, useUpdateSettings } from "@/data/progress";
import { useProfile } from "@/data/queries";
import { haptic } from "@/lib/haptics";
import { setPrefs, usePrefs } from "@/lib/prefs";
import { useFormat } from "@/lib/units";
import { Header, IconButton, ListGroup, ListRow, Screen, Text, space, useColours, useToast } from "@/ui";
import { pickFrom } from "./training";

export default function NutritionSettingsScreen() {
  const c = useColours();
  const toast = useToast();
  const fmt = useFormat();
  const prefs = usePrefs();
  const profile = useProfile().data;
  const settings = useSettings();
  const update = useUpdateSettings();
  const t = useTodayCores().cores?.targets;
  // Never shown under 18: their targets stay as set.
  const adult = profile ? ageOn(profile.date_of_birth, Date.now()) >= BURN_BACK_MIN_AGE : false;
  const every = (h: number) => (h === 1 ? "Every hour" : `Every ${h} hours`);

  return (
    <Screen header={<Header title="Nutrition" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      <ListGroup title="Daily targets">
        {t ? (
          <>
            <ListRow label="Energy" value={fmt.energy(t.kcal)} />
            <ListRow label="Protein" value={`${fmtInt(t.protein)} g`} />
            <ListRow label="Carbs" value={`${fmtInt(t.carbs)} g`} />
            <ListRow label="Fat" value={`${fmtInt(t.fat)} g`} />
            <ListRow label="Water" value={fmt.liquidTotal(t.waterMl)} />
          </>
        ) : (
          <ListRow label="Targets" detail="Shown once your profile has your height and weight" />
        )}
        <ListRow label="How these are worked out" onPress={() => router.push({ pathname: "/how/[topic]", params: { topic: "energy" } })} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>
        From your age, height, weight, activity and goal. After 2 weeks of weigh-ins, energy follows how your body responds.
      </Text>

      <ListGroup>
        <ListRow label="How your body responds" detail="Where your energy starts" onPress={() => router.push("/settings/body")} />
      </ListGroup>

      <ListGroup title="Display">
        <ListRow label="Hide numbers" detail="Fuel shows rings and bars, no figures" toggle={{ value: prefs.hideNumbers, onChange: (v) => { haptic.selection(); setPrefs({ hideNumbers: v }); } }} />
      </ListGroup>

      {adult ? (
        <ListGroup title="Connected apps and watches">
          <ListRow
            label="Add their calories"
            detail="Half of an extra session goes on today’s target"
            toggle={{ value: settings.data?.burn_back ?? false, onChange: (on) => update.mutate({ burn_back: on }, { onError: () => toast("Could not save. Check your connection.", "error") }) }}
          />
        </ListGroup>
      ) : null}
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>
        {`Sessions you log in 4Core always add their calories when they’re extra to your plan. Half if your goal is Lose fat. Up to ${fmt.energy(ACTIVITY_DAY_KCAL_CAP)} a day.`}
        {adult ? `\n\nSessions from Strava, Apple Health or Health Connect add nothing unless you turn this on. Up to ${fmt.energy(BURN_BACK_CAP_KCAL)} a day.` : ""}
      </Text>

      <ListGroup title="Water reminders">
        <ListRow label="Remind me to drink" detail="When you’re behind on water" toggle={{ value: prefs.notifications.water, onChange: (v) => setPrefs({ notifications: { water: v } }) }} />
        {prefs.notifications.water ? <ListRow label="How often" value={every(prefs.waterEveryHours)} onPress={() => pickFrom("How often", WATER_EVERY, every, (h) => setPrefs({ waterEveryHours: h }))} /> : null}
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>Never in quiet hours. Reminders start once notifications arrive in an update.</Text>
    </Screen>
  );
}
