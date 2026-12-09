import { TextInput, View } from "react-native";
import { fonts, radius, space, Text, useColours } from "@/ui";

type Value = { day: string; month: string; year: string };
type Props = { value: Value; onChange: (value: Value) => void; error?: string | null };

const parts = [
  { key: "day", label: "Day", placeholder: "DD", maxLength: 2, flex: 1 },
  { key: "month", label: "Month", placeholder: "MM", maxLength: 2, flex: 1 },
  { key: "year", label: "Year", placeholder: "YYYY", maxLength: 4, flex: 1.5 },
] as const;

/** Day, month and year as three number fields, in UK order. */
export function DateOfBirthField({ value, onChange, error }: Props) {
  const c = useColours();
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="label">Date of birth</Text>
      <View style={{ flexDirection: "row", gap: space.sm }}>
        {parts.map((p) => (
          <TextInput
            key={p.key}
            accessibilityLabel={`Date of birth, ${p.label.toLowerCase()}`}
            value={value[p.key]}
            onChangeText={(t) => onChange({ ...value, [p.key]: t.replace(/\D/g, "") })}
            placeholder={p.placeholder}
            placeholderTextColor={c.textMuted}
            keyboardType="number-pad"
            maxLength={p.maxLength}
            textContentType={p.key === "day" ? "birthdateDay" : p.key === "month" ? "birthdateMonth" : "birthdateYear"}
            style={{ flex: p.flex, minHeight: 52, borderRadius: radius.inner, borderWidth: 1, borderColor: error ? c.danger : c.borderStrong, backgroundColor: c.inputBg, color: c.text, paddingHorizontal: space.lg, fontFamily: fonts.body, fontSize: 16, textAlign: "center" }}
          />
        ))}
      </View>
      {error ? <Text variant="caption" tone="danger">{error}</Text> : <Text variant="caption" tone="muted">4Core is for ages 16 and up.</Text>}
    </View>
  );
}
