import { t } from "@/lib/i18n";
// Plan editor extras, drawn from props only: the first-use hint, the sets-a-week bars, and the button and sheet that
// copy a session to another day. The rules are packages/core/src/plan-editor-extras.ts. PlanEditorExtras.tsx joins
// them to the editor behind FEATURES.planEditorExtras; the preview at fourcore://dev/plan-editor-extras draws them
// with made-up plans.
import type { CopyTarget, SetsAWeek } from "@4core/core/plan-editor-extras";
import { formatNumber } from "@4core/core/i18n";
import { CopyPlus } from "lucide-react-native";
import { View } from "react-native";
import { useReduceMotion } from "@/lib/motion";
import { Button, Card, duration, EASE_OUT_CSS, ListGroup, ListRow, radius, Sheet, space, Text, useColours } from "@/ui";
import Animated from "react-native-reanimated";

/** One line the first time: what is new in the editor. */
export function ExtrasHintView({ onDismiss }: { onDismiss: () => void }) {
  const c = useColours();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, paddingStart: space.lg, borderRadius: radius.inner, backgroundColor: c.accentSoft }}>
      <Text style={{ flex: 1 }}>{t("planExtras:hint.text")}</Text>
      <Button label={t("planExtras:hint.gotIt")} variant="ghost" onPress={onDismiss} />
    </View>
  );
}

const fmt = (n: number) => formatNumber(n, { maximumFractionDigits: 1 });

/** Sets a week for each muscle group, live as the plan changes. Under 18 it shows counts only. */
export function SetsAWeekView({ data }: { data: SetsAWeek }) {
  const c = useColours();
  const still = useReduceMotion();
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
          {data.rows.map((r) => (
            // One element per bar for VoiceOver: “Chest, 12 sets a week”, never a picture.
            <View key={r.muscle} accessible accessibilityRole="text" accessibilityLabel={r.spoken} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
              <Text variant="caption" numberOfLines={1} style={{ width: 92 }} importantForAccessibility="no">{r.label}</Text>
              <View importantForAccessibility="no-hide-descendants" style={{ flex: 1, height: 10, borderRadius: radius.pill, backgroundColor: c.track, overflow: "hidden" }}>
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
              <Text variant="data" importantForAccessibility="no" style={{ minWidth: 36, fontSize: 14, textAlign: "right" }}>{fmt(r.sets)}</Text>
            </View>
          ))}
        </View>
      )}
      <View style={{ gap: space.xs }}>
        {guide ? <Text variant="caption" tone="muted">{t("planExtras:bars.guide", { low: guide[0], high: guide[1] })}</Text> : <Text variant="caption" tone="muted">{t("planExtras:bars.countsOnly")}</Text>}
        <Text variant="caption" tone="muted">{t("planExtras:bars.half")}</Text>
      </View>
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
      <ListGroup>
        {targets.map((d) => (
          <ListRow key={d.weekday} label={d.name} detail={d.replaces ? t("planExtras:copy.replaces", { title: d.replaces.title }) : t("planExtras:copy.restDay")} onPress={() => onPick(d)} />
        ))}
      </ListGroup>
      <Button label={t("planExtras:copy.close")} variant="secondary" onPress={onClose} />
    </Sheet>
  );
}
