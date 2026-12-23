// The Diet picker (X10 stage 1, behind FEATURES.dietSetting): five choices, a mark on the chosen one, saved on the tap.
// It only renders and dispatches. The choices, words and save rules are packages/core/src/diet.ts (dietSaveStep: one
// save at a time, the latest tap counts, a failure falls back to what the server last confirmed). What saving does is
// up to the caller (the real screen saves to the account, the preview keeps it in memory), so the same view shows in
// both. The error sits above the list, so it is in view even at the largest text size on a small phone.
import { t } from "@/lib/i18n";
import { dietChoices, dietFooter, dietIdeasHint, dietNotListedLine, dietSaveStart, dietSaveStep } from "@4core/core/diet";
import type { DietType } from "@4core/core/goals";
import { useEffect, useReducer } from "react";
import { View } from "react-native";
import { haptic } from "@/lib/haptics";
import { ListGroup, ListRow, space, Text, useAnnounce } from "@/ui";

type Props = {
  /** The saved value as the account has it: null until the member chooses. */
  value: string | null;
  /** Their answer to How your body responds: ideas only show once it is answered. */
  response: string | null;
  /** Saves the choice. Throws if it could not. */
  onSave: (diet: DietType) => Promise<void>;
};

export function DietPicker({ value, response, onSave }: Props) {
  const [s, dispatch] = useReducer(dietSaveStep, value, dietSaveStart);
  useEffect(() => dispatch({ type: "loaded", diet: value }), [value]);

  // Sends each save the rules start, once, and answers it by its number.
  useEffect(() => {
    if (s.inFlight === null) return;
    const request = s.sent;
    const diet = s.inFlight;
    onSave(diet).then(
      () => dispatch({ type: "saved", request, diet }),
      () => dispatch({ type: "failed", request }),
    );
    // Only a new request number starts a save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.sent]);

  const error = s.error ? t("diet:couldNotSave") : null;
  const { region } = useAnnounce(error, { attempt: s.failures });
  const hint = dietIdeasHint(response);
  const footer = dietFooter(s.shown);

  return (
    <View style={{ gap: space.sm }}>
      <View style={{ gap: space.xs, paddingHorizontal: space.xs }}>
        <Text variant="body" tone="muted">{t("diet:reason")}</Text>
        {hint ? <Text variant="body" tone="muted">{hint}</Text> : null}
        {error ? <Text variant="body" tone="danger">{error}</Text> : null}
      </View>
      <ListGroup>
        {dietChoices().map((d) => (
          <ListRow
            key={d.id}
            label={d.label}
            detail={d.detail}
            selected={s.shown === d.id}
            onPress={() => {
              if (d.id === s.shown) return;
              haptic.selection();
              dispatch({ type: "tap", diet: d.id });
            }}
          />
        ))}
      </ListGroup>
      <View style={{ gap: space.xs, paddingHorizontal: space.xs }}>
        {footer ? <Text variant="caption" tone="muted">{footer}</Text> : null}
        <Text variant="caption" tone="muted">{dietNotListedLine()}</Text>
      </View>
      {region}
    </View>
  );
}
