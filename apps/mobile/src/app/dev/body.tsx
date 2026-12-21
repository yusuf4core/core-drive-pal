// Development only: Body metrics, the weekly check-in and the plan change card with sample readings, to check light,
// dark and large text before the tables are live. Open fourcore://dev/body?view=body (or today, target, add, train),
// with &age=16 for the under-18 view. It fills the cache on this phone for a minute and saves nothing.
import type { BodyEntry } from "@4core/core/body-metrics";
import { localDateKey } from "@4core/core/data";
import { previousDay } from "@4core/core/fuel";
import { useQueryClient } from "@tanstack/react-query";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { bodyKeys } from "@/data/body";
import { queryKeys, useProfile } from "@/data/queries";
import { useAuth } from "@/lib/auth";
import { Screen } from "@/ui";

const PATHS = { body: "/body", today: "/", target: "/body/target", add: "/body/add", train: "/train" } as const;

/** Six weeks of readings, a little down each week, as a home scale gives them. */
function sample(today: string, youth: boolean): BodyEntry[] {
  const out: BodyEntry[] = [];
  for (let back = 42; back >= 0; back -= 2) {
    const wobble = [0.4, -0.3, 0.2, -0.1, 0.5, -0.4][back % 6]!;
    const date = previousDay(today, back);
    out.push({ date, source: "manual", weightKg: Math.round((82 - ((42 - back) / 7) * 0.45 + wobble) * 10) / 10 });
    if (back % 6 === 0) out.push({ date, source: "manual", musclePct: 38 + (42 - back) / 42, ...(youth ? {} : { bodyFatPct: Math.round((22 - (42 - back) / 21) * 10) / 10, waistCm: 88 - (42 - back) / 14 }) });
  }
  return out;
}

export default function BodyPreview() {
  const uid = useAuth().session?.user.id ?? null;
  const client = useQueryClient();
  const profile = useProfile();
  const params = useLocalSearchParams<{ view?: keyof typeof PATHS; age?: string }>();
  const youth = params.age !== undefined && Number(params.age) < 18;

  useEffect(() => {
    if (!__DEV__ || !uid || !profile.data) return;
    const today = localDateKey();
    client.setQueryData(bodyKeys.entries(uid), sample(today, youth));
    client.setQueryData(bodyKeys.checkIns(uid), []);
    client.setQueryData(bodyKeys.changes(uid), []);
    client.setQueryData(bodyKeys.intake(uid), Array.from({ length: 14 }, (_, i) => ({ date: previousDay(today, i + 1), kcal: 2150 + (i % 3) * 60 })));
    client.setQueryData(queryKeys.profile(uid), {
      ...profile.data,
      goal: youth ? "build" : "lose",
      sex: "male",
      height_cm: 180,
      ...(youth ? { date_of_birth: `${new Date().getFullYear() - 16}-03-01`, target_weight_kg: null, target_date: null } : { target_weight_kg: 78, target_date: previousDay(today, -16 * 7) }),
    });
    router.replace(PATHS[params.view ?? "body"]);
  }, [uid, profile.data, client, youth, params.view]);

  if (!__DEV__) return <Redirect href="/" />;
  return <Screen>{null}</Screen>;
}
