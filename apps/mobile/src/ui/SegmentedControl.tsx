import { useState } from "react";
import { I18nManager, Pressable, View, type ViewStyle } from "react-native";
import Animated, { type CSSStyle } from "react-native-reanimated";
import { haptic } from "@/lib/haptics";
import { useReduceMotion } from "@/lib/motion";
import { duration, EASE_OUT_CSS } from "./motion";
import { radioRole, tabListRole, tabRole } from "./roles";
import { Text } from "./Text";
import { segmentPill } from "./segment-pill";
import { useIncreaseContrast } from "./system-settings";
import { useColours, useScheme } from "./theme";
import { radius, space, touch } from "./tokens";

type Props<T extends string> = {
  options: Array<{ value: T; label: string }>;
  value: T | null;
  onChange: (value: T) => void;
  /**
   * "tabs" when the control switches what the screen shows (Squad, Train, progress); "choice" when it answers a
   * question or sets a value (sex, units, story or post). Screen readers say “tab, 1 of 3” or “selected” (ui/roles.ts).
   */
  role?: "tabs" | "choice";
  /** The question a choice answers, read before the options. Pass the visible label above the control. */
  accessibilityLabel?: string;
};

/**
 * Segments with one selection pill that slides to the chosen segment (180 ms, on the UI thread). With Reduce Motion
 * the pill moves at once. A selection tick on each change. A choice’s pill uses the selected-chip tokens (accentSoft,
 * an accentMark edge and accentText), so the chosen value stands out in dark mode too; tabs keep the plain surface in
 * light and a lighter grey in dark (segment-pill.ts).
 */
export function SegmentedControl<T extends string>({ options, value, onChange, role = "tabs", accessibilityLabel }: Props<T>) {
  const c = useColours();
  const still = useReduceMotion();
  const [width, setWidth] = useState(0);
  const gap = space.xs;
  const pad = space.xs;
  const count = options.length;
  const index = options.findIndex((o) => o.value === value);
  const segment = width > 0 ? (width - pad * 2 - gap * (count - 1)) / count : 0;
  const choice = role === "choice";
  // A lighter pill in dark, so the chosen tab stands out from the track (segment-pill.ts).
  const { pill, chosenText } = segmentPill(c, useScheme(), choice, useIncreaseContrast());
  return (
    <View
      accessibilityRole={choice ? "radiogroup" : tabListRole()}
      accessibilityLabel={accessibilityLabel}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{
        flexDirection: "row",
        gap,
        padding: pad,
        backgroundColor: c.surface2,
        borderRadius: radius.inner,
      }}
    >
      {index >= 0 && segment > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={
            {
              position: "absolute",
              top: pad,
              bottom: pad,
              start: pad,
              width: segment,
              borderRadius: radius.pill,
              ...pill,
              // translateX does not follow the layout direction: right to left, the highlight moves the other way.
              transform: [{ translateX: (I18nManager.isRTL ? -1 : 1) * index * (segment + gap) }],
              transitionProperty: "transform",
              transitionDuration: still ? 0 : duration.small,
              transitionTimingFunction: EASE_OUT_CSS,
            } as CSSStyle<ViewStyle>
          }
        />
      ) : null}
      {options.map((o, i) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              if (!selected) haptic.selection();
              onChange(o.value);
            }}
            // Tabs read as “tab, 1 of 3”, a choice as selected or not (ui/roles.ts).
            {...(choice ? radioRole(selected) : tabRole(selected))}
            style={{
              flex: 1,
              minHeight: touch - space.sm,
              borderRadius: radius.pill,
              alignItems: "center",
              justifyContent: "center",
              // Until the control is measured, the chosen segment draws its own pill.
              ...(selected && segment === 0 && i === index ? pill : { backgroundColor: "transparent" }),
            }}
          >
            {/* One line at every text size: a long label shrinks to fit rather than breaking mid-word. */}
            <Text
              variant="label"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
              maxFontSizeMultiplier={1.6}
              style={{ color: selected ? chosenText : c.textMuted, paddingHorizontal: space.xxs }}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
