import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { router } from "expo-router";
import { NativeTabs } from "expo-router/native-tabs";
import { Plus } from "lucide-react-native";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColours } from "@/ui";
import { crumbTabPress } from "@/lib/breadcrumbs";

const BRAND = "#5802ae";

export default function TabsLayout() {
  const c = useColours();

  return (
    <>
      <NativeTabs tintColor={c.accentText} minimizeBehavior="never" screenListeners={({ route }) => ({ tabPress: () => crumbTabPress(route.name) })}>
        <NativeTabs.Trigger name="(today)">
          <NativeTabs.Trigger.Icon sf={{ default: "house", selected: "house.fill" }} md="home" />
          <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="fuel">
          <NativeTabs.Trigger.Icon sf="fork.knife" md="restaurant" />
          <NativeTabs.Trigger.Label>Fuel</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="train">
          <NativeTabs.Trigger.Icon sf="dumbbell" md="fitness_center" />
          <NativeTabs.Trigger.Label>Train</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="squad">
          <NativeTabs.Trigger.Icon sf={{ default: "person.3", selected: "person.3.fill" }} md="group" />
          <NativeTabs.Trigger.Label>Squad</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      </NativeTabs>
      <LogButton onPress={() => router.push("/log")} />
    </>
  );
}

const SIZE = 56;

// Native Tabs only separates the search tab, which carries a system Search title. So + Log is its
// own circular button that floats just above the bar on the trailing side, in Liquid Glass where
// the system has it and as a solid brand circle elsewhere.
function LogButton({ onPress }: { onPress: () => void }) {
  const insets = useSafeAreaInsets();
  const c = useColours();
  const glass = isLiquidGlassAvailable();
  const bottom = insets.bottom + (Platform.OS === "ios" ? (glass ? 62 : 58) : 88);
  const icon = <Plus size={28} color={glass ? c.accentText : "#ffffff"} strokeWidth={2.5} />;
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { justifyContent: "flex-end", alignItems: "flex-end" }]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="Log"
        accessibilityHint="Log food, water, sleep or a workout"
        hitSlop={8}
        style={({ pressed }) => [{ marginRight: 16, marginBottom: bottom, borderRadius: SIZE / 2 }, pressed && { transform: [{ scale: 0.94 }] }]}
      >
        {glass ? (
          <GlassView glassEffectStyle="regular" isInteractive style={styles.circle}>
            {icon}
          </GlassView>
        ) : (
          <View style={[styles.circle, styles.solid]}>{icon}</View>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  solid: { backgroundColor: BRAND, shadowColor: BRAND, shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } },
});
