import { t } from "@/lib/i18n";
import { router, Stack } from "expo-router";
import { useState } from "react";
import { ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LibraryList } from "@/components/train/LibraryList";
import { onNearEnd } from "@/lib/paging";
import { Button, space, useColours } from "@/ui";

/** The exercise library: search and filter every exercise, yours first. */
export default function LibraryScreen() {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const [more, setMore] = useState(0);
  return (
    <ScrollView onScroll={onNearEnd(() => setMore((n) => n + 1))} scrollEventThrottle={200} style={{ backgroundColor: c.bg }} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl + insets.bottom }}>
      <Stack.Screen options={{ title: t("screens:library.index.exercises") }} />
      <Button label={t("screens:library.index.createAnExercise")} variant="secondary" onPress={() => router.push("/library/new")} />
      <LibraryList more={more} onPick={(ex) => router.push({ pathname: "/library/[id]", params: { id: ex.id } })} />
    </ScrollView>
  );
}
