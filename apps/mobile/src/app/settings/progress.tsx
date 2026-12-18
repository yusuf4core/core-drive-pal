// Progress settings: which body the muscle map draws, photo reminders, and keeping photos on this phone only.
import { t } from "@/lib/i18n";
import { router } from "expo-router";
import * as Notifications from "expo-notifications";
import { useProfile } from "@/data/queries";
import { useSettings, useUpdateSettings } from "@/data/progress";
import { ChevronLeft, Header, IconButton, ListGroup, ListRow, Screen, space, Text, useColours, useToast } from "@/ui";
import { trackPrompt } from "@/lib/analytics";

export default function ProgressSettings() {
  const c = useColours();
  const toast = useToast();
  const settings = useSettings();
  const profile = useProfile();
  const update = useUpdateSettings();
  const s = settings.data;
  const fromNutrition = profile.data?.sex === "female" ? "female" : "male";
  const body = s?.body_map === "male" || s?.body_map === "female" ? s.body_map : null;

  const change = (patch: Parameters<typeof update.mutate>[0]) => update.mutate(patch, { onError: () => toast(t("errors:settings.progress.couldNotSaveCheckYour"), "error") });

  return (
    <Screen header={<Header title={t("screens:settings.progress.progress")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.progress.back")} onPress={() => router.back()} />} />}>
      <ListGroup title={t("screens:settings.progress.bodyDiagram")}>
        <ListRow label={(fromNutrition === "female" ? t("screens:settings.progress.sameAsNutritionFemale") : t("screens:settings.progress.sameAsNutritionMale"))} selected={body === null} onPress={() => change({ body_map: null })} />
        <ListRow label={t("screens:settings.progress.male")} selected={body === "male"} onPress={() => change({ body_map: "male" })} />
        <ListRow label={t("screens:settings.progress.female")} selected={body === "female"} onPress={() => change({ body_map: "female" })} />
      </ListGroup>
      <ListGroup title={t("screens:settings.progress.progressPhotos")}>
        <ListRow
          label={t("screens:settings.progress.monthlyReminder")}
          detail={t("screens:settings.progress.aMonthAfterYourLast")}
          toggle={{
            value: s?.photo_reminders ?? true,
            onChange: async (on) => {
              if (on) {
                const asked = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
                trackPrompt("notifications", asked.granted);
                if (!asked.granted) toast(t("screens:settings.progress.allowNotificationsInSettingsTo"));
              }
              change({ photo_reminders: on });
            },
          }}
        />
        <ListRow label={t("screens:settings.progress.keepPhotosOnThisPhone")} detail={t("screens:settings.progress.newPhotosAreNotUploaded")} toggle={{ value: s?.photos_on_phone_only ?? false, onChange: (on) => change({ photos_on_phone_only: on }) }} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("screens:settings.progress.photosAreOnlyEverSeen")}</Text>
    </Screen>
  );
}
