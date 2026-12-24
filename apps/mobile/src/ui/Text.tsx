import { BOLDER_FONT } from "@4core/core/display";
import { currentLanguage, languageInfo, needsFallbackFont } from "@4core/core/i18n";
import { FALLBACK_FONTS } from "./fonts";
import { Text as RNText, StyleSheet, type TextProps, type TextStyle } from "react-native";
import { safeLineHeight } from "./line-height";
import { useBoldText } from "./system-settings";
import { useColours } from "./theme";
import { BODY_MAX_FONT_SCALE, type as typeScale, type TypeVariant } from "./tokens";

type Props = TextProps & { variant?: TypeVariant; tone?: "default" | "muted" | "accent" | "danger" | "onAccent"; align?: "left" | "center" | "right" };

// Text follows the system text size. At the largest accessibility sizes, body text stops at twice
// its size and headings at one and a half times, so a line still holds a few words.
const LARGE_VARIANTS: ReadonlySet<TypeVariant> = new Set(["display", "title", "heading"]);
// Headings VoiceOver can jump between with the rotor. Inside a button or a card that reads as one element, the
// parent speaks for the whole and this role is not announced.
const HEADING_VARIANTS: ReadonlySet<TypeVariant> = new Set(["heading", "section"]);

export function Text({ variant = "body", tone = "default", align, style, maxFontSizeMultiplier, accessibilityRole, ...rest }: Props) {
  const c = useColours();
  const bold = useBoldText();
  const color = { default: c.text, muted: c.textMuted, accent: c.accentText, danger: c.danger, onAccent: c.onAccent }[tone];
  const flat = StyleSheet.flatten([typeScale[variant], { color, textAlign: align }, style]) ?? {};
  // A larger font size passed in style keeps the variant's line height unless we raise it here.
  // Bold Text: the custom fonts do not follow it on their own, so each weight steps up one.
  const brand = bold && typeof flat.fontFamily === "string" ? (BOLDER_FONT[flat.fontFamily] ?? flat.fontFamily) : flat.fontFamily;
  const fallback = needsFallbackFont(currentLanguage());
  const fontFamily = fallback ? fallbackFont(brand) : brand;
  // The phone's own font takes the weight the brand font's name carries (Saira_700Bold is 700).
  const fontWeight = fallback && fontFamily === undefined && typeof brand === "string" ? (/_(\d00)/.exec(brand)?.[1] as TextStyle["fontWeight"]) : (flat as TextStyle).fontWeight;
  const lineHeight = safeLineHeight(fontFamily, flat.fontSize, flat.lineHeight);
  return (
    <RNText
      {...rest}
      accessibilityRole={accessibilityRole ?? (HEADING_VARIANTS.has(variant) ? "header" : undefined)}
      maxFontSizeMultiplier={maxFontSizeMultiplier ?? (LARGE_VARIANTS.has(variant) ? 1.5 : BODY_MAX_FONT_SCALE)}
      style={{ ...flat, fontFamily, fontWeight, lineHeight }}
    />
  );
}

/**
 * In a language whose script Saira and Geist lack, the fallback slot's font (ui/fonts.ts), or the phone's own font
 * when the slot is empty. The weight comes from the brand font's name (Saira_700Bold is 700).
 */
function fallbackFont(brand: unknown): string | undefined {
  const slot = FALLBACK_FONTS[languageInfo(currentLanguage()).script];
  if (typeof brand !== "string") return slot?.body;
  return brand.startsWith("Saira") ? slot?.display : slot?.body;
}
