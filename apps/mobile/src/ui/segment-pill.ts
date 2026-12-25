// The selected segment's pill in SegmentedControl, and the colour of its word. Kept apart so the contrast test can
// check it in every mode (tests/text-contrast.test.ts).
import { increasedContrast, type Colours } from "./tokens";
import type { Scheme } from "./theme";

export type SegmentPill = { pill: { backgroundColor: string; borderWidth?: number; borderColor?: string }; chosenText: string };

/**
 * A choice's pill uses the selected-chip tokens (accentSoft, an accentMark edge and accentText). Tabs use a plain
 * surface: white on the light grey track. In dark the plain surface is darker than its track and all but vanished, so
 * the pill is a lighter grey, as iOS draws its own: the Increase Contrast border white, the same in both contrast
 * settings, which keeps white words on it well over 4.5:1.
 */
export function segmentPill(c: Colours, scheme: Scheme, choice: boolean): SegmentPill {
  if (choice) return { pill: { backgroundColor: c.accentSoft, borderWidth: 1, borderColor: c.accentMark }, chosenText: c.accentText };
  return { pill: { backgroundColor: scheme === "dark" ? increasedContrast.dark.border : c.surface }, chosenText: c.text };
}
