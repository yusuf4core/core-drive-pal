// “Know your best lifts?”: a weight and reps for each of the main lifts. Used in onboarding and in Progress.
// Rules and checks are in packages/core (knownLiftsFromForm).
import { KNOWN_LIFT_HINT, ONBOARDING_LIFTS, type KnownLiftForm } from "@4core/core/muscle-map";
import { LIFT_LABELS, type StandardLift } from "@4core/core/strength-standards";
import { View } from "react-native";
import { space, Text, TextField } from "@/ui";

export function BestLiftsForm({ value, onChange, errors = {} }: { value: KnownLiftForm; onChange: (next: KnownLiftForm) => void; errors?: Partial<Record<StandardLift, string>> }) {
  const set = (lift: StandardLift, field: "weight" | "reps", text: string) => {
    const row = value[lift] ?? { weight: "", reps: "" };
    const clean = field === "weight" ? text.replace(",", ".").replace(/[^\d.]/g, "") : text.replace(/\D/g, "");
    onChange({ ...value, [lift]: { ...row, [field]: clean } });
  };
  return (
    <View style={{ gap: space.lg }}>
      {ONBOARDING_LIFTS.map((lift) => (
        <View key={lift} style={{ gap: space.xs }}>
          <Text variant="subheading">{LIFT_LABELS[lift]}</Text>
          {KNOWN_LIFT_HINT[lift] ? <Text variant="caption" tone="muted">{KNOWN_LIFT_HINT[lift]}</Text> : null}
          <View style={{ flexDirection: "row", gap: space.sm }}>
            <View style={{ flex: 3 }}>
              <TextField label="Weight (kg)" accessibilityLabel={`${LIFT_LABELS[lift]}, weight in kilograms`} value={value[lift]?.weight ?? ""} onChangeText={(t) => set(lift, "weight", t)} keyboardType="decimal-pad" placeholder="kg" maxLength={6} error={errors[lift]} />
            </View>
            <View style={{ flex: 2 }}>
              <TextField label="Reps" accessibilityLabel={`${LIFT_LABELS[lift]}, reps`} value={value[lift]?.reps ?? ""} onChangeText={(t) => set(lift, "reps", t)} keyboardType="number-pad" placeholder="1 to 12" maxLength={2} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}
