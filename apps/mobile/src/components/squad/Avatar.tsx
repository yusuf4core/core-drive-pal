import { initialOf } from "@4core/core/squad";
import { Image } from "expo-image";
import { View } from "react-native";
import { useLinks } from "@/data/squad";
import { radius, Text, useColours } from "@/ui";

/** A member's photo, or their first initial until they have an approved one. */
export function Avatar({ name, path, size = 44 }: { name: string | null; path: string | null; size?: number }) {
  const c = useColours();
  const links = useLinks("avatars", path ? [path] : []);
  const uri = path ? links[path] : undefined;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, borderRadius: radius.pill, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
      {uri && path ? <Image source={{ uri, cacheKey: path }} style={{ width: size, height: size }} contentFit="cover" /> : <Text variant="subheading" tone="accent" maxFontSizeMultiplier={1.2} style={{ fontSize: size * 0.4, lineHeight: size * 0.5 }}>{initialOf(name)}</Text>}
    </View>
  );
}
