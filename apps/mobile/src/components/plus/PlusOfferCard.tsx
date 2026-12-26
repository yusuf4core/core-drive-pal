// The 4Core Plus cards, drawn from props alone, so the development preview shows exactly what members see
// (fourcore://dev/plus?view=coach-card and the rest). Shown only where usePlusOffer (lib/plus-offers.ts) says so.
//
// Not now is exactly as easy as See Plus: the same control, the same size and the same weight, side by side (stacked
// full width, See Plus first, at a text size of 1.35 and up, as ListGroup does), and one tap closes the card for the
// day (tests/plus-offers.test.ts reads this file to hold that). Both have an edge in the muted text colour, so their
// shape reads against the card in light and dark (3:1 and more), and their labels are the body text colour.
//
// `quiet` (the recap and Wrapped): no card behind it and no bold line, so it is no louder than the story's own words:
// one line and two equal small buttons, each at least 44 pt tall. Their labels grow at most 1.5 times with the phone's
// text size (QUIET_MAX_FONT_SCALE, as Text's large variants), so at the largest size they stay side by side and small
// beside the recap's own Done. No mark on the quiet line: its words already say 4Core Plus, and a small fixed mark
// beside large text read worse than none.
import { featurePreview, profileOffer, type PlusPreviewId } from "@4core/core/plus-offers";
import type { ReactNode } from "react";
import { useWindowDimensions, View, type ViewStyle } from "react-native";
import { Button, Card, radius, space, Text, useColours } from "@/ui";
import { PlusMark } from "./PlusMark";

export type PlusOfferCardProps = {
  line: string;
  seePlus: string;
  notNow: string;
  onSeePlus: () => void;
  onNotNow: () => void;
  /** The 4Core Plus mark, small, before the line. Not drawn on the quiet line. */
  mark?: ReactNode;
  /** The recap and Wrapped: no card, a plain line, small buttons. */
  quiet?: boolean;
};

/** At this text size and up the two buttons stack, full width (the threshold ListGroup and ShareButtons use). */
export const STACK_AT_FONT_SCALE = 1.35;
/** The quiet buttons' labels grow at most this much (Text's cap for its large variants). */
export const QUIET_MAX_FONT_SCALE = 1.5;

/** Both buttons are drawn from this one style, so they cannot drift apart. */
function useAction(quiet: boolean) {
  const c = useColours();
  // The quiet buttons' labels are capped (QUIET_MAX_FONT_SCALE), so they fit side by side at every size.
  const fontScale = useWindowDimensions().fontScale;
  const stacked = !quiet && fontScale >= STACK_AT_FONT_SCALE;
  const edge: ViewStyle = { borderWidth: 1, borderColor: c.textMuted };
  const size: ViewStyle = quiet ? { minHeight: 44, paddingVertical: space.sm, paddingHorizontal: space.lg } : {};
  const style: ViewStyle = stacked ? { ...edge, ...size, alignSelf: "stretch" } : { ...edge, ...size, flexGrow: 1, flexBasis: 120 };
  const scale = quiet ? { maxFontSizeMultiplier: QUIET_MAX_FONT_SCALE } : {};
  return { row: { flexDirection: stacked ? "column" : "row", flexWrap: stacked ? "nowrap" : "wrap", gap: space.sm } as ViewStyle, action: { variant: "secondary", style, ...scale } as const };
}

export function PlusOfferCard({ line, seePlus, notNow, onSeePlus, onNotNow, mark, quiet = false }: PlusOfferCardProps) {
  const c = useColours();
  const { row, action: ACTION } = useAction(quiet);
  const frame: ViewStyle = quiet ? { gap: space.sm } : { gap: space.md, padding: space.lg, borderRadius: radius.inner, borderCurve: "continuous", borderWidth: 1, borderColor: c.border, backgroundColor: c.surface };
  return (
    <View style={frame}>
      <View accessible style={{ gap: space.sm, flexDirection: quiet ? "row" : "column", alignItems: quiet ? "center" : "flex-start", flexWrap: "wrap" }}>
        {quiet ? null : mark}
        <Text variant={quiet ? "body" : "bodyStrong"} tone={quiet ? "muted" : undefined} style={quiet ? { flexShrink: 1 } : undefined}>{line}</Text>
      </View>
      <View style={row}>
        <Button label={seePlus} onPress={onSeePlus} {...ACTION} />
        <Button label={notNow} onPress={onNotNow} {...ACTION} />
      </View>
    </View>
  );
}

/** The Profile card: a standing entry, always in the same place, so no Not now. */
export function ProfilePlusCard({ onSeePlus }: { onSeePlus: () => void }) {
  const o = profileOffer();
  return (
    <Card style={{ gap: space.md }}>
      <View accessible style={{ gap: space.sm }}>
        <PlusMark height={22} label={o.title} />
        <Text tone="muted">{o.line}</Text>
      </View>
      <Button label={o.seePlus} variant="secondary" onPress={onSeePlus} />
    </Card>
  );
}

/** A Plus feature's preview, opened by tapping the feature: what it is, the mark, See Plus and a plain way back. */
export function PlusFeaturePreview({ id, onSeePlus, onBack }: { id: PlusPreviewId; onSeePlus: () => void; onBack: () => void }) {
  const p = featurePreview(id);
  const { row, action: ACTION } = useAction(false);
  return (
    <View style={{ gap: space.xl }}>
      <View accessible style={{ gap: space.sm }}>
        <PlusMark height={28} />
        <Text variant="label" tone="muted">{p.partOf}</Text>
        <Text variant="heading" accessibilityRole="header">{p.title}</Text>
        <Text>{p.body}</Text>
      </View>
      <View style={row}>
        <Button label={p.seePlus} onPress={onSeePlus} {...ACTION} />
        <Button label={p.back} onPress={onBack} {...ACTION} />
      </View>
    </View>
  );
}
