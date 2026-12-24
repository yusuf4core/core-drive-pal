// A switch that is on: the mark colour for its track and, on Android, a white thumb on it (onAccent). Android's own thumb
// is the system teal, a second accent on one control; iPhone's thumb is always white, so it is left alone there. Every
// switch in the app takes its colours from here: the settings rows (ListGroup), the run screen and Train together.
import { Platform } from "react-native";
import { palette } from "./tokens";

export function switchColours(mark: string, on: boolean): { trackColor: { true: string }; thumbColor: string | undefined } {
  // onAccent is white in both themes.
  return { trackColor: { true: mark }, thumbColor: Platform.OS === "android" && on ? palette.light.onAccent : undefined };
}
