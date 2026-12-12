import { useColorScheme } from "react-native";
import { useMemo } from "react";
import { useIncreaseContrast } from "./system-settings";
import { increasedContrast, palette, type Colours } from "./tokens";

export type Scheme = "light" | "dark";

export function useScheme(): Scheme {
  return useColorScheme() === "dark" ? "dark" : "light";
}

/** The palette for the phone's mode, a step stronger when Increase Contrast is on. */
export function useColours(): Colours {
  const scheme = useScheme();
  const more = useIncreaseContrast();
  return useMemo(() => (more ? { ...palette[scheme], ...increasedContrast[scheme] } : palette[scheme]), [scheme, more]);
}
