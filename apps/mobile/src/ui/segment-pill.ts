// The selected segment's pill in SegmentedControl, and the colour of its word. Kept apart so the contrast test can
// check it in every mode (tests/segment-pill.test.ts).
import { segmentPillDark, type Colours } from "./tokens";
import type { Scheme } from "./theme";

export type SegmentPill = { pill: { backgroundColor: string; borderWidth?: number; borderColor?: string }; chosenText: string };

/**
 * A choice's pill uses the selected-chip tokens (accentSoft, an accentMark edge and accentText). Tabs use a plain
 * surface: white on the light grey track. In dark the plain surface is darker than its track and all but vanished, so
 * the pill is a lighter grey, as iOS draws its own (segmentPillDark): at least 3:1 against the track with white words
 * over 4.5:1, a step stronger with Increase Contrast.
 */
export function segmentPill(c: Colours, scheme: Scheme, choice: boolean, increaseContrast = false): SegmentPill {
  if (choice) return { pill: { backgroundColor: c.accentSoft, borderWidth: 1, borderColor: c.accentMark }, chosenText: c.accentText };
  if (scheme === "light") return { pill: { backgroundColor: c.surface }, chosenText: c.text };
  return { pill: { backgroundColor: increaseContrast ? segmentPillDark.increased : segmentPillDark.standard }, chosenText: c.text };
}
