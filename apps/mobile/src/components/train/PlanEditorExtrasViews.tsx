import { t } from "@/lib/i18n";
// Plan editor extras, drawn from props only: the first-use hint, the sets-a-week bars, and the button and sheet that
// copy a session to another day. The rules are packages/core/src/plan-editor-extras.ts. PlanEditorExtras.tsx joins
// them to the editor behind FEATURES.planEditorExtras; the preview at fourcore://dev/plan-editor-extras draws them
// with made-up plans.
import type { CopyTarget, SetsAWeek } from "@4core/core/plan-editor-extras";
import { CopyPlus } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { useReduceMotion } from "@/lib/motion";
import { Button, Card, duration, EASE_OUT_CSS, ListGroup, ListRow, radius, Sheet, space, Text, useColours } from "@/ui";
import Animated from "react-native-reanimated";

/** One line the first time: what is new in the editor. */
export function ExtrasHintView({ onDismiss }: { onDismiss: () => void }) {
  const c = useColours();
  // At large text the button goes under the line, so the line keeps the width to read.
  const stacked = useWindowDimensions().fontScale >= 1.35;
  return (
    <View style={{ flexDirection: stacked ? "column" : "row", alignItems: stacked ? "stretch" : "center", gap: stacked ? space.xs : space.md, padding: space.md, paddingStart: space.lg, borderRadius: radius.inner, backgroundColor: c.accentSoft }}>
      <Text style={stacked ? undefined : { flex: 1 }}>{t("planExtras:hint.text")}</Text>
      <Button label={t("planExtras:hint.gotIt")} variant="ghost" onPress={onDismiss} style={stacked ? { alignSelf: "flex-start" } : undefined} />
    </View>
  );
}

/** The track's height, and how far the guide's marks stand out above and below it, so they show whatever the fill. */
const TRACK = 8;
const MARK_OUT = 4;

/**
 * Sets a week for each muscle group, live as the plan changes. Adults' bigger muscles carry two quiet marks for the
 * coach's guide, drawn over the bar and standing out past it, so the guide shows however long the bar is; the scale
 * is fixed at twice the guide's top, so the marks never move while editing (a bar past it is full, its number shown).
 * Under 18 it shows counts only.
 */
export function SetsAWeekView({ data }: { data: SetsAWeek }) {
  const c = useColours();
  const still = useReduceMotion();
  const stacked = useWindowDimensions().fontScale >= 1.35;
  const { guide, scale } = data;
  const at = (n: number) => `${Math.min(100, (n / scale) * 100)}%` as const;
  return (
    <Card style={{ gap: space.md, padding: space.lg }}>
      <View style={{ gap: space.xs }}>
        <Text variant="heading" accessibilityRole="header">{t("planExtras:bars.title")}</Text>
        <Text tone="muted">{t("planExtras:bars.what")}</Text>
      </View>
      {data.total === 0 ? (
        <View style={{ gap: space.xs, paddingVertical: space.sm }}>
          <Text variant="bodyStrong">{t("planExtras:bars.emptyTitle")}</Text>
          <Text tone="muted">{t("planExtras:bars.emptyBody")}</Text>
        </View>
      ) : (
        <View style={{ gap: space.sm }}>
          {data.rows.map((r) => {
            const label = <Text variant="caption" numberOfLines={stacked ? undefined : 1} style={stacked ? { flex: 1 } : { width: 92 }} importantForAccessibility="no">{r.label}</Text>;
            const count = <Text variant="data" importantForAccessibility="no" style={{ minWidth: 44, textAlign: "right" }}>{r.shown}</Text>;
            const bar = (
              <View importantForAccessibility="no-hide-descendants" style={{ flex: stacked ? undefined : 1, height: TRACK + MARK_OUT * 2, justifyContent: "center" }}>
                <View style={{ height: TRACK, borderRadius: radius.pill, backgroundColor: c.track, overflow: "hidden" }}>
                  {/* The fill is out of flow with no children, so its width can change with no layout cost. */}
                  <Animated.View
                    style={{
                      position: "absolute",
                      top: 0,
                      bottom: 0,
                      start: 0,
                      width: at(r.sets),
                      borderRadius: radius.pill,
                      backgroundColor: c.accentMark,
                      ...(still ? null : { transitionProperty: "width", transitionDuration: duration.small, transitionTimingFunction: EASE_OUT_CSS }),
                    }}
                  />
                </View>
                {/* The guide: a mark at each end, in the muted text colour (3:1 and more on the card in light and dark),
                    edged in the card colour so it stays apart from the fill it crosses. */}
                {r.guided && guide
                  ? guide.map((n, i) => (
                      <View key={i} style={{ position: "absolute", top: 0, bottom: 0, start: at(n), width: 4, marginStart: -2, borderRadius: 2, backgroundColor: c.textMuted, borderWidth: 1, borderColor: c.surface }} />
                    ))
                  : null}
              </View>
            );
            // One element per bar for VoiceOver: “Chest, 1.5 sets a week”, the number on screen, never a picture. At
            // large text the name and count sit above a full-width bar, so no name is cut short.
            return stacked ? (
              <View key={r.muscle} accessible accessibilityRole="text" accessibilityLabel={r.spoken} style={{ gap: space.xs }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                  {label}
                  {count}
                </View>
                {bar}
              </View>
            ) : (
              <View key={r.muscle} accessible accessibilityRole="text" accessibilityLabel={r.spoken} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                {label}
                {bar}
                {count}
              </View>
            );
          })}
        </View>
      )}
      {data.total === 0 ? null : (
        <View style={{ gap: space.xs }}>
          {guide ? <Text variant="caption" tone="muted">{t("planExtras:bars.guide", { low: guide[0], high: guide[1] })}</Text> : <Text variant="caption" tone="muted">{t("planExtras:bars.countsOnly")}</Text>}
          <Text variant="caption" tone="muted">{t("planExtras:bars.half")}</Text>
        </View>
      )}
    </Card>
  );
}

/**
 * The button under a session. When it cannot be copied, the reason shows under it, so it is never a dead button.
 * While the member's age is still loading the reason is a one-line wait (copyBlock).
 */
export function CopyDayButtonView({ session, blocked, onPress }: { session: string; blocked: string | null; onPress: () => void }) {
  const c = useColours();
  return (
    <View style={{ gap: space.xs }}>
      <Button
        label={t("planExtras:copy.button")}
        accessibilityLabel={t("planExtras:copy.buttonLabel", { session })}
        variant="ghost"
        disabled={blocked !== null}
        icon={<CopyPlus size={18} color={c.text} />}
        onPress={onPress}
      />
      {blocked ? <Text variant="caption" tone="muted" align="center">{blocked}</Text> : null}
    </View>
  );
}

/**
 * Pick the day a session is copied to. A day that has a session says which one the copy would replace, and asks
 * before it does (in the sheet, so no alert has to wait for the sheet to close). Sessions are named by their day
 * (sessionName), as coach plans call every session “Full body”. The sheet keeps the height of its taller view, so it
 * does not jump between the day list and the question.
 */
export function CopyDaySheetView({ visible, session, targets, confirming, onPick, onConfirm, onBack, onClose }: {
  visible: boolean;
  session: string;
  targets: CopyTarget[];
  confirming: CopyTarget | null;
  onPick: (t: CopyTarget) => void;
  onConfirm: (t: CopyTarget) => void;
  onBack: () => void;
  onClose: () => void;
}) {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (!visible) setHeight(0);
  }, [visible]);
  const asking = confirming?.replaces ? confirming : null;
  return (
    <Sheet visible={visible} onClose={onClose} title={asking?.replaces ? t("planExtras:copy.confirmTitle", { session: asking.replaces.name }) : t("planExtras:copy.title", { session })}>
      <View onLayout={(e) => { const h = e.nativeEvent.layout.height; setHeight((was) => (h > was ? h : was)); }} style={{ minHeight: height, flexShrink: 1, gap: space.lg, justifyContent: "space-between" }}>
        {asking ? (
          <>
            <Text>{t("planExtras:copy.confirmBody", { day: asking.name })}</Text>
            <View style={{ gap: space.sm }}>
              <Button label={t("planExtras:copy.replace")} variant="danger" onPress={() => onConfirm(asking)} />
              <Button label={t("planExtras:copy.keep", { day: asking.name })} variant="secondary" onPress={onBack} />
            </View>
          </>
        ) : (
          <>
            <View style={{ gap: space.xs }}>
              <Text tone="muted">{t("planExtras:copy.body")}</Text>
              {/* A copy is to the plan, not one week: said before the member picks a day. */}
              <Text variant="bodyStrong">{t("planExtras:copy.everyWeek")}</Text>
            </View>
            {/* Six days at the largest text are taller than the sheet: the list scrolls, Close stays in view. No field here. */}
            <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ flexGrow: 0 }}>
              <ListGroup>
                {targets.map((d) => (
                  <ListRow key={d.weekday} label={d.name} detail={d.replaces ? t("planExtras:copy.replaces", { session: d.replaces.name }) : t("planExtras:copy.restDay")} onPress={() => onPick(d)} />
                ))}
              </ListGroup>
            </ScrollView>
            <Button label={t("planExtras:copy.close")} variant="secondary" onPress={onClose} />
          </>
        )}
      </View>
    </Sheet>
  );
}
