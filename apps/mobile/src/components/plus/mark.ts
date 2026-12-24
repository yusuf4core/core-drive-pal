// How the 4Core Plus mark is drawn: the 4Core mark exactly as it is (FOUR_PATH, never redrawn), with “Plus” in Saira
// beside it. Three options for the owner to choose from; PLUS_MARK_OPTION is the one the app uses until he picks.
// Pure shapes on a box 100 high, so the mark on the paywall, on a card and in the brand sheet are the same drawing.
// PlusMark.tsx draws it. Brand colours, fonts and the 4Core mark itself are unchanged.
import type { Scheme } from "@/ui/theme";
import { coreColours, fonts, plusMarkColours } from "../../ui/tokens";

export type PlusMarkOption = "a" | "b" | "c";
export const PLUS_MARK_OPTIONS: readonly PlusMarkOption[] = ["a", "b", "c"];

/** The one constant: the option the app shows until the owner picks (docs/screenshots/plus-brand/). */
export const PLUS_MARK_OPTION: PlusMarkOption = "a";

/** One line on what sets each option apart, for the brand sheet. Not member-facing. */
export const PLUS_MARK_NOTES: Record<PlusMarkOption, string> = {
  a: "A: the 4 and PLUS in capitals, Saira ExtraBold, slanted forward like the 4, one colour.",
  b: "B: the 4 and Plus in a brand purple pill with white words, like a badge.",
  c: "C: the 4 and Plus in Saira Bold, with the 4 Cores’ four colours as a line underneath.",
};

export type MarkText = { text: string; x: number; y: number; size: number; family: string; fill: string; letterSpacing: number; anchor: "start" | "middle"; skewX: number };
export type MarkRect = { x: number; y: number; w: number; h: number; r: number; fill: string };
export type MarkDrawing = { width: number; height: number; four: { fill: string }; rects: MarkRect[]; words: MarkText[] };

/** The 4 sits in the first 100 by 100 of the box; the word starts after a gap. */
const FOUR = 100;
const GAP = 16;

export function plusMark(option: PlusMarkOption, scheme: Scheme): MarkDrawing {
  const ink = plusMarkColours[scheme === "dark" ? "dark" : "light"];
  const x = FOUR + GAP;
  if (option === "b") {
    const w = 138;
    return {
      width: x + w,
      height: 100,
      four: { fill: ink.ink },
      rects: [{ x, y: 20, w, h: 60, r: 30, fill: ink.pill }],
      words: [{ text: "Plus", x: x + w / 2, y: 64, size: 40, family: fonts.display, fill: ink.onPill, letterSpacing: 0.5, anchor: "middle", skewX: 0 }],
    };
  }
  if (option === "c") {
    const cores = coreColours[scheme === "dark" ? "dark" : "light"];
    const bar = 28;
    const step = bar + 6;
    return {
      width: x + 4 * step,
      height: 100,
      four: { fill: ink.ink },
      rects: [cores.energy, cores.performance, cores.hydration, cores.recovery].map((fill, i) => ({ x: x + 2 + i * step, y: 82, w: bar, h: 7, r: 3.5, fill })),
      words: [{ text: "Plus", x, y: 66, size: 58, family: fonts.display, fill: ink.ink, letterSpacing: 0, anchor: "start", skewX: 0 }],
    };
  }
  return {
    width: x + 160,
    height: 100,
    four: { fill: ink.ink },
    rects: [],
    words: [{ text: "PLUS", x: x + 4, y: 80, size: 56, family: "Saira_800ExtraBold", fill: ink.ink, letterSpacing: 3, anchor: "start", skewX: -10 }],
  };
}
