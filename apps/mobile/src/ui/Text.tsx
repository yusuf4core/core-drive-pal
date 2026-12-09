import { Text as RNText, type TextProps } from "react-native";
import { useColours } from "./theme";
import { type as typeScale, type TypeVariant } from "./tokens";

type Props = TextProps & { variant?: TypeVariant; tone?: "default" | "muted" | "accent" | "danger" | "onAccent"; align?: "left" | "center" | "right" };

// Text follows the system text size. At the largest accessibility sizes, body text stops at twice
// its size and headings at one and a half times, so a line still holds a few words.
const LARGE_VARIANTS: ReadonlySet<TypeVariant> = new Set(["display", "title", "heading"]);

export function Text({ variant = "body", tone = "default", align, style, maxFontSizeMultiplier, ...rest }: Props) {
  const c = useColours();
  const color = { default: c.text, muted: c.textMuted, accent: c.accentText, danger: c.danger, onAccent: c.onAccent }[tone];
  return (
    <RNText
      {...rest}
      maxFontSizeMultiplier={maxFontSizeMultiplier ?? (LARGE_VARIANTS.has(variant) ? 1.5 : 2)}
      style={[typeScale[variant], { color, textAlign: align }, style]}
    />
  );
}
