// Nutrition: targets on training and rest days and how they're worked out, Hide numbers, how sessions add calories
// (the switch for connected apps and watches is 18 and over only) and water reminders.
import { t } from "@/lib/i18n";
import { ACTIVITY_DAY_KCAL_CAP } from "@4core/core/activities";
import { dietRowValue } from "@4core/core/diet";
import { BURN_BACK_CAP_KCAL, BURN_BACK_MIN_AGE } from "@4core/core/goals";
import { burnBackLine } from "@4core/core/health-app-names";
import { healthAppPhone } from "@/lib/health-connect";
import { ageOn, userProfileFromRow } from "@4core/core/game-replay";
import { trainingAndRestTargets } from "@4core/core/plan-nutrition";
import { WATER_EVERY } from "@4core/core/preferences";
import { fmtInt } from "@4core/core/simple";
import { router } from "expo-router";
import { useSettings, useUpdateSettings } from "@/data/progress";
import { useProfile } from "@/data/queries";
import { FEATURES } from "@/lib/features";
import { haptic } from "@/lib/haptics";
import { setPrefs, usePrefs } from "@/lib/prefs";
import { useFormat } from "@/lib/units";
import { ChevronLeft, Header, IconButton, ListGroup, ListRow, Screen, space, Text, useColours, useToast } from "@/ui";
import { pickFrom } from "./training";

export default function NutritionSettingsScreen() {
  const c = useColours();
  const toast = useToast();
  const fmt = useFormat();
  const prefs = usePrefs();
  const profile = useProfile().data;
  const settings = useSettings();
  const update = useUpdateSettings();
  // Targets for each kind of day, before what a day's extra sessions add.
  const days = profile?.height_cm && profile.weight_kg ? trainingAndRestTargets(userProfileFromRow(profile), ageOn(profile.date_of_birth, Date.now())) : null;
  // Never shown under 18: their targets stay as set.
  const adult = profile ? ageOn(profile.date_of_birth, Date.now()) >= BURN_BACK_MIN_AGE : false;
  const every = (h: number) => (t("screens:settings.nutrition.everyHour", { count: h }));

  return (
    <Screen header={<Header title={t("screens:settings.nutrition.nutrition")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.nutrition.back")} onPress={() => router.back()} />} />}>
      {days ? (
        (["training", "rest"] as const).map((k) => (
          <ListGroup key={k} title={k === "training" ? t("screens:settings.nutrition.trainingDay") : t("screens:settings.nutrition.restDay")}>
            <ListRow label={t("screens:settings.nutrition.energy")} value={fmt.energy(days[k].kcal)} />
            <ListRow label={t("screens:settings.nutrition.carbs")} value={`${fmtInt(days[k].carbs)} g`} />
            <ListRow label={t("screens:settings.nutrition.protein")} value={`${fmtInt(days[k].protein)} g`} />
            <ListRow label={t("screens:settings.nutrition.fat")} value={`${fmtInt(days[k].fat)} g`} />
            <ListRow label={t("screens:settings.nutrition.water")} value={fmt.liquidTotal(days[k].waterMl)} />
          </ListGroup>
        ))
      ) : (
        <ListGroup title={t("screens:settings.nutrition.dailyTargets")}>
          <ListRow label={t("screens:settings.nutrition.targets")} detail={t("screens:settings.nutrition.shownOnceYourProfileHas")} />
        </ListGroup>
      )}
      <ListGroup>
        <ListRow label={t("screens:settings.nutrition.howTheseAreWorkedOut")} onPress={() => router.push({ pathname: "/how/[topic]", params: { topic: "energy" } })} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>
        {t("screens:settings.nutrition.fromYourAgeHeightWeight")}</Text>

      <ListGroup>
        <ListRow label={t("screens:settings.nutrition.howYourBodyResponds")} detail={t("screens:settings.nutrition.whereYourEnergyStarts")} onPress={() => router.push("/settings/body")} />
        <ListRow label={t("screens:body.settingsRow")} detail={t("screens:body.settingsRowDetail")} onPress={() => router.push("/body")} />
        {FEATURES.dietSetting ? <ListRow label={t("diet:title")} detail={t("diet:rowDetail")} value={dietRowValue(profile?.diet)} onPress={() => router.push("/settings/diet")} /> : null}
      </ListGroup>

      <ListGroup title={t("screens:settings.nutrition.display")}>
        <ListRow label={t("screens:settings.nutrition.hideNumbers")} detail={t("screens:settings.nutrition.fuelShowsRingsAndBars")} toggle={{ value: prefs.hideNumbers, onChange: (v) => { haptic.selection(); setPrefs({ hideNumbers: v }); } }} />
      </ListGroup>

      {adult ? (
        <ListGroup title={t("screens:settings.nutrition.connectedAppsAndWatches")}>
          <ListRow
            label={t("screens:settings.nutrition.addTheirCalories")}
            detail={t("screens:settings.nutrition.halfOfAnExtraSession")}
            toggle={{ value: settings.data?.burn_back ?? false, onChange: (on) => update.mutate({ burn_back: on }, { onError: () => toast(t("errors:settings.nutrition.couldNotSaveCheckYour"), "error") }) }}
          />
        </ListGroup>
      ) : null}
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>
        {t("screens:settings.nutrition.sessionsYouLogIn4core", { energy: fmt.energy(ACTIVITY_DAY_KCAL_CAP) })}
      </Text>
      {/* A paragraph of its own, so it never runs on from the one above. */}
      {adult ? (
        <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>
          {burnBackLine(healthAppPhone(), fmt.energy(BURN_BACK_CAP_KCAL))}
        </Text>
      ) : null}

      <ListGroup title={t("screens:settings.nutrition.waterReminders")}>
        <ListRow label={t("screens:settings.nutrition.remindMeToDrink")} detail={t("screens:settings.nutrition.whenYouReBehindOn")} toggle={{ value: prefs.notifications.water, onChange: (v) => setPrefs({ notifications: { water: v } }) }} />
        {prefs.notifications.water ? <ListRow label={t("screens:settings.nutrition.howOften")} value={every(prefs.waterEveryHours)} onPress={() => pickFrom(t("screens:settings.nutrition.howOften"), WATER_EVERY, every, (h) => setPrefs({ waterEveryHours: h }))} /> : null}
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("screens:settings.nutrition.neverInQuietHoursReminders")}</Text>
    </Screen>
  );
}
