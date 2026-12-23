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
  // Saves, then reads the account back rather than writing this reply into the cache: a save from a picker that has
  // gone (the member left mid-save and came back) may land after this one, and the screen must show what the account
  // holds. If the read-back fails, the save itself still succeeded, so its own reply is what the account holds.
  const save = async (diet: DietType) => {
    if (!profile) throw new Error("no profile");
    const key = queryKeys.profile(profile.id);
    const row = await updateProfile(db, { diet });
    const asked = Date.now();
    await client.invalidateQueries({ queryKey: key });
    const state = client.getQueryState<typeof row>(key);
    return state?.data && state.dataUpdatedAt >= asked ? state.data.diet : row.diet;
  };
  return profile ? <DietPicker value={profile.diet} response={profile.body_response} onSave={save} /> : null;
}
