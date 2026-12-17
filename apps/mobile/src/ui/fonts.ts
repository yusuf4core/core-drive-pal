import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold, Geist_800ExtraBold } from "@expo-google-fonts/geist";
import { Saira_600SemiBold, Saira_700Bold, Saira_800ExtraBold } from "@expo-google-fonts/saira";
import type { Script } from "@4core/core/i18n";
import { useFonts } from "expo-font";

/**
 * The fallback font slot, for languages in a script Saira and Geist do not have (BRAND_FONT_SCRIPTS in core: Latin,
 * Cyrillic and Greek). Empty for now, so such a language uses the phone's own font, which has every script.
 * To add one: load it in useAppFonts below, then name it here, for display (headings) and body, for example
 * arabic: { display: "NotoKufiArabic_700Bold", body: "NotoSansArabic_400Regular" }. See docs/languages.md.
 */
export const FALLBACK_FONTS: Partial<Record<Script, { display?: string; body?: string }>> = {};

// The 800 weights are only for the phone's Bold Text setting: Text steps every weight up once.
export function useAppFonts() {
  const [loaded, error] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold, Geist_800ExtraBold, Saira_600SemiBold, Saira_700Bold, Saira_800ExtraBold });
  // On error, carry on with system fonts rather than hold the splash screen forever.
  return loaded || error !== null;
}
