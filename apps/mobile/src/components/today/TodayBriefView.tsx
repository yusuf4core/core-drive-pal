// Today as the coach's daily brief (behind FEATURES.todayBrief), the drawing: the day as one short plan across Train and
// Fuel, then the 4 Cores as the score of that plan, with a one-time note on what fills each Core. Draws only from its
// props: the brief itself is packages/core/src/today-brief.ts, and the screen (TodayBriefScreen) or the dev preview
// says what each action does, which side the + is on and whether the note shows. No account, storage or navigation
// here, so the preview can draw it from made-up state.
import { t } from "@/lib/i18n";
import { locale } from "@4core/core/i18n";
import { DEFAULT_LOG_BUTTON_SIDE, logButtonRowInset, tileColumns, type LogButtonSide } from "@4core/core/display";
import { spokenLine } from "@4core/core/spoken-text";
import { CORES_HINT, type BriefAction, type BriefItem, type TodayBrief } from "@4core/core/today-brief";
import { CalendarDays, MessageCircleQuestionMark } from "lucide-react-native";
import { createContext, useContext, type ReactNode } from "react";
import { I18nManager, Pressable, useWindowDimensions, View } from "react-native";
import { CoreIcon } from "@/components/CoreIcon";
import { CORE_ORDER, CoreRings } from "@/components/CoreRings";
import { Bone, Button, Card, ChevronRight, CountUp, PressableScale, radius, space, Text, useColours, type CoreKey } from "@/ui";

const AREA_CORE: Record<Exclude<BriefItem["area"], "week">, CoreKey> = { train: "performance", fuel: "energy", water: "hydration", recovery: "recovery" };

/** The side the + button floats on, given by whoever draws the layout (the member's setting, or the preview's). */
const LogButtonSideContext = createContext<LogButtonSide>(DEFAULT_LOG_BUTTON_SIDE);

/**
 * Padding that keeps a row's end clear of the floating + button, as start and end. The + sits on a physical side
 * (`logButtonSide`), so under right to left its clearance moves to the other logical end.
 */
export function logButtonClearance(side: LogButtonSide, outerInset: number): { paddingStart: number; paddingEnd: number } {
  const inset = logButtonRowInset(side, outerInset);
  return I18nManager.isRTL ? { paddingStart: inset.right, paddingEnd: inset.left } : { paddingStart: inset.left, paddingEnd: inset.right };
}

export function todayDateLabel(now = new Date()) {
  return now.toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" });
}

/**
 * Action buttons sit under their words, on the side away from the + button, so the + never covers one at any text size
 * or scroll position. `flex-start` is the start side, which is the right under right to left.
 */
function useAwayFromLogButton(): "flex-start" | "flex-end" {
  const logButtonSide = useContext(LogButtonSideContext);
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

/** The food row's other way to log the same meal: a text button beside its pill, so the meal has one place. */
function AltButton({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColours();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [{ minHeight: 44, justifyContent: "center", paddingHorizontal: space.xs }, pressed && { opacity: 0.6 }]}>
      <Text variant="label" style={{ color: c.accentText }}>{label}</Text>
    </Pressable>
  );
}

function RowIcon({ area }: { area: BriefItem["area"] }) {
  const c = useColours();
  if (area === "week") {
    // The plan's week: not a Core, so not a Core's icon.
    return (
      // As wide as a Core's icon, so every row's words line up.
      <View style={{ width: 24, height: 24, marginVertical: 2, borderRadius: radius.pill, backgroundColor: c.surface2, alignItems: "center", justifyContent: "center" }}>
        <CalendarDays size={14} color={c.textMuted} />
      </View>
    );
  }
  return <CoreIcon core={AREA_CORE[area]} size={28} />;
}

function BriefRow({ item, primary, onAction }: { item: BriefItem; primary: boolean; onAction: (a: BriefAction) => void }) {
  const align = useAwayFromLogButton();
  const label = [item.title, item.line, item.detail].filter(Boolean).join(". ");
  return (
    <View style={{ flexDirection: "row", gap: space.md, alignItems: "flex-start" }}>
      <View style={{ paddingTop: 2 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <RowIcon area={item.area} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: space.sm }}>
        <View accessible accessibilityLabel={label}>
          <Text variant="bodyStrong">{item.title}</Text>
          <Text variant="caption" tone="muted">{item.line}</Text>
          {item.detail ? <Text variant="caption" tone="muted">{item.detail}</Text> : null}
        </View>
        {item.action && item.actionLabel ? (
          <View style={{ flexDirection: align === "flex-start" ? "row" : "row-reverse", flexWrap: "wrap", alignItems: "center", gap: space.sm }}>
            <ActionPill label={item.actionLabel} primary={primary} onPress={() => onAction(item.action!)} />
            {item.alt ? <AltButton label={item.alt.label} onPress={() => onAction(item.alt!.action)} /> : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** The brief: what the coach wants today, the one tip, and the way to ask the coach. */
export function BriefCard({ brief, onAction, onAskCoach }: { brief: TodayBrief; onAction: (a: BriefAction) => void; onAskCoach: () => void }) {
  const c = useColours();
  const primaryIndex = brief.items.findIndex((x) => x.action !== null);
  return (
    <Card style={{ borderRadius: radius.hero, gap: space.lg }}>
      <View style={{ gap: space.xs }} accessible accessibilityRole="header" accessibilityLabel={spokenLine(brief.heading, brief.line)}>
        <Text variant="label" tone="muted">{t("todayBrief:screen.planLabel")}</Text>
        <Text variant="heading">{brief.heading}</Text>
        <Text tone="muted">{brief.line}</Text>
      </View>
      {brief.items.length > 0 ? (
        <View style={{ gap: space.lg }}>
          {brief.items.map((item, i) => (
            <BriefRow key={item.id} item={item} primary={i === primaryIndex} onAction={onAction} />
          ))}
        </View>
      ) : null}
      {brief.suggestion ? (
        <View style={{ backgroundColor: c.surface2, borderRadius: radius.inner, padding: space.lg, gap: space.sm }}>
          <View accessible accessibilityLabel={spokenLine(t("todayBrief:screen.suggestionLabel"), brief.suggestion.text)}>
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

/** When the brief could not load (no connection and nothing saved): one line and Try again, never an endless skeleton. */
export function BriefError({ onRetry, retrying }: { onRetry: () => void; retrying: boolean }) {
  return (
    <Card style={{ borderRadius: radius.hero, gap: space.md }}>
      <Text>{t("todayBrief:screen.loadError")}</Text>
      <Button label={t("todayBrief:screen.retry")} variant="secondary" loading={retrying} disabled={retrying} onPress={onRetry} />
    </Card>
  );
}

/** The 4 Cores, as the score of today's plan, with the one-time note above the rings. */
export function CoresScoreCard({ values, loading, settled, hint, onOpenCore }: { values: Record<CoreKey, number>; loading: boolean; settled: boolean; hint: { show: boolean; dismiss: () => void }; onOpenCore: (core: CoreKey) => void }) {
  const c = useColours();
  const { fontScale } = useWindowDimensions();
  const columns = tileColumns(fontScale);
  // The note's Got it sits at its row's end: keep it clear of the + button.
  const clearance = logButtonClearance(useContext(LogButtonSideContext), space.lg + space.xl);
  return (
    <Card style={{ alignItems: "stretch", gap: space.xl, borderRadius: radius.hero }}>
      <View style={{ gap: space.xs }}>
        <Text variant="heading" accessibilityRole="header">{t("screens:tabs.today.your4Cores")}</Text>
        <Text variant="caption" tone="muted">{t("todayBrief:screen.coresScore")}</Text>
      </View>
      {hint.show ? (
        <View style={{ backgroundColor: c.accentSoft, borderRadius: radius.inner, padding: space.lg, gap: space.sm }}>
          <Text variant="caption" style={{ color: c.text }}>{CORES_HINT.body}</Text>
          <View style={clearance}>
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
            onPress={() => onOpenCore(key)}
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

/**
 * The whole brief layout, shared by Today and its dev preview. `below` is what is there today: Getting started, Metrics.
 * With no brief: the error card when `error` is given, else a skeleton while it loads.
 */
export function TodayBriefLayout({ logButtonSide, greeting, dateLabel, brief, error, onAction, onAskCoach, cores, below }: {
  logButtonSide: LogButtonSide;
  greeting: ReactNode;
  dateLabel: string;
  brief: TodayBrief | null;
  error?: { onRetry: () => void; retrying: boolean } | null;
  onAction: (a: BriefAction) => void;
  onAskCoach: () => void;
  cores: ReactNode;
  below?: ReactNode;
}) {
  return (
    <LogButtonSideContext.Provider value={logButtonSide}>
      {greeting}
      <Text variant="label" tone="muted" style={{ marginTop: -space.sm }}>{dateLabel}</Text>
      {brief ? <BriefCard brief={brief} onAction={onAction} onAskCoach={onAskCoach} /> : error ? <BriefError {...error} /> : <Bone width="100%" height={260} radius={radius.hero} />}
      {cores}
      {below}
    </LogButtonSideContext.Provider>
  );
}
