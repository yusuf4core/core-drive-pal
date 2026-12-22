// Today as the coach's daily brief (behind FEATURES.todayBrief): the day as one short plan across Train and Fuel, then
// the 4 Cores as the score of that plan, with a one-time hint on what closing a Core means. Only renders: the brief
// itself is packages/core/src/today-brief.ts, and the screen (or the dev preview) says what each action does.
import { t } from "@/lib/i18n";
import { logButtonRowInset, tileColumns } from "@4core/core/display";
import { CORES_HINT, type BriefAction, type BriefItem, type TodayBrief } from "@4core/core/today-brief";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { MessageCircleQuestionMark } from "lucide-react-native";
import { useEffect, useState, type ReactNode } from "react";
import { I18nManager, Pressable, useWindowDimensions, View } from "react-native";
import { CoreIcon } from "@/components/CoreIcon";
import { CORE_ORDER, CoreRings } from "@/components/CoreRings";
import { useDisplay } from "@/lib/display";
import { Bone, Card, ChevronRight, CountUp, PressableScale, radius, space, Text, useColours, type CoreKey } from "@/ui";

const AREA_CORE: Record<BriefItem["area"], CoreKey> = { train: "performance", rest: "recovery", fuel: "energy", water: "hydration", recovery: "recovery" };

/**
 * Action buttons sit under their words, on the side away from the + button, so the + never covers one at any text size
 * or scroll position. Physical sides, as the + is placed by `logButtonSide`.
 */
function useAwayFromLogButton(): "flex-start" | "flex-end" {
  const { logButtonSide } = useDisplay();
  return (logButtonSide === "right") !== I18nManager.isRTL ? "flex-start" : "flex-end";
}

function ActionPill({ label, hint, primary, onPress }: { label: string; hint?: string; primary: boolean; onPress: () => void }) {
  const c = useColours();
  const align = useAwayFromLogButton();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      style={{ alignSelf: align, minHeight: 44, paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: radius.pill, justifyContent: "center", backgroundColor: primary ? c.accent : c.accentSoft }}
    >
      <Text variant="label" style={{ color: primary ? c.onAccent : c.accentText }}>{label}</Text>
    </PressableScale>
  );
}

function BriefRow({ item, primary, extra, onAction }: { item: BriefItem; primary: boolean; extra?: string | null; onAction: (a: BriefAction) => void }) {
  const line = extra ? `${item.line} ${extra}` : item.line;
  return (
    <View style={{ flexDirection: "row", gap: space.md, alignItems: "flex-start" }}>
      <View style={{ paddingTop: 2 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <CoreIcon core={AREA_CORE[item.area]} size={28} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: space.sm }}>
        <View accessible accessibilityLabel={t("todayBrief:screen.rowLabel", { title: item.title, line })}>
          <Text variant="bodyStrong">{item.title}</Text>
          <Text variant="caption" tone="muted">{item.line}</Text>
          {extra ? <Text variant="caption" tone="muted">{extra}</Text> : null}
        </View>
        <ActionPill label={item.actionLabel} primary={primary} onPress={() => onAction(item.action)} />
      </View>
    </View>
  );
}

/** The brief: what the coach wants today, the one tip, and the way to ask the coach. */
export function BriefCard({ brief, onAction, onAskCoach, proteinLine }: { brief: TodayBrief; onAction: (a: BriefAction) => void; onAskCoach: () => void; proteinLine?: string | null }) {
  const c = useColours();
  return (
    <Card style={{ borderRadius: radius.hero, gap: space.lg }}>
      <View style={{ gap: space.xs }} accessible accessibilityRole="header" accessibilityLabel={`${brief.heading}. ${brief.line}`}>
        <Text variant="label" tone="muted">{t("todayBrief:screen.planLabel")}</Text>
        <Text variant="heading">{brief.heading}</Text>
        <Text tone="muted">{brief.line}</Text>
      </View>
      {brief.items.length > 0 ? (
        <View style={{ gap: space.lg }}>
          {brief.items.map((item, i) => (
            <BriefRow key={item.id} item={item} primary={i === brief.items.findIndex((x) => x.id !== "rest")}extra={item.id === "food" ? proteinLine : null} onAction={onAction} />
          ))}
        </View>
      ) : null}
      {brief.suggestion ? (
        <View style={{ backgroundColor: c.surface2, borderRadius: radius.inner, padding: space.lg, gap: space.sm }}>
          <View accessible accessibilityLabel={`${t("todayBrief:screen.suggestionLabel")}. ${brief.suggestion.text}`}>
            <Text variant="label" tone="muted">{t("todayBrief:screen.suggestionLabel")}</Text>
            <Text variant="bodyStrong">{brief.suggestion.text}</Text>
          </View>
          <ActionPill label={brief.suggestion.actionLabel} primary={false} onPress={() => onAction(brief.suggestion!.action)} />
        </View>
      ) : null}
      <Pressable
        onPress={onAskCoach}
        accessibilityRole="button"
        accessibilityLabel={t("todayBrief:screen.askCoach")}
        accessibilityHint={t("todayBrief:screen.askCoachHint")}
        style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 48, borderTopWidth: 1, borderTopColor: c.border, paddingTop: space.md }, pressed && { opacity: 0.6 }]}
      >
        <View style={{ width: 32, height: 32, borderRadius: radius.pill, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center" }}>
          <MessageCircleQuestionMark size={18} color={c.accentText} />
        </View>
        <Text variant="bodyStrong" style={{ flex: 1, color: c.accentText }}>{t("todayBrief:screen.askCoach")}</Text>
        <ChevronRight size={18} color={c.textMuted} />
      </Pressable>
    </Card>
  );
}

const HINT_KEY = "4core.today-brief.cores-hint.v1";

/** The 4 Cores hint: shown until dismissed once, kept on this phone. */
export function useCoresHint(): { show: boolean; dismiss: () => void } {
  const [seen, setSeen] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(HINT_KEY).then((v) => live && setSeen(v === "1")).catch(() => live && setSeen(false));
    return () => {
      live = false;
    };
  }, []);
  return {
    show: seen === false,
    dismiss: () => {
      setSeen(true);
      void AsyncStorage.setItem(HINT_KEY, "1").catch(() => undefined);
    },
  };
}

/** The 4 Cores, as the score of today's plan, with the one-time hint above the rings. */
export function CoresScoreCard({ values, loading, settled, hint }: { values: Record<CoreKey, number>; loading: boolean; settled: boolean; hint: { show: boolean; dismiss: () => void } }) {
  const c = useColours();
  const { fontScale } = useWindowDimensions();
  const { logButtonSide } = useDisplay();
  const columns = tileColumns(fontScale);
  // The hint's Got it sits at its row's end: keep it clear of the + button, as the Next up card's header does.
  const inset = logButtonRowInset(logButtonSide, space.lg + space.xl);
  return (
    <Card style={{ alignItems: "stretch", gap: space.xl, borderRadius: radius.hero }}>
      <View style={{ gap: space.xs }}>
        <Text variant="heading" accessibilityRole="header">{t("screens:tabs.today.your4Cores")}</Text>
        <Text variant="caption" tone="muted">{t("todayBrief:screen.coresScore")}</Text>
      </View>
      {hint.show ? (
        <View style={{ backgroundColor: c.accentSoft, borderRadius: radius.inner, padding: space.lg, gap: space.sm }}>
          <Text variant="caption" style={{ color: c.text }}>{CORES_HINT.body}</Text>
          <View style={{ paddingStart: inset.left, paddingEnd: inset.right }}>
            <Pressable onPress={hint.dismiss} accessibilityRole="button" accessibilityLabel={CORES_HINT.dismiss} accessibilityHint={t("todayBrief:screen.dismissHint")} hitSlop={8} style={({ pressed }) => [{ alignSelf: "flex-start", minHeight: 44, justifyContent: "center" }, pressed && { opacity: 0.6 }]}>
              <Text variant="label" style={{ color: c.accentText }}>{CORES_HINT.dismiss}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
      <CoreRings values={values} settled={settled} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: space.md }}>
        {CORE_ORDER.map(({ key, name }) => (
          <PressableScale
            key={key}
            onPress={() => router.push({ pathname: "/core/[id]", params: { id: key } })}
            accessibilityRole="button"
            accessibilityLabel={t("screens:tabs.today.percent", { name, value: Math.round(values[key]) })}
            accessibilityHint={t("screens:tabs.today.showsWhatFillsIt")}
            style={{ width: columns === 1 ? "100%" : "50%", flexDirection: "row", alignItems: "center", gap: space.sm, paddingVertical: space.xs }}
          >
            <CoreIcon core={key} size={30} />
            <View style={{ flex: 1, minWidth: 0 }}>
              {loading ? <Bone width={52} height={22} style={{ marginVertical: 2 }} /> : <CountUp value={values[key]} format="percent" style={{ fontSize: 20, lineHeight: 26 }} />}
              <Text variant="caption" tone="muted" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{name}</Text>
            </View>
          </PressableScale>
        ))}
      </View>
    </Card>
  );
}

/** The whole brief layout, shared by Today and its dev preview. `below` is what is there today: Getting started, Metrics. */
export function TodayBriefLayout({ greeting, dateLabel, brief, onAction, onAskCoach, proteinLine, cores, below }: {
  greeting: ReactNode;
  dateLabel: string;
  brief: TodayBrief | null;
  onAction: (a: BriefAction) => void;
  onAskCoach: () => void;
  proteinLine?: string | null;
  cores: ReactNode;
  below?: ReactNode;
}) {
  return (
    <>
      {greeting}
      <Text variant="label" tone="muted" style={{ marginTop: -space.sm }}>{dateLabel}</Text>
      {brief ? <BriefCard brief={brief} onAction={onAction} onAskCoach={onAskCoach} proteinLine={proteinLine} /> : <Bone width="100%" height={260} radius={radius.hero} />}
      {cores}
      {below}
    </>
  );
}
