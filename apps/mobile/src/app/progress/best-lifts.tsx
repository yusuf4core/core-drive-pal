// “Know your best lifts?” from Progress. Typed-in lifts fill the muscle map but never earn XP; logged sets do. The sheet
// itself is components/progress/BestLiftsSheet.tsx; this screen loads what it needs and saves.
import { t } from "@/lib/i18n";
import { ageOn } from "@4core/core/game-replay";
import { router } from "expo-router";
import { BestLiftsSheet } from "@/components/progress/BestLiftsSheet";
import { useKnownLifts, useSaveKnownLifts } from "@/data/progress";
import { useProfile } from "@/data/queries";
import { useToast } from "@/ui";

export default function BestLiftsScreen() {
  const toast = useToast();
  const known = useKnownLifts();
  const profile = useProfile();
  const save = useSaveKnownLifts();
  // Null until the profile loads, which keeps the form as it was before the under-18 rules.
  const age = profile.data ? ageOn(profile.data.date_of_birth, Date.now()) : null;

  return (
    <BestLiftsSheet
      known={known.data ?? []}
      age={age}
      bodyweightKg={Number(profile.data?.weight_kg ?? 0) || 0}
      saving={save.isPending}
      onSave={(lifts) =>
        save.mutate(lifts, {
          onSuccess: () => {
            toast(t("screens:progress.bestLifts.savedYourMapIsUpdated"));
            router.back();
          },
          onError: () => toast(t("errors:progress.bestLifts.couldNotSaveCheckYour"), "error"),
        })
      }
    />
  );
}
