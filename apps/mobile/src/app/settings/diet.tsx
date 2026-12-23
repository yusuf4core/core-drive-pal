// Diet (X10 stage 1): opened from the Diet row in Nutrition settings, and as a sheet from the line under the ideas in
// Log food (log/diet). Behind FEATURES.dietSetting: while it is off this route is not there, it goes straight back
// to Nutrition.
import { t } from "@/lib/i18n";
import { updateProfile } from "@4core/api";
import type { DietType } from "@4core/core/goals";
import { useQueryClient } from "@tanstack/react-query";
import { Redirect, router } from "expo-router";
import { DietPicker } from "@/components/diet/DietPicker";
import { queryKeys, useProfile } from "@/data/queries";
import { FEATURES } from "@/lib/features";
import { db } from "@/lib/supabase";
import { ChevronLeft, Header, IconButton, Screen, useColours } from "@/ui";

export default function DietScreen() {
  if (!FEATURES.dietSetting) return <Redirect href="/settings/nutrition" />;
  return <DietSettings />;
}

function DietSettings() {
  const c = useColours();
  return (
    <Screen header={<Header title={t("diet:title")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("diet:back")} onPress={() => router.back()} />} />}>
      <AccountDietPicker />
    </Screen>
  );
}

/** The picker for the signed-in member: saves to their account through packages/api. */
export function AccountDietPicker() {
  const client = useQueryClient();
  const { data: profile } = useProfile();
  const save = async (diet: DietType) => {
    if (!profile) throw new Error("no profile");
    client.setQueryData(queryKeys.profile(profile.id), await updateProfile(db, { diet }));
  };
  return profile ? <DietPicker value={profile.diet} response={profile.body_response} onSave={save} /> : null;
}
