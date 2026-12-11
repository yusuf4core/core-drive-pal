import { Pressable, View } from "react-native";
import { Text } from "./Text";
import { useColours } from "./theme";
import { radius, space, touch } from "./tokens";

type Props<T extends string> = { options: Array<{ value: T; label: string }>; value: T | null; onChange: (value: T) => void };

export function SegmentedControl<T extends string>({ options, value, onChange }: Props<T>) {
  const c = useColours();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", gap: space.xs, padding: space.xs, backgroundColor: c.surface2, borderRadius: radius.inner }}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={{ flex: 1, minHeight: touch - space.sm, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: selected ? c.surface : "transparent" }}
          >
            {/* One line at every text size: a long label shrinks to fit rather than breaking mid-word. */}
            <Text variant="label" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={1.6} style={{ color: selected ? c.text : c.textMuted, paddingHorizontal: space.xxs }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
