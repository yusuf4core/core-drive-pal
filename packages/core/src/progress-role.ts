// When a ring or bar is read as progress. The rings and macro bars give no value of their own (iOS would read it after
// the label, so the figure twice, and Hide numbers would leak it): their label says how far, “1,200 kcal left of 2,000”
// or “Protein, 40% of your target”. A label with no figure in it would be heard as a progress bar with no progress, so
// the role goes with the figure: no figure, no role. Pure: HexRing and MacroBar (apps/mobile) read it.

/** True when the words say how far, with a figure in them, so the progress role may go with them. */
export function saysHowFar(label: string | undefined): label is string {
  return !!label && /\p{Nd}/u.test(label);
}
