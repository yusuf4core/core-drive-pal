import type { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "./Text";
import { space } from "./tokens";

type Props = { title: string; subtitle?: string; left?: ReactNode; right?: ReactNode };

export function Header({ title, subtitle, left, right }: Props) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.md }}>
      {left}
      <View style={{ flex: 1, minWidth: 0 }}>
        {subtitle ? <Text variant="label" tone="muted" numberOfLines={2}>{subtitle}</Text> : null}
        <Text variant="title" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} accessibilityRole="header">{title}</Text>
      </View>
      {right}
    </View>
  );
}
