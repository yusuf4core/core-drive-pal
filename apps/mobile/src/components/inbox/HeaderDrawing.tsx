// The pieces of Today's header with the bell and the level, drawn only from the values given: no data, no cache, no
// navigation. The real header (TodayHeader.tsx) uses the bell and the level from here with real values and real
// taps. The development preview (app/dev/inbox.tsx) draws the whole header from here with made-up values, and its
// buttons do nothing: the streak, avatar and coach are drawn as main's TabStack, AvatarButton and CoachButton draw them
// (tests/inbox-flag.test.ts keeps them the same), without their data or their taps.
import { headerLevel } from "@4core/core/inbox";
import { Bell, MessageCircleQuestionMark } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, View, type Insets } from "react-native";
import { StreakBadge } from "@/components/StreakBadge";
import { t } from "@/lib/i18n";
import { radius, space, Text, useColours } from "@/ui";

/**
 * How far a finger may move from a header button and still press it. The header item tells React Native where it is
 * only when its own size changes, not when UIKit moves it; the bell and the level sit at the start of the header end,
 * which moves whenever something after them changes width (the streak loading, the level), so React Native's idea of
 * where they are can be out by that much. A touch that moves at all outside that stale place is dropped as a drag off
 * the button, and the first tap is lost. A wide allowance keeps the tap.
 */
export const HEADER_PRESS_RETENTION: Insets = { top: 44, bottom: 44, left: 200, right: 200 };

/** The bell's dot: larger than a list dot, in the accent, with a ring in the button's colour so it reads on any glass. */
export const BELL_DOT = 12;

/** The bell: one round button, the size of the avatar beside it, with a dot (never a number) when something is new. */
export function InboxBellButton({ hasNew, onPress }: { hasNew: boolean; onPress: () => void }) {
  const c = useColours();
  return (
    <Pressable
      testID="inbox-bell"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t(hasNew ? "inbox:bell.labelNew" : "inbox:bell.label")}
      accessibilityHint={t("inbox:bell.hint")}
      hitSlop={2}
      pressRetentionOffset={HEADER_PRESS_RETENTION}
      style={({ pressed }) => [{ width: 44, height: 44, borderRadius: radius.pill, backgroundColor: c.surface2, alignItems: "center", justifyContent: "center" }, pressed && { opacity: 0.7 }]}
    >
      <Bell size={20} color={c.text} />
      {hasNew ? (
        <View
          testID="inbox-dot"
          style={{ position: "absolute", top: 7, end: 7, width: BELL_DOT, height: BELL_DOT, borderRadius: radius.pill, backgroundColor: c.accentMark, borderWidth: 2, borderColor: c.surface2 }}
        />
      ) : null}
    </Pressable>
  );
}

/**
 * The level as words in the header's text colour ("Level 7"): no shape or core colour, so it never reads as one of the
 * 4 Cores, and lighter than the streak's number beside it.
 */
export function LevelView({ level, onPress }: { level: number | null | undefined; onPress: () => void }) {
  const shown = headerLevel(level);
  return (
    <Pressable
      testID="header-level"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={shown.label}
      accessibilityHint={t("inbox:level.hint")}
      hitSlop={4}
      pressRetentionOffset={HEADER_PRESS_RETENTION}
      style={({ pressed }) => [{ height: 44, minWidth: 44, justifyContent: "center", paddingHorizontal: space.xxs }, pressed && { opacity: 0.6 }]}
    >
      <Text variant="label" maxFontSizeMultiplier={1.2} numberOfLines={1}>{shown.text}</Text>
    </Pressable>
  );
}

const nothing = () => undefined;

/** The coach button as CoachButton draws it. Does nothing. */
export function CoachDrawing() {
  const c = useColours();
  return (
    <Pressable
      onPress={nothing}
      accessibilityRole="button"
      accessibilityLabel={t("coach:screen.open")}
      hitSlop={2}
      style={({ pressed }) => [{ width: 44, height: 44, borderRadius: radius.pill, backgroundColor: c.surface2, alignItems: "center", justifyContent: "center" }, pressed && { opacity: 0.7 }]}
    >
      <MessageCircleQuestionMark size={20} color={c.text} />
    </Pressable>
  );
}

/** The end of Today's header as HeaderActions draws it, from given values. Every button does nothing. */
export function HeaderEndDrawing({ days, initial, children }: { days: number; initial: string; children?: ReactNode }) {
  const c = useColours();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
      {children}
      <Pressable
        onPress={nothing}
        accessibilityRole="button"
        accessibilityLabel={t("screens:components.tabStack.dayStreak", { days })}
        hitSlop={4}
        style={({ pressed }) => [pressed && { opacity: 0.6 }]}
      >
        <StreakBadge days={days} bare />
      </Pressable>
      <Pressable
        onPress={nothing}
        accessibilityRole="button"
        accessibilityLabel={t("screens:components.avatarButton.profile")}
        hitSlop={2}
        style={({ pressed }) => [{ width: 44, height: 44, borderRadius: radius.pill, backgroundColor: c.accent, alignItems: "center", justifyContent: "center" }, pressed && { opacity: 0.8 }]}
      >
        <Text variant="subheading" maxFontSizeMultiplier={1.2} style={{ color: c.onAccent }}>{initial}</Text>
      </Pressable>
    </View>
  );
}

/** The bell, then the level, then the streak and the avatar, from made-up values, for the development preview. */
export function TodayHeaderEndDrawing({ bell, level, days, initial }: { bell: { hasNew: boolean } | null; level: number | null; days: number; initial: string }) {
  return (
    <HeaderEndDrawing days={days} initial={initial}>
      {bell ? <InboxBellButton hasNew={bell.hasNew} onPress={nothing} /> : null}
      {level !== null ? <LevelView level={level} onPress={nothing} /> : null}
    </HeaderEndDrawing>
  );
}
