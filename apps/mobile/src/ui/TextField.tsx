import type { ComponentProps } from "react";
import { TextInput, View } from "react-native";
import { Text } from "./Text";
import { useColours } from "./theme";
import { fonts, radius, space } from "./tokens";

type Props = ComponentProps<typeof TextInput> & { label: string; hint?: string; error?: string | null };

export function TextField({ label, hint, error, style, ...rest }: Props) {
  const c = useColours();
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="label">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.textMuted}
        maxFontSizeMultiplier={2}
        style={[
          { minHeight: 52, borderRadius: radius.inner, borderWidth: 1, borderColor: error ? c.danger : c.borderStrong, backgroundColor: c.inputBg, color: c.text, paddingHorizontal: space.lg, fontFamily: fonts.body, fontSize: 16 },
          style,
        ]}
        {...rest}
      />
      {error ? <Text variant="caption" tone="danger">{error}</Text> : hint ? <Text variant="caption" tone="muted">{hint}</Text> : null}
    </View>
  );
}
