import { t } from "@/lib/i18n";
import { updateProfile } from "@4core/api";
import { BODY_RESPONSES, BODY_RESPONSES_PLAIN } from "@4core/core/body-response";
import { FEATURES } from "@/lib/features";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { View } from "react-native";
import { BodyResponseHeading } from "@/components/BodyResponseInfo";
import { queryKeys, useProfile } from "@/data/queries";
import { haptic } from "@/lib/haptics";
import { db } from "@/lib/supabase";
import { ChevronLeft, Header, IconButton, ListGroup, ListRow, Screen, space, Text, useColours, useToast } from "@/ui";

/** How the member says their body responds. Sets where calories start. */
export default function BodyResponseScreen() {
  const c = useColours();
  const toast = useToast();
  const client = useQueryClient();
  const { data: profile } = useProfile();
  const pick = async (id: string) => {
    if (!profile || profile.body_response === id) return;
    haptic.selection();
    const key = queryKeys.profile(profile.id);
    client.setQueryData(key, { ...profile, body_response: id });
    try {
      client.setQueryData(key, await updateProfile(db, { body_response: id }));
    } catch {
      client.setQueryData(key, profile);
      toast(t("errors:settings.body.couldNotSaveCheckYour"), "error");
    }
  };
  return (
    <Screen header={<Header title={t("screens:settings.body.yourBody")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.body.back")} onPress={() => router.back()} />} />}>
      <View style={{ gap: space.sm }}>
        <BodyResponseHeading />
        <ListGroup>
          {(FEATURES.onboardingPlainWords ? BODY_RESPONSES_PLAIN : BODY_RESPONSES).map((r) => <ListRow key={r.id} label={r.label} selected={profile?.body_response === r.id} onPress={() => void pick(r.id)} />)}
        </ListGroup>
      </View>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("screens:settings.body.thisSetsYourStartingCalories")}</Text>
      <ListGroup>
        <ListRow label={t("screens:body.settingsRow")} detail={t("screens:body.settingsRowDetail")} onPress={() => router.push("/body")} />
      </ListGroup>
    </Screen>
  );
}
