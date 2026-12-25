import { MessageCircleQuestionMark } from "lucide-react-native";
import { Pressable } from "react-native";
import { useAiGate } from "@/data/coach";
import { t } from "@/lib/i18n";
import { useOnePress } from "@/lib/use-one-push";
import { radius, useColours } from "@/ui";

/**
 * The round coach button at the start of the Today, Fuel, Train and Squad headers. Asks for consent the first time.
 * A question in a speech bubble says what it does (ask the coach), not a stock AI sparkle; text colour, like the other
 * header buttons. Only while its tab is in front: a tap that lands here while another screen slides in over the tab
 * (aimed at that screen's Back) must never open the consent sheet.
 */
export function CoachButton() {
  const c = useColours();
  const open = useAiGate();
  const once = useOnePress();
  return (
    <Pressable
      testID="coach-button"
      onPress={() => once(() => open("/coach"))}
      accessibilityRole="button"
      accessibilityLabel={t("coach:screen.open")}
      accessibilityHint={t("coach:screen.openHint")}
      hitSlop={2}
      style={({ pressed }) => [{ width: 44, height: 44, borderRadius: radius.pill, backgroundColor: c.surface2, alignItems: "center", justifyContent: "center" }, pressed && { opacity: 0.7 }]}
    >
      <MessageCircleQuestionMark size={20} color={c.text} />
    </Pressable>
  );
}
