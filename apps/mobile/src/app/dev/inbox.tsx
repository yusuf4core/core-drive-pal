// Development only: the notifications inbox and Today's header with the bell and the level, from made-up members and
// numbers, to check light, dark and every text size without an account. Works with FEATURES.notificationsInbox off.
// Open fourcore://dev/inbox?view= one of:
//   empty, rows, new, many, loading, failed, under18 (the inbox)
//   header (bell and level), header-dot (something new), header-long (the longest streak and level numbers)
import { currentLanguage } from "@4core/core/i18n";
import { inboxRows, type InboxContext, type InboxItem } from "@4core/core/inbox";
import { DEFAULT_NOTIFICATIONS } from "@4core/core/preferences";
import { Redirect, Stack, useLocalSearchParams } from "expo-router";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Platform } from "react-native";
import { CoreRings } from "@/components/CoreRings";
import { InboxList } from "@/components/inbox/InboxList";
import { TodayHeaderEndView, TodayHeaderStartView } from "@/components/inbox/TodayHeader";
import { GreetingTitle } from "@/components/today/GreetingTitle";
import { t } from "@/lib/i18n";
import { Card, fonts, radius, Screen, space, Text, useColours, useScheme } from "@/ui";

type View_ = "empty" | "rows" | "new" | "many" | "loading" | "failed" | "under18" | "header" | "header-dot" | "header-long";

// A fixed afternoon, so times and groups read the same in every screenshot.
const NOW = Date.UTC(2027, 0, 14, 15, 40);
const min = (m: number) => new Date(NOW - m * 60_000).toISOString();
const sent = (id: string, kind: string, payload: Record<string, unknown>, minutesAgo: number): InboxItem => ({ id, kind, payload, createdAt: min(minutesAgo + 1), sentAt: min(minutesAgo) });

const ITEMS: InboxItem[] = [
  sent("1", "message", { from: "sam", chat: "c1" }, 6),
  sent("2", "challenge", { type: "one_on_one_invite", from: "priya", metric: "workouts" }, 48),
  sent("3", "nudge", { from: "jordan" }, 130),
  sent("4", "league_result", { tier: "Gold", outcome: "promoted", rank: 2 }, 60 * 16),
  sent("5", "group_joined", { from: "alex", group: "g1" }, 60 * 26),
  sent("6", "friend_request", { from: "kit" }, 60 * 50),
  sent("7", "comment", { from: "sam", post: "p1" }, 60 * 75),
  sent("8", "warning", {}, 60 * 100),
];
const MANY: InboxItem[] = Array.from({ length: 60 }, (_, i) => {
  const kinds: Array<[string, Record<string, unknown>]> = [["message", { from: "sam", chat: "c1" }], ["nudge", { from: "jordan" }], ["comment", { from: "priya", post: "p1" }], ["friend_accepted", { from: "alex" }]];
  const [kind, payload] = kinds[i % kinds.length]!;
  return sent(`m${i}`, kind, payload, 9 + i * 150);
});

const context = (minor: boolean): InboxContext => ({
  lang: currentLanguage(),
  minor,
  prefs: minor ? { ...DEFAULT_NOTIFICATIONS, socialChosen: false } : DEFAULT_NOTIFICATIONS,
  blocked: new Set(),
  names: new Map([["sam", "Sam"], ["priya", "Priya"], ["jordan", "Jordan"], ["alex", "Alex"], ["kit", "Kit"]]),
  groups: new Map([["g1", "Saturday Runners"]]),
  myGroups: new Set(["g1"]),
  chats: new Set(["c1"]),
  friends: new Set(["sam", "priya", "jordan", "alex"]),
});

const nothing = () => undefined;

export default function InboxPreview() {
  const c = useColours();
  const scheme = useScheme();
  const params = useLocalSearchParams<{ view?: View_ }>();
  if (!__DEV__) return <Redirect href="/" />;
  const view: View_ = params.view ?? "rows";
  const ios = Platform.OS === "ios";
  const header = {
    headerShown: true,
    headerTransparent: ios,
    headerBlurEffect: ios && !isLiquidGlassAvailable() ? ("systemChromeMaterial" as const) : undefined,
    headerShadowVisible: false,
    headerLargeTitleShadowVisible: false,
    headerTintColor: c.text,
    headerStyle: ios ? undefined : { backgroundColor: c.bg },
    headerTitleStyle: { fontFamily: fonts.display, color: c.text },
    headerLargeTitleStyle: { fontFamily: fonts.display, color: c.text },
    contentStyle: { backgroundColor: c.bg },
    statusBarStyle: scheme === "dark" ? ("light" as const) : ("dark" as const),
  };

  if (view.startsWith("header")) {
    const long = view === "header-long";
    return (
      <Screen nativeHeader>
        <Stack.Screen
          options={{
            ...header,
            title: t("screens:tabs.todayLayout.today"),
            headerLargeTitleEnabled: ios,
            headerBackVisible: false,
            headerLeft: () => <TodayHeaderStartView hasNew={view === "header-dot"} onBell={nothing} />,
            headerRight: () => <TodayHeaderEndView level={long ? 120 : 7} days={long ? 1095 : 12} initial="S" />,
          }}
        />
        <GreetingTitle firstName="Sam" now={new Date(2027, 0, 14, 15, 40)} />
        <Text variant="label" tone="muted" style={{ marginTop: -space.sm }}>Thursday 14 January</Text>
        <Card style={{ alignItems: "stretch", gap: space.xl, borderRadius: radius.hero }}>
          <Text variant="heading">{t("screens:tabs.today.your4Cores")}</Text>
          <CoreRings values={{ energy: 62, performance: 40, hydration: 75, recovery: 55 }} />
        </Card>
      </Screen>
    );
  }

  const minor = view === "under18";
  const items = view === "empty" ? [] : view === "many" ? MANY : ITEMS;
  const rows = inboxRows(items, context(minor));
  // "new": the last look was two hours ago. Before any look (rows), everything reads as new and the hint shows.
  const seenBefore = view === "new" ? NOW - 120 * 60_000 : view === "rows" ? null : NOW;
  return (
    <Screen nativeHeader>
      <Stack.Screen options={{ ...header, title: t("inbox:title"), headerBackButtonDisplayMode: "minimal" }} />
      <InboxList
        state={view === "loading" ? "loading" : view === "failed" ? "failed" : "ready"}
        rows={rows}
        seenBefore={seenBefore}
        now={NOW}
        timeZone="Europe/London"
        onOpen={nothing}
        onSettings={nothing}
        onRetry={nothing}
      />
    </Screen>
  );
}
