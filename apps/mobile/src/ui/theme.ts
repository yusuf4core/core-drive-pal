import { useColorScheme } from "react-native";
import { useMemo } from "react";
import { usePrefs } from "@/lib/prefs";
import { useIncreaseContrast } from "./system-settings";
import { increasedContrast, palette, type Colours } from "./tokens";

export type Scheme = "light" | "dark";

/**
 * Light or dark: the member's choice in Settings > Appearance, or the phone's mode for Match system. Read from the
 * choice itself, because Appearance.setColorScheme does not tell screens already drawn that it changed.
 */
export function useScheme(): Scheme {
  const phone = useColorScheme();
  const theme = usePrefs().theme;
  if (theme !== "system") return theme;
  return phone === "dark" ? "dark" : "light";
}

/** The palette for the phone's mode, a step stronger when Increase Contrast is on. */
export function useColours(): Colours {
  const scheme = useScheme();
  const more = useIncreaseContrast();
  return useMemo(() => (more ? { ...palette[scheme], ...increasedContrast[scheme] } : palette[scheme]), [scheme, more]);
}
