import { useColorScheme } from "react-native";
import { palette, type Colours } from "./tokens";

export type Scheme = "light" | "dark";

export function useScheme(): Scheme {
  return useColorScheme() === "dark" ? "dark" : "light";
}

export function useColours(): Colours {
  return palette[useScheme()];
}
