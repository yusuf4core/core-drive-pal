// One collection from Fuel or Train (behind FEATURES.collections). A tap goes where that item already goes: a food
// to its log screen (nothing is added until Save), an exercise to its page in the library, the ready session to the
// session screen (nothing starts until Start). What is listed is packages/core/src/collections.ts.
import { collectionPage, type CollectionItem } from "@4core/core/collections";
import { localDateKey } from "@4core/core/data";
import { draftFromFood, slotForHour } from "@4core/core/fuel";
import { ageOn } from "@4core/core/game-replay";
import { Redirect, router, Stack, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CollectionView } from "@/components/collections/CollectionViews";
import { useProfile } from "@/data/queries";
import { dismissCollectionsHint, useCollectionsHint } from "@/lib/collections-hint";
import { FEATURES } from "@/lib/features";
import { useLive } from "@/lib/live-workout";
import { openConfirm } from "@/lib/log-draft";
import { useFormat } from "@/lib/units";
import { space, useColours } from "@/ui";

export default function CollectionScreen() {
  // The flag first, before any read: with it off the route goes home and nothing loads.
  if (!FEATURES.collections) return <Redirect href="/" />;
  return <CollectionList />;
}

function CollectionList() {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const profile = useProfile();
  const fmt = useFormat();
  const hint = useCollectionsHint();
  const live = useLive();
  const age = profile.data ? ageOn(profile.data.date_of_birth, Date.now()) : null;
  const liveDayId = live?.dayId ?? null;
  const page = useMemo(() => (profile.isPending ? null : collectionPage(id, { age, hidden: fmt.hidden, energy: fmt.units.energy, liveDayId })), [id, age, fmt.hidden, fmt.units.energy, profile.isPending, liveDayId]);
  const area = page?.state === "ready" ? page.area : from === "fuel" ? "fuel" : "train";
  const open = (item: CollectionItem) => {
    // Opening anything counts as having read the hint.
    if (hint) dismissCollectionsHint();
    const meal = page?.state === "ready" && page.meal ? page.meal : slotForHour(new Date().getHours());
    if (item.kind === "food") openConfirm({ drafts: [draftFromFood(item.food, "search", { shared: true })], meal, date: localDateKey() });
    // The move's page shows only the back arrow, not "Exercises": back comes here.
    else if (item.kind === "exercise") router.push({ pathname: "/library/[id]", params: { id: item.exerciseId, from: "collection" } });
    else router.push({ pathname: "/session/[dayId]", params: { dayId: item.dayId } });
  };

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl + insets.bottom }}>
      <Stack.Screen options={{ title: page?.state === "ready" ? page.title : "" }} />
      <CollectionView
        page={page}
        area={area}
        hint={hint}
        onDismissHint={dismissCollectionsHint}
        onOpen={open}
        onEmptyAction={() => (area === "fuel" ? router.replace("/log/food") : router.replace("/library"))}
      />
    </ScrollView>
  );
}
