// Development only: the under-18 rules on the real screens. Open fourcore://dev/under-18?view=lifts (or fine-tune,
// muscles, goals) with &age=16, 17 or 18. It puts a birthday for that age, sample best lifts (one typed in as a single
// rep) and plan answers with Lose fat saved into the cache on this phone, then opens the screen. It saves nothing:
// leave the screen without tapping Save or Rebuild, and pull to refresh or relaunch to get the real data back.
import { defaultOnboardingAnswers } from "@4core/core/onboarding-flow";
import type { KnownLift } from "@4core/core/muscle-map";
import { useQueryClient } from "@tanstack/react-query";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { progressKeys } from "@/data/progress";
import { queryKeys, useProfile } from "@/data/queries";
import { useAuth } from "@/lib/auth";
import { Screen } from "@/ui";

const PATHS = { lifts: "/progress/best-lifts", "fine-tune": "/plan/fine-tune", muscles: "/how/muscles", goals: "/settings/plan-answers" } as const;

export default function Under18Preview() {
  const uid = useAuth().session?.user.id ?? null;
  const client = useQueryClient();
  const profile = useProfile();
  const params = useLocalSearchParams<{ view?: keyof typeof PATHS; age?: string }>();
  const age = Math.max(16, Math.min(99, Number(params.age ?? 16) || 16));

  useEffect(() => {
    if (!__DEV__ || !uid || !profile.data) return;
    // Born on 1 January, so the member is `age` all year.
    const now = new Date();
    const by = String(now.getFullYear() - age);
    client.setQueryData(queryKeys.profile(uid), { ...profile.data, date_of_birth: `${by}-01-01`, weight_kg: 70, sex: "male" });
    const today = now.toISOString().slice(0, 10);
    const lifts: KnownLift[] = [
      { lift: "squat", weightKg: 100, reps: 1, date: today, exerciseId: null },
      { lift: "bench", weightKg: 50, reps: 8, date: today, exerciseId: null },
    ];
    client.setQueryData(progressKeys.knownLifts(uid), lifts);
    client.setQueryData(["plan-answers", uid], { ...defaultOnboardingAnswers(), dob: { d: "01", m: "01", y: by }, goal: "lose", experience: "beginner", equipment: "gym", injuryAnswer: "no", healthConsent: true });
    router.replace(PATHS[params.view ?? "lifts"]);
  }, [uid, profile.data, client, age, params.view]);

  if (!__DEV__) return <Redirect href="/" />;
  return <Screen>{null}</Screen>;
}
