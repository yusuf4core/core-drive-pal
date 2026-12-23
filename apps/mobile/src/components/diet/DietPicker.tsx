// The Diet picker (X10 stage 1, behind FEATURES.dietSetting): five choices, a mark on the saved one, saved on the tap.
// It only renders and dispatches. The choices, words and “Not set” rule are packages/core/src/diet.ts; what saving
// does is up to the caller (the real screen saves to the account, the preview keeps it in memory), so the same view is
// shown in both. A failed save puts the old choice back and says so under the list.
import { t } from "@/lib/i18n";
import { dietChoices, dietFooter, shouldSaveDiet } from "@4core/core/diet";
import type { DietType } from "@4core/core/goals";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { haptic } from "@/lib/haptics";
import { ListGroup, ListRow, space, Text, useAnnounce } from "@/ui";

type Props = {
  /** The saved value as the account has it: null until the member chooses. */
  value: string | null;
  /** Saves the choice. Throws if it could not. */
  onSave: (diet: DietType) => Promise<void>;
};

export function DietPicker({ value, onSave }: Props) {
  // What the list shows: the tap at once, then the saved value (or the old one back if the save failed).
  const [shown, setShown] = useState<string | null>(value);
  const [failed, setFailed] = useState(0);
  useEffect(() => setShown(value), [value]);
  const error = failed > 0 ? t("diet:couldNotSave") : null;
  const { region } = useAnnounce(error, { attempt: failed });

  const pick = async (next: DietType) => {
    if (!shouldSaveDiet(shown, next)) return;
    const before = shown;
    haptic.selection();
    setShown(next);
    setFailed(0);
    try {
      await onSave(next);
    } catch {
      setShown(before);
      setFailed((n) => n + 1);
    }
  };

  const footer = dietFooter(shown);
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="body" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("diet:reason")}</Text>
      <ListGroup>
        {dietChoices().map((d) => (
          <ListRow key={d.id} label={d.label} detail={d.detail} selected={shown === d.id} onPress={() => void pick(d.id)} />
        ))}
      </ListGroup>
      {error ? <Text variant="caption" tone="danger" style={{ paddingHorizontal: space.xs }}>{error}</Text> : null}
      {footer ? <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{footer}</Text> : null}
      {region}
    </View>
  );
}
