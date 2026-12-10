// Progress settings: which body the muscle map draws, photo reminders, and keeping photos on this phone only.
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import * as Notifications from "expo-notifications";
import { useProfile } from "@/data/queries";
import { useSettings, useUpdateSettings } from "@/data/progress";
import { Header, IconButton, ListGroup, ListRow, Screen, space, Text, useColours, useToast } from "@/ui";

export default function ProgressSettings() {
  const c = useColours();
  const toast = useToast();
  const settings = useSettings();
  const profile = useProfile();
  const update = useUpdateSettings();
  const s = settings.data;
  const fromNutrition = profile.data?.sex === "female" ? "female" : "male";
  const body = s?.body_map === "male" || s?.body_map === "female" ? s.body_map : null;

  const change = (patch: Parameters<typeof update.mutate>[0]) => update.mutate(patch, { onError: () => toast("Could not save. Check your connection.", "error") });

  return (
    <Screen header={<Header title="Progress" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      <ListGroup title="Body diagram">
        <ListRow label={`Same as nutrition (${fromNutrition === "female" ? "female" : "male"})`} selected={body === null} onPress={() => change({ body_map: null })} />
        <ListRow label="Male" selected={body === "male"} onPress={() => change({ body_map: "male" })} />
        <ListRow label="Female" selected={body === "female"} onPress={() => change({ body_map: "female" })} />
      </ListGroup>
      <ListGroup title="Progress photos">
        <ListRow
          label="Monthly reminder"
          detail="A month after your last photos"
          toggle={{
            value: s?.photo_reminders ?? true,
            onChange: async (on) => {
              if (on) {
                const asked = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
                if (!asked.granted) toast("Allow notifications in Settings to get the reminder.");
              }
              change({ photo_reminders: on });
            },
          }}
        />
        <ListRow label="Keep photos on this phone only" detail="New photos are not uploaded. They are lost if you lose the phone." toggle={{ value: s?.photos_on_phone_only ?? false, onChange: (on) => change({ photos_on_phone_only: on }) }} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>Photos are only ever seen by you. They are never shown on Squad, leagues or share cards, and never used for analysis.</Text>
    </Screen>
  );
}
