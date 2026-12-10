import { router, Stack } from "expo-router";
import { ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LibraryList } from "@/components/train/LibraryList";
import { Button, space, useColours } from "@/ui";

/** The exercise library: search and filter every exercise, yours first. */
export default function LibraryScreen() {
  const c = useColours();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl + insets.bottom }}>
      <Stack.Screen options={{ title: "Exercises" }} />
      <Button label="Create an exercise" variant="secondary" onPress={() => router.push("/library/new")} />
      <LibraryList onPick={(ex) => router.push({ pathname: "/library/[id]", params: { id: ex.id } })} />
    </ScrollView>
  );
}
