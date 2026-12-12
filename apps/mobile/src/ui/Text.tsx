import { Text as RNText, StyleSheet, type TextProps } from "react-native";
import { safeLineHeight } from "./line-height";
import { useColours } from "./theme";
import { type as typeScale, type TypeVariant } from "./tokens";

type Props = TextProps & { variant?: TypeVariant; tone?: "default" | "muted" | "accent" | "danger" | "onAccent"; align?: "left" | "center" | "right" };

// Text follows the system text size. At the largest accessibility sizes, body text stops at twice
// its size and headings at one and a half times, so a line still holds a few words.
const LARGE_VARIANTS: ReadonlySet<TypeVariant> = new Set(["display", "title", "heading"]);
// Headings VoiceOver can jump between with the rotor. Inside a button or a card that reads as one element, the
// parent speaks for the whole and this role is not announced.
const HEADING_VARIANTS: ReadonlySet<TypeVariant> = new Set(["heading", "section"]);

export function Text({ variant = "body", tone = "default", align, style, maxFontSizeMultiplier, accessibilityRole, ...rest }: Props) {
  const c = useColours();
  const color = { default: c.text, muted: c.textMuted, accent: c.accentText, danger: c.danger, onAccent: c.onAccent }[tone];
  const flat = StyleSheet.flatten([typeScale[variant], { color, textAlign: align }, style]) ?? {};
  // A larger font size passed in style keeps the variant's line height unless we raise it here.
  const lineHeight = safeLineHeight(flat.fontFamily, flat.fontSize, flat.lineHeight);
  return (
    <RNText
      {...rest}
      accessibilityRole={accessibilityRole ?? (HEADING_VARIANTS.has(variant) ? "header" : undefined)}
      maxFontSizeMultiplier={maxFontSizeMultiplier ?? (LARGE_VARIANTS.has(variant) ? 1.5 : 2)}
      style={{ ...flat, lineHeight }}
    />
  );
}
