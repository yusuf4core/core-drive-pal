// The end of Today's header with either proposal on: the bell (FEATURES.notificationsInbox) and the level as words
// (FEATURES.headerLevel), then the streak and the avatar as on every tab. Each piece has a drawn-only form, so the
// development preview shows made-up values. With both flags off, Today uses TabStack's own header and none of this is
// drawn. The coach stays at the start, as on every tab.
import { headerLevel } from "@4core/core/inbox";
import { router } from "expo-router";
import { Bell } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { HeaderActionsView } from "@/components/TabStack";
import { useInboxLive, useInboxNew } from "@/data/inbox";
import { useGameState } from "@/data/queries";
import { t } from "@/lib/i18n";
import { radius, space, Text, useColours } from "@/ui";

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
      style={({ pressed }) => [{ width: 44, height: 44, borderRadius: radius.pill, backgroundColor: c.surface2, alignItems: "center", justifyContent: "center" }, pressed && { opacity: 0.7 }]}
    >
      <Bell size={20} color={c.text} />
      {hasNew ? (
        <View
          testID="inbox-dot"
          style={{ position: "absolute", top: 8, end: 9, width: 11, height: 11, borderRadius: radius.pill, backgroundColor: c.accentMark, borderWidth: 1.5, borderColor: c.surface2 }}
        />
      ) : null}
    </Pressable>
  );
}

/**
 * The level as words in the header's text colour ("Level 7"): no shape or core colour, so it never reads as one of the
 * 4 Cores, and lighter than the streak's number beside it. Opens how levels work.
 */
export function LevelButton({ level }: { level: number | null | undefined }) {
  const shown = headerLevel(level);
  return (
    <Pressable
      testID="header-level"
      onPress={() => router.push({ pathname: "/how/[topic]", params: { topic: "xp" } })}
      accessibilityRole="button"
      accessibilityLabel={shown.label}
      accessibilityHint={t("inbox:level.hint")}
      hitSlop={4}
      style={({ pressed }) => [{ height: 44, minWidth: 44, justifyContent: "center", paddingHorizontal: space.xxs }, pressed && { opacity: 0.6 }]}
    >
      <Text variant="label" maxFontSizeMultiplier={1.2} numberOfLines={1}>{shown.text}</Text>
    </Pressable>
  );
}

export type TodayHeaderEndProps = {
  /** The bell, with the inbox on. */
  bell?: { hasNew: boolean; onPress: () => void } | null;
  /** The level, with headerLevel on (undefined while game state loads: Level 1). */
  level?: { value: number | null | undefined } | null;
  days: number;
  initial?: string;
};

/** The bell, then the level, then the streak and the avatar: the bell sits beside the streak when the level is off. */
export function TodayHeaderEndView({ bell, level, days, initial }: TodayHeaderEndProps) {
  return (
    <HeaderActionsView days={days} {...(initial ? { initial } : {})}>
      {bell ? <InboxBellButton hasNew={bell.hasNew} onPress={bell.onPress} /> : null}
      {level ? <LevelButton level={level.value} /> : null}
    </HeaderActionsView>
  );
}

const openInbox = () => router.push("/inbox");

function WithBell({ showLevel }: { showLevel: boolean }) {
  useInboxLive();
  const hasNew = useInboxNew();
  const game = useGameState().data;
  return <TodayHeaderEndView bell={{ hasNew, onPress: openInbox }} level={showLevel ? { value: game?.level } : null} days={game?.streak_days ?? 0} />;
}

function LevelOnly() {
  const game = useGameState().data;
  return <TodayHeaderEndView level={{ value: game?.level }} days={game?.streak_days ?? 0} />;
}

/** Today's header end for the flags that are on. Only drawn when at least one is. */
export function TodayHeaderEnd({ bell, level }: { bell: boolean; level: boolean }) {
  return bell ? <WithBell showLevel={level} /> : level ? <LevelOnly /> : null;
}
