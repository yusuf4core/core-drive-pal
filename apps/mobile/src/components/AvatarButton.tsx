import { router } from "expo-router";
import { Pressable } from "react-native";
import { useProfile } from "@/data/queries";
import { radius, Text, useColours } from "@/ui";

/** The header avatar. Opens Profile. */
export function AvatarButton() {
  const c = useColours();
  const { data: profile } = useProfile();
  const initial = (profile?.first_name ?? "").trim().charAt(0).toUpperCase() || "4";
  return (
    <Pressable
      onPress={() => router.push("/profile")}
      accessibilityRole="button"
      accessibilityLabel="Profile"
      hitSlop={2}
      style={({ pressed }) => [{ width: 44, height: 44, borderRadius: radius.pill, backgroundColor: c.accent, alignItems: "center", justifyContent: "center" }, pressed && { opacity: 0.8 }]}
    >
      <Text variant="subheading" maxFontSizeMultiplier={1.2} style={{ color: c.onAccent }}>{initial}</Text>
    </Pressable>
  );
}
