// The coach's line at the day's limit, in place of the composer: that is today's coaching, and when it comes back.
// The limit comes from the server (10, or 40 with Plus); the words are the same for both and never mention Plus.
// `offer` is the 4Core Plus card that may sit under the line for a free adult (usePlusOffer("coachLimit") decides):
// it is app UI under the coach's words, never part of them. Drawn from props alone (fourcore://dev/plus?view=coach-card).
import { capReachedText } from "@4core/core/coach";
import { formatDate } from "@4core/core/i18n";
import type { ReactNode } from "react";
import { View } from "react-native";
import { t } from "@/lib/i18n";
import { space, Text, useColours } from "@/ui";

export function CapNote({ resetsAt, cap, bottom, offer }: { resetsAt: number; cap?: number; bottom: number; offer?: ReactNode }) {
  const c = useColours();
  const time = formatDate(resetsAt, { hour: "2-digit", minute: "2-digit" });
  return (
    <View style={{ paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: Math.max(bottom, space.md), borderTopWidth: 1, borderTopColor: c.border, gap: space.md }}>
      <View accessibilityLiveRegion="polite" style={{ gap: space.xs }}>
        <Text variant="bodyStrong">{t("coach:screen.capTitle")}</Text>
        <Text tone="muted">{capReachedText(time, cap)}</Text>
      </View>
      {offer ?? null}
    </View>
  );
}
