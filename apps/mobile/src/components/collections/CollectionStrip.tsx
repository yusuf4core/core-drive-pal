// The collections strip on Fuel and Train, behind FEATURES.collections. It reads the member's age (the under-18
// rules), Hide numbers and whether a session is planned today, asks core which collections to show, and opens one.
import { visibleCollections, type CollectionArea } from "@4core/core/collections";
import { ageOn } from "@4core/core/game-replay";
import { isTrainingDay } from "@4core/core/next-up";
import { router } from "expo-router";
import { useMemo } from "react";
import { useActivePlan, useProfile, useWeekWorkouts } from "@/data/queries";
import { FEATURES } from "@/lib/features";
import { useWeekSetting } from "@/lib/prefs";
import { useFormat } from "@/lib/units";
import { CollectionStripLoading, CollectionStripView } from "./CollectionViews";

export function CollectionStrip({ area }: { area: CollectionArea }) {
  if (!FEATURES.collections) return null;
  return <Strip area={area} />;
}

function Strip({ area }: { area: CollectionArea }) {
  const profile = useProfile();
  const plan = useActivePlan();
  const week = useWeekWorkouts();
  const weekSetting = useWeekSetting();
  const { hidden } = useFormat();
  const age = profile.data ? ageOn(profile.data.date_of_birth, Date.now()) : null;
  const trainingToday = plan.data ? isTrainingDay(plan.data.programme, new Date(), week.data ?? [], weekSetting) : false;
  const cards = useMemo(() => visibleCollections({ area, age, trainingToday, hidden }), [area, age, trainingToday, hidden]);
  if (profile.isPending) return <CollectionStripLoading />;
  return <CollectionStripView cards={cards} onOpen={(id) => router.push({ pathname: "/collections/[id]", params: { id, from: area } })} />;
}
