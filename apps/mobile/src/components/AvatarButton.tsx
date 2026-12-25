import { t } from "@/lib/i18n";
import { Pressable } from "react-native";
import { useProfile } from "@/data/queries";
import { useOnePush } from "@/lib/use-one-push";
import { radius, Text, useColours } from "@/ui";

/** The header avatar. Opens Profile once: a second tap while Profile slides in is ignored. */
export function AvatarButton() {
  const c = useColours();
  const go = useOnePush();
  const { data: profile } = useProfile();
  const initial = (profile?.first_name ?? "").trim().charAt(0).toUpperCase() || "4";
  return (
    <Pressable
      onPress={() => go("/profile")}
      accessibilityRole="button"
      accessibilityLabel={t("screens:components.avatarButton.profile")}
      hitSlop={2}
      style={({ pressed }) => [{ width: 44, height: 44, borderRadius: radius.pill, backgroundColor: c.accent, alignItems: "center", justifyContent: "center" }, pressed && { opacity: 0.8 }]}
    >
      <Text variant="subheading" maxFontSizeMultiplier={1.2} style={{ color: c.onAccent }}>{initial}</Text>
    </Pressable>
  );
}
