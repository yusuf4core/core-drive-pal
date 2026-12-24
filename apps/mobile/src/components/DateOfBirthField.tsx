import { t as tx } from "@/lib/i18n";
import { TextInput, View } from "react-native";
import { BODY_MAX_FONT_SCALE, fonts, radius, space, Text, useColours } from "@/ui";

type Value = { day: string; month: string; year: string };
type Props = { value: Value; onChange: (update: (prev: Value) => Value) => void; error?: string | null; label?: string; hint?: string };

const parts = [
  { key: "day", get label() { return tx("screens:components.dateOfBirthField.day"); }, placeholder: "DD", maxLength: 2, flex: 1 },
  { key: "month", get label() { return tx("screens:components.dateOfBirthField.month"); }, placeholder: "MM", maxLength: 2, flex: 1 },
  { key: "year", get label() { return tx("screens:components.dateOfBirthField.year"); }, placeholder: "YYYY", maxLength: 4, flex: 1.5 },
] as const;

/** A date as three number fields, in UK order. */
export function DateOfBirthField({ value, onChange, error, label = tx("screens:dateOfBirth.label"), hint = tx("screens:dateOfBirth.hint") }: Props) {
  const c = useColours();
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="label">{label}</Text>
      <View style={{ flexDirection: "row", gap: space.sm }}>
        {parts.map((p) => (
          <TextInput
            key={p.key}
            accessibilityLabel={`${label}, ${p.label.toLowerCase()}`}
            value={value[p.key]}
            onChangeText={(t) => onChange((prev) => ({ ...prev, [p.key]: t.replace(/\D/g, "") }))}
            placeholder={p.placeholder}
            placeholderTextColor={c.textMuted}
            keyboardType="number-pad"
            returnKeyType="done"
            maxLength={p.maxLength}
            // Four digits have to fit the year box at every text size.
            maxFontSizeMultiplier={BODY_MAX_FONT_SCALE}
            style={{ flex: p.flex, minHeight: 52, borderRadius: radius.inner, borderWidth: 1, borderColor: error ? c.danger : c.borderStrong, backgroundColor: c.inputBg, color: c.text, paddingHorizontal: space.xs, fontFamily: fonts.body, fontSize: 16, textAlign: "center" }}
          />
        ))}
      </View>
      {error ? <Text variant="caption" tone="danger">{error}</Text> : <Text variant="caption" tone="muted">{hint}</Text>}
    </View>
  );
}
