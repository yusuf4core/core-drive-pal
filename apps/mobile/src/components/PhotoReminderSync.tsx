// Keeps the monthly progress photo reminder in step: a month after the last set of photos, at 9am, while
// reminders are on (they are by default). Never asks for notification permission itself: the reminder only goes
// out once the member has allowed notifications elsewhere, or turns reminders on in Settings.
import { localDateKey } from "@4core/core/data";
import { nextReminderDate, photoDays, REMINDER_BODY, REMINDER_TITLE } from "@4core/core/progress-photos";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect, useMemo } from "react";
import { Platform } from "react-native";
import { usePhotos, useSettings } from "@/data/progress";

const ID = "progress-photo-reminder";

export async function schedulePhotoReminder(on: boolean, lastPhotoDay: string | null): Promise<void> {
  if (Platform.OS === "web") return;
  await Notifications.cancelScheduledNotificationAsync(ID).catch(() => undefined);
  if (!on) return;
  const { granted } = await Notifications.getPermissionsAsync();
  if (!granted) return;
  const date = new Date(`${nextReminderDate(lastPhotoDay, localDateKey())}T09:00:00`);
  await Notifications.scheduleNotificationAsync({
    identifier: ID,
    content: { title: REMINDER_TITLE(), body: REMINDER_BODY(), data: { url: "/progress?tab=photos" } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
  }).catch(() => undefined);
}

export function PhotoReminderSync() {
  const settings = useSettings();
  const photos = usePhotos();
  const on = settings.data?.photo_reminders ?? true;
  const last = useMemo(() => photoDays(photos.data ?? [])[0]?.date ?? null, [photos.data]);
  const ready = settings.isSuccess && photos.isSuccess;
  useEffect(() => {
    if (ready) void schedulePhotoReminder(on, last);
  }, [ready, on, last]);
  // Tapping the reminder opens the photos.
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (response?.notification.request.identifier === ID) router.push({ pathname: "/progress", params: { tab: "photos" } });
  }, [response]);
  return null;
}
