// The Diet picker (X10 stage 1, behind FEATURES.dietSetting): five choices, a mark on the chosen one, saved on the tap.
// It only renders and dispatches. The choices, words and save rules are packages/core/src/diet.ts (dietSaveStep: one
// save at a time, the latest tap counts, a failure falls back to what the server last confirmed). What saving does is
// up to the caller (the real screen saves to the account, the preview keeps it in memory), so the same view shows in
// both. A failed save shows on the row that was tapped, so it is in view whichever row it was, at any text size.
import { dietChoices, dietFooter, dietIdeasHint, dietNotListedLine, dietNotSaved, dietSaveStart, dietSaveStep } from "@4core/core/diet";
import type { DietType } from "@4core/core/goals";
import { useEffect, useReducer } from "react";
import { View } from "react-native";
import { t } from "@/lib/i18n";
import { haptic } from "@/lib/haptics";
import { ListGroup, ListRow, space, Text, useAnnounce } from "@/ui";

type Props = {
  /** The saved value as the account has it: null until the member chooses. */
  value: string | null;
  /** Their answer to How your body responds: ideas only show once it is answered. */
  response: string | null;
  /** Saves the choice and resolves with what the account holds afterwards. Throws if it could not save. */
  onSave: (diet: DietType) => Promise<string | null>;
};

export function DietPicker({ value, response, onSave }: Props) {
  const [s, dispatch] = useReducer(dietSaveStep, value, dietSaveStart);
  useEffect(() => dispatch({ type: "loaded", diet: value }), [value]);

  // Sends each save the rules start, once, and answers it by its number.
  useEffect(() => {
    if (s.inFlight === null) return;
    const request = s.sent;
    onSave(s.inFlight).then(
      (held) => dispatch({ type: "saved", request, diet: held }),
      () => dispatch({ type: "failed", request }),
    );
    // Only a new request number starts a save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.sent]);

  const failed = s.failedDiet ? dietNotSaved(s.failedDiet) : null;
  const { region } = useAnnounce(failed?.announce ?? null, { attempt: s.failures });
  const hint = dietIdeasHint(response);
  const footer = dietFooter(s.shown);

  return (
    <View style={{ gap: space.sm }}>
      <View style={{ gap: space.xs, paddingHorizontal: space.xs }}>
        <Text variant="body" tone="muted">{t("diet:reason")}</Text>
        {hint ? <Text variant="body" tone="muted">{hint}</Text> : null}
      </View>
      <ListGroup>
        {dietChoices().map((d) => {
          const rowFailed = failed && s.failedDiet === d.id ? failed : null;
          return (
            <ListRow
              key={d.id}
              label={d.label}
              detail={d.detail}
              error={rowFailed?.line}
              accessibilityLabel={rowFailed?.label}
              selected={s.shown === d.id}
              onPress={() => {
                if (d.id !== s.shown) haptic.selection();
                dispatch({ type: "tap", diet: d.id });
              }}
            />
          );
        })}
      </ListGroup>
      <View style={{ gap: space.xs, paddingHorizontal: space.xs }}>
        {footer ? <Text variant="caption" tone="muted">{footer}</Text> : null}
        <Text variant="caption" tone="muted">{dietNotListedLine()}</Text>
      </View>
      {region}
    </View>
  );
}
