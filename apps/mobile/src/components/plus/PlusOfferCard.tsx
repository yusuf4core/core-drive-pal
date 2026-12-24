// The 4Core Plus cards, drawn from props alone, so the development preview shows exactly what members see
// (fourcore://dev/plus?view=coach-card and the rest). Shown only where usePlusOffer (lib/plus-offers.ts) says so.
//
// Not now is exactly as easy as See Plus: the same control, the same size and the same weight, side by side, and one
// tap closes the card for the day (tests/plus-offers.test.ts reads this file to hold that).
import { featurePreview, profileOffer, type PlusPreviewId } from "@4core/core/plus-offers";
import type { ReactNode } from "react";
import { View } from "react-native";
import { Button, Card, radius, space, Text, useColours } from "@/ui";
import { PlusMark } from "./PlusMark";

export type PlusOfferCardProps = {
  line: string;
  seePlus: string;
  notNow: string;
  onSeePlus: () => void;
  onNotNow: () => void;
  /** The 4Core Plus mark, small, before the line. */
  mark?: ReactNode;
};

/** Both buttons are drawn from this one set of props, so they cannot drift apart. */
const ACTION = { variant: "secondary", style: { flexGrow: 1, flexBasis: 140 } } as const;

export function PlusOfferCard({ line, seePlus, notNow, onSeePlus, onNotNow, mark }: PlusOfferCardProps) {
  const c = useColours();
  return (
    <View style={{ gap: space.md, padding: space.lg, borderRadius: radius.inner, borderCurve: "continuous", borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>
      <View accessible style={{ gap: space.sm }}>
        {mark}
        <Text variant="bodyStrong">{line}</Text>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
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
  return (
    <View style={{ gap: space.xl }}>
      <View accessible style={{ gap: space.sm }}>
        <PlusMark height={28} label={p.partOf} />
        <Text variant="heading" accessibilityRole="header">{p.title}</Text>
        <Text>{p.body}</Text>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <Button label={p.seePlus} onPress={onSeePlus} {...ACTION} />
        <Button label={p.back} onPress={onBack} {...ACTION} />
      </View>
    </View>
  );
}
