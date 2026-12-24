// The intervals timer before it starts: how long to go hard, how long to rest, how many rounds. Filled in from the
// plan, or the quick defaults, so Start is the only tap a beginner needs. Rules and limits are core (intervals.ts).
import { t } from "@/lib/i18n";
import { canNudgeUp, nudgeSetup, partLength, roundsDropLine, setupLine, type IntervalSetup } from "@4core/core/intervals";
import { useState } from "react";
import { Minus, Play, Plus } from "lucide-react-native";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { haptic } from "@/lib/haptics";
import { Button, Card, IconButton, space, Text, useColours } from "@/ui";

type Part = "work" | "rest" | "rounds";

export function IntervalsSetup({ setup, age, planTitle, planNote = null, note = null, hint, onHintSeen, onChange, onStart }: {
  setup: IntervalSetup;
  age: number;
  /** The planned session's title, when it came from the plan. */
  planTitle: string | null;
  /** Why the plan's minutes are more than the rounds' (planTimeLine in core), when they are. */
  planNote?: string | null;
  /** The under-18 line to start with (the preview only); a tap replaces it. */
  note?: string | null;
  hint: boolean;
  onHintSeen: () => void;
  onChange: (next: IntervalSetup) => void;
  onStart: () => void;
}) {
  const c = useColours();
  const insets = useSafeAreaInsets();
  // At large text sizes every row stacks the same way: the words, then − value + on a line of their own.
  const big = useWindowDimensions().fontScale >= 1.35;
  // Under 18: said in words when a longer part brings the rounds down on its own, until the next tap.
  const [dropped, setDropped] = useState<string | null>(note);
  const nudge = (part: Part, direction: 1 | -1) => {
    const next = nudgeSetup(setup, part, direction, age);
    if (JSON.stringify(next) === JSON.stringify(setup)) return;
    haptic.selection();
    setDropped(roundsDropLine(setup, next));
    onChange(next);
  };
  const rows: Array<{ part: Part; label: string; detail: string; value: string; downOk: boolean }> = [
    { part: "work", label: t("intervals:setup.work"), detail: t("intervals:setup.workHint"), value: partLength(setup.workSec), downOk: nudgeSetup(setup, "work", -1, age).workSec < setup.workSec },
    { part: "rest", label: t("intervals:setup.rest"), detail: t("intervals:setup.restHint"), value: partLength(setup.restSec), downOk: nudgeSetup(setup, "rest", -1, age).restSec < setup.restSec },
    { part: "rounds", label: t("intervals:setup.rounds"), detail: t("intervals:setup.roundsHint"), value: t("intervals:setup.roundsValue", { count: setup.rounds }), downOk: setup.rounds > 1 },
  ];
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.lg }}>
        <View style={{ gap: space.xs }}>
          <Text tone="muted">{planTitle ? t("intervals:setup.fromPlan", { title: planTitle }) : t("intervals:setup.intro")}</Text>
          {planTitle && planNote ? <Text variant="caption" tone="muted">{planNote}</Text> : null}
        </View>
        {hint ? (
          <Card style={{ gap: space.sm, backgroundColor: c.accentSoft }}>
            <Text variant="subheading" tone="accent">{t("intervals:setup.hintTitle")}</Text>
            <Text>{t("intervals:setup.hintBody")}</Text>
            <Button label={t("intervals:setup.hintDismiss")} variant="secondary" onPress={onHintSeen} style={{ alignSelf: "flex-start", paddingHorizontal: space.xl }} />
          </Card>
        ) : null}
        <Card style={{ gap: 0, paddingVertical: space.xs }}>
          {rows.map((r, i) => (
            <View key={r.part} style={{ flexDirection: big ? "column" : "row", alignItems: big ? "stretch" : "center", gap: space.sm, paddingVertical: space.md, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
              <View style={{ flex: big ? undefined : 1, gap: space.xxs }}>
                <Text variant="subheading">{r.label}</Text>
                <Text variant="caption" tone="muted">{r.detail}</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: big ? "space-between" : undefined, gap: space.xs }}>
                <IconButton icon={<Minus size={20} color={c.text} />} label={t("intervals:setup.less", { part: r.label })} disabled={!r.downOk} onPress={() => nudge(r.part, -1)} />
                <Text variant="data" align="center" accessibilityLiveRegion="polite" style={{ minWidth: 84, flexShrink: 1 }}>{r.value}</Text>
                <IconButton icon={<Plus size={20} color={c.text} />} label={t("intervals:setup.more", { part: r.label })} disabled={!canNudgeUp(setup, r.part, age)} onPress={() => nudge(r.part, 1)} />
              </View>
            </View>
          ))}
        </Card>
        {age < 18 ? (
          <View style={{ gap: space.xxs }}>
            <Text variant="caption" tone="muted">{t("intervals:setup.youthCap")}</Text>
            {dropped ? <Text variant="caption" accessibilityLiveRegion="polite">{dropped}</Text> : null}
          </View>
        ) : null}
      </ScrollView>
      {/* How long it takes sits just above Start, so it is seen before starting, whatever the hint above takes. */}
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: Math.max(insets.bottom, space.lg), gap: space.sm, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.bg }}>
        <Text variant="bodyStrong" align="center" maxFontSizeMultiplier={1.4}>{setupLine(setup)}</Text>
        <Button label={t("intervals:setup.start")} icon={<Play size={18} color={c.onAccent} />} onPress={onStart} />
      </View>
    </View>
  );
}
