import { t } from "@/lib/i18n";
// Plan editor extras, drawn from props only: the first-use hint, the sets-a-week bars, and the button and sheet that
// copy a session to another day. The rules are packages/core/src/plan-editor-extras.ts. PlanEditorExtras.tsx joins
// them to the editor behind FEATURES.planEditorExtras; the preview at fourcore://dev/plan-editor-extras draws them
// with made-up plans.
import type { CopyTarget, SetsAWeek } from "@4core/core/plan-editor-extras";
import { formatNumber } from "@4core/core/i18n";
import { CopyPlus } from "lucide-react-native";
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

const fmt = (n: number) => formatNumber(n, { maximumFractionDigits: 1 });

/** Sets a week for each muscle group, live as the plan changes. Under 18 it shows counts only. */
export function SetsAWeekView({ data }: { data: SetsAWeek }) {
  const c = useColours();
  const still = useReduceMotion();
  const stacked = useWindowDimensions().fontScale >= 1.35;
  const { guide, scale } = data;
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
            const count = <Text variant="data" importantForAccessibility="no" style={{ minWidth: 44, fontSize: 14, textAlign: "right" }}>{fmt(r.sets)}</Text>;
            const bar = (
              <View importantForAccessibility="no-hide-descendants" style={{ flex: stacked ? undefined : 1, height: 10, borderRadius: radius.pill, backgroundColor: c.track, overflow: "hidden" }}>
                {r.guided && guide ? (
                  <View style={{ position: "absolute", top: 0, bottom: 0, start: `${(guide[0] / scale) * 100}%`, width: `${((guide[1] - guide[0]) / scale) * 100}%`, backgroundColor: c.accentSoft, borderStartWidth: 1, borderEndWidth: 1, borderColor: c.borderStrong }} />
                ) : null}
                {/* The fill is out of flow with no children, so its width can change with no layout cost. */}
                <Animated.View
                  style={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    start: 0,
                    width: `${Math.min(100, (r.sets / scale) * 100)}%`,
                    borderRadius: radius.pill,
                    backgroundColor: c.accentMark,
                    ...(still ? null : { transitionProperty: "width", transitionDuration: duration.small, transitionTimingFunction: EASE_OUT_CSS }),
                  }}
                />
              </View>
            );
            // One element per bar for VoiceOver: “Chest, 12 sets a week”, never a picture. At large text the name and
            // count sit above a full-width bar, so no name is cut short and every bar is the same length.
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

/** The button under a session. When it cannot be copied, the reason shows instead of a dead button. */
export function CopyDayButtonView({ title, blocked, onPress }: { title: string; blocked: string | null; onPress: () => void }) {
  const c = useColours();
  return (
    <View style={{ gap: space.xs }}>
      <Button
        label={t("planExtras:copy.button")}
        accessibilityLabel={t("planExtras:copy.buttonLabel", { title })}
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
 * before it does (in the sheet, so no alert has to wait for the sheet to close).
 */
export function CopyDaySheetView({ visible, title, targets, confirming, onPick, onConfirm, onBack, onClose }: {
  visible: boolean;
  title: string;
  targets: CopyTarget[];
  confirming: CopyTarget | null;
  onPick: (t: CopyTarget) => void;
  onConfirm: (t: CopyTarget) => void;
  onBack: () => void;
  onClose: () => void;
}) {
  if (confirming?.replaces) {
    const vars = { title: confirming.replaces.title || t("screens:plan.edit.removeFallback"), day: confirming.name };
    return (
      <Sheet visible={visible} onClose={onClose} title={t("planExtras:copy.confirmTitle", vars)}>
        <Text>{t("planExtras:copy.confirmBody", vars)}</Text>
        <View style={{ gap: space.sm }}>
          <Button label={t("planExtras:copy.replace")} variant="danger" onPress={() => onConfirm(confirming)} />
          <Button label={t("planExtras:copy.keep", { title: vars.title })} variant="secondary" onPress={onBack} />
        </View>
      </Sheet>
    );
  }
  return (
    <Sheet visible={visible} onClose={onClose} title={t("planExtras:copy.title", { title })}>
      <Text tone="muted">{t("planExtras:copy.body")}</Text>
      {/* Six days at the largest text are taller than the sheet: the list scrolls, Close stays in view. No field here. */}
      <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ flexGrow: 0 }}>
        <ListGroup>
          {targets.map((d) => (
            <ListRow key={d.weekday} label={d.name} detail={d.replaces ? t("planExtras:copy.replaces", { title: d.replaces.title }) : t("planExtras:copy.restDay")} onPress={() => onPick(d)} />
          ))}
        </ListGroup>
      </ScrollView>
      <Button label={t("planExtras:copy.close")} variant="secondary" onPress={onClose} />
    </Sheet>
  );
}
