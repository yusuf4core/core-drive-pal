import { updateProfile } from "@4core/api";
import { BODY_RESPONSES } from "@4core/core/body-response";
import { ageOn } from "@4core/core/game-replay";
import { BURN_BACK_CAP_KCAL, BURN_BACK_MIN_AGE } from "@4core/core/goals";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { View } from "react-native";
import { BodyResponseHeading } from "@/components/BodyResponseInfo";
import { useSettings, useUpdateSettings } from "@/data/progress";
import { queryKeys, useProfile } from "@/data/queries";
import { haptic } from "@/lib/haptics";
import { db } from "@/lib/supabase";
import { Header, IconButton, ListGroup, ListRow, Screen, Text, space, useColours, useToast } from "@/ui";

/** How the member says their body responds. Sets where calories start. */
export default function BodyResponseScreen() {
  const c = useColours();
  const toast = useToast();
  const client = useQueryClient();
  const { data: profile } = useProfile();
  const settings = useSettings();
  const update = useUpdateSettings();
  // Never offered under 18: their targets stay as set.
  const adult = profile ? ageOn(profile.date_of_birth, Date.now()) >= BURN_BACK_MIN_AGE : false;
  const pick = async (id: string) => {
    if (!profile || profile.body_response === id) return;
    haptic.selection();
    const key = queryKeys.profile(profile.id);
    client.setQueryData(key, { ...profile, body_response: id });
    try {
      client.setQueryData(key, await updateProfile(db, { body_response: id }));
    } catch {
      client.setQueryData(key, profile);
      toast("Could not save. Check your connection.", "error");
    }
  };
  return (
    <Screen header={<Header title="Your body" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      <View style={{ gap: space.sm }}>
        <BodyResponseHeading />
        <ListGroup>
          {BODY_RESPONSES.map((r) => <ListRow key={r.id} label={r.label} selected={profile?.body_response === r.id} onPress={() => void pick(r.id)} />)}
        </ListGroup>
      </View>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>This sets your starting calories. Your training plan stays the same.</Text>
      {adult ? (
        <>
          <ListGroup title="Workouts">
            <ListRow
              label="Add calories from workouts"
              detail="Half of what a workout burns goes on today’s calorie target"
              toggle={{ value: settings.data?.burn_back ?? false, onChange: (on) => update.mutate({ burn_back: on }, { onError: () => toast("Could not save. Check your connection.", "error") }) }}
            />
          </ListGroup>
          <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{`Up to ${BURN_BACK_CAP_KCAL} kcal a day, from any workout with calories, including ones from connected apps.`}</Text>
        </>
      ) : null}
    </Screen>
  );
}
