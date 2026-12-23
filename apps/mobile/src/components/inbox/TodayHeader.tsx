// Today's header with the notifications inbox on (FEATURES.notificationsInbox): the coach and the bell at the start,
// the level beside the streak and the avatar at the end. Each piece has a drawn-only form, so the development preview
// shows made-up values. With the flag off, Today uses TabStack's own header and none of this is drawn.
import { headerLevel } from "@4core/core/inbox";
import { hexPath } from "@4core/core/hex";
import { router } from "expo-router";
import { Bell } from "lucide-react-native";
import { Pressable, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { CoachButton } from "@/components/CoachButton";
import { HeaderActionsView } from "@/components/TabStack";
import { useInboxNew } from "@/data/inbox";
import { useGameState } from "@/data/queries";
import { t } from "@/lib/i18n";
import { radius, space, Text, useColours } from "@/ui";

/** The bell: one round button, the size of the coach button beside it, with a dot (never a number) when something is new. */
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
      style={({ pressed }) => [{ width: 44, height: 44, borderRadius: radius.pill, backgroundColor: c.surface2, alignItems: "center", justifyContent: "center" }, pressed && { opacity: 0.7 }]}
    >
      <Bell size={20} color={c.text} />
      {hasNew ? (
        <View
          testID="inbox-dot"
          style={{ position: "absolute", top: 10, end: 11, width: 9, height: 9, borderRadius: radius.pill, backgroundColor: c.accentMark, borderWidth: 1.5, borderColor: c.surface2 }}
        />
      ) : null}
    </Pressable>
  );
}

/** The level as number then hexagon, in the streak's style (number then flame). Opens how levels work. */
export function LevelButton({ level }: { level: number | null | undefined }) {
  const c = useColours();
  const shown = headerLevel(level);
  return (
    <Pressable
      testID="header-level"
      onPress={() => router.push({ pathname: "/how/[topic]", params: { topic: "xp" } })}
      accessibilityRole="button"
      accessibilityLabel={shown.label}
      accessibilityHint={t("inbox:level.hint")}
      hitSlop={4}
      style={({ pressed }) => [pressed && { opacity: 0.6 }]}
    >
      {/* Narrower than the streak's padding, so a 3-digit level and a 4-digit streak still fit the smallest phone at the
          largest text size instead of folding into the header's overflow menu. hitSlop keeps the target 44 pt wide. */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.xxs, height: 44, minWidth: 44, justifyContent: "center", paddingHorizontal: space.xxs }}>
        <Text variant="data" maxFontSizeMultiplier={1.2} style={{ fontSize: 18 }}>{shown.level}</Text>
        <Svg width={20} height={20} viewBox="0 0 20 20">
          <Path d={hexPath(8, 10)} fill="none" stroke={c.accentMark} strokeWidth={2} strokeLinejoin="round" />
        </Svg>
      </View>
    </Pressable>
  );
}

export function TodayHeaderStartView({ hasNew, onBell }: { hasNew: boolean; onBell: () => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
      <CoachButton />
      <InboxBellButton hasNew={hasNew} onPress={onBell} />
    </View>
  );
}

export function TodayHeaderEndView({ level, days, initial }: { level: number | null | undefined; days: number; initial?: string }) {
  return (
    <HeaderActionsView days={days} {...(initial ? { initial } : {})}>
      <LevelButton level={level} />
    </HeaderActionsView>
  );
}

const openInbox = () => router.push("/inbox");

export function TodayHeaderStart() {
  return <TodayHeaderStartView hasNew={useInboxNew()} onBell={openInbox} />;
}

export function TodayHeaderEnd() {
  const game = useGameState().data;
  return <TodayHeaderEndView level={game?.level} days={game?.streak_days ?? 0} />;
}
