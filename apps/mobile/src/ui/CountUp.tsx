import { useEffect, useRef } from "react";
import { StyleSheet, TextInput, View, type TextStyle } from "react-native";
import Animated, { useAnimatedProps, useSharedValue, withTiming } from "react-native-reanimated";
import { useReduceMotion } from "@/lib/motion";
import { ease } from "./motion";
import { safeLineHeight } from "./line-height";
import { useColours } from "./theme";
import { BODY_MAX_FONT_SCALE, type as typeScale, type TypeVariant } from "./tokens";

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

export type CountFormat = "integer" | "percent" | "grouped";

/** Runs on the UI thread every frame, so no toLocaleString: thousands get a comma by hand, as en-GB does. */
export function formatCount(n: number, format: CountFormat): string {
  "worklet";
  const whole = Math.round(n);
  if (format === "percent") return `${whole}%`;
  if (format === "integer") return String(whole);
  const sign = whole < 0 ? "-" : "";
  const digits = String(Math.abs(whole));
  let out = "";
  for (let i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 === 0) out += ",";
    out += digits[i];
  }
  return sign + out;
}

type Props = {
  value: number;
  format?: CountFormat;
  variant?: TypeVariant;
  tone?: "default" | "muted" | "accent";
  style?: TextStyle;
  /** How long the first count from zero takes: match it to whatever fills alongside, such as a ring. */
  firstMs?: number;
  maxFontSizeMultiplier?: number;
  /** False when the caller has already sized it for the text size, as inside a ring. */
  allowFontScaling?: boolean;
};

/**
 * A number that counts to its value on the UI thread: from zero when it first shows, then from the old value on
 * each change. Screen readers hear only the final value. With Reduce Motion it just shows the value.
 */
export function CountUp({
  value,
  format = "integer",
  variant = "data",
  tone = "default",
  style,
  firstMs = 900,
  maxFontSizeMultiplier = BODY_MAX_FONT_SCALE,
  allowFontScaling = true,
}: Props) {
  const c = useColours();
  const still = useReduceMotion();
  const shown = useSharedValue(still ? value : 0);
  const first = useRef(true);

  useEffect(() => {
    const ms = first.current ? firstMs : 400;
    first.current = false;
    shown.set(still ? value : withTiming(value, { duration: ms, easing: ease.out }));
  }, [value, still, firstMs, shown]);

  const animatedProps = useAnimatedProps(() => {
    const text = formatCount(shown.get(), format);
    return { text, defaultValue: text } as never;
  });

  const color = { default: c.text, muted: c.textMuted, accent: c.accentText }[tone];
  const flat = StyleSheet.flatten([typeScale[variant], { color }, style]) ?? {};
  const lineHeight = safeLineHeight(flat.fontFamily, flat.fontSize, flat.lineHeight);
  const final = formatCount(value, format);
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={final}>
      <AnimatedTextInput
        editable={false}
        pointerEvents="none"
        underlineColorAndroid="transparent"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        maxFontSizeMultiplier={maxFontSizeMultiplier}
        allowFontScaling={allowFontScaling}
        defaultValue={final}
        animatedProps={animatedProps}
        style={{ ...flat, lineHeight, padding: 0, margin: 0, includeFontPadding: false }}
      />
    </View>
  );
}
