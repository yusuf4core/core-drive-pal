// Two proposals, each behind its own flag, both off: the notifications inbox (FEATURES.notificationsInbox, the bell
// and the list) and the level as words in Today's header (FEATURES.headerLevel). With both off the app is main as it
// was: every tab's header is TabStack's own (the coach at the start; streak and avatar at the end, drawn exactly as
// main drew them), the inbox screen is not registered and sends anyone who reaches it to Today, lib/push.ts is main's,
// and nothing else reads the inbox.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { FEATURES } from "../src/lib/features";

const src = join(import.meta.dir, "..", "src");
const read = (path: string) => readFileSync(join(src, path), "utf8");
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]));

// Main's HeaderActions, from its return on: HeaderActionsView must draw exactly this.
const MAIN_HEADER_ACTIONS = `  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
      {children}
      <Pressable
        onPress={() => router.push("/streak")}
        accessibilityRole="button"
        accessibilityLabel={t("screens:components.tabStack.dayStreak", { days })}
        accessibilityHint={t("screens:components.tabStack.opensYourStreak")}
        hitSlop={4}
        style={({ pressed }) => [pressed && { opacity: 0.6 }]}
      >
        <StreakBadge days={days} bare />
      </Pressable>
      <AvatarButton {...(initial ? { initial } : {})} />
    </View>
  );
}`;

describe("notifications inbox and header level flags", () => {
  test("are both off", () => {
    expect(FEATURES.notificationsInbox).toBe(false);
    expect(FEATURES.headerLevel).toBe(false);
  });

  test("off: Today's layout is TabStack with only its title, as on main", () => {
    const layout = read("app/(tabs)/(today)/_layout.tsx");
    expect(layout).toContain("if (FEATURES.notificationsInbox || FEATURES.headerLevel) {");
    expect(layout).toContain('right={() => <TodayHeaderEnd bell={FEATURES.notificationsInbox} level={FEATURES.headerLevel} />}');
    expect(layout.trim().endsWith('return <TabStack title={t("screens:tabs.todayLayout.today")} />;\n}')).toBe(true);
    expect(layout.match(/TodayHeaderEnd/g)?.length).toBe(2);
  });

  test("TabStack is main's: the coach at the start of every tab, streak and avatar at the end", () => {
    const stack = read("components/TabStack.tsx");
    expect(stack).toContain("export function TabStack({ title, right }: { title: string; right?: () => ReactNode }) {");
    expect(stack).toContain('...(route.name === "index" ? { headerLeft: () => <CoachButton /> } : {}),');
    expect(stack).toContain("headerRight: right ?? (() => <HeaderActions />),");
    expect(stack).toContain("return <HeaderActionsView days={game.data?.streak_days ?? 0}>{children}</HeaderActionsView>;");
    const view = stack.slice(stack.indexOf("export function HeaderActionsView"));
    expect(view.slice(view.indexOf("  return (")).trim()).toBe(MAIN_HEADER_ACTIONS.trim());
    // The avatar keeps the member's own initial unless a preview passes one.
    expect(read("components/AvatarButton.tsx")).toContain('const initial = shown ?? ((profile?.first_name ?? "").trim().charAt(0).toUpperCase() || "4");');
  });

  test("lib/push.ts is main's: the inbox refresh lives in the flagged header, not in the push code", () => {
    const push = read("lib/push.ts");
    expect(push).toContain("export async function openTogether(path: string): Promise<void> {");
    expect(push).not.toMatch(/inbox|FEATURES|addNotificationReceivedListener|AppState|invalidateQueries/);
    const header = read("components/inbox/TodayHeader.tsx");
    expect(header.match(/useInboxLive\(\)/g)?.length).toBe(1);
    expect(header).toMatch(/function WithBell\(\{ showLevel \}: \{ showLevel: boolean \}\) \{\n  useInboxLive\(\);/);
    expect(header).toContain("return bell ? <WithBell showLevel={level} /> : level ? <LevelOnly /> : null;");
  });

  test("the level is words with no hexagon or core colour", () => {
    const header = read("components/inbox/TodayHeader.tsx");
    expect(header).not.toMatch(/hexPath|react-native-svg|coreColours/);
    expect(header).toContain("<Text variant=\"label\" maxFontSizeMultiplier={1.2} numberOfLines={1}>{shown.text}</Text>");
  });

  test("an age not known yet counts as under 18, and the bell's dot waits for the inbox and the profile", () => {
    const data = read("data/inbox.ts");
    expect(data).toContain('const minor = !profile || profile.age_band === "16-17";');
    expect(data).toContain("pending: query.isPending || !profile,");
    expect(data).toContain("return !pending && seenAt !== undefined && inboxHasNew(rows, seenAt);");
  });

  test("off: the inbox screen is not registered and redirects to Today", () => {
    expect(read("app/_layout.tsx")).toContain('{FEATURES.notificationsInbox && <Stack.Screen name="inbox/index"');
    expect(read("app/inbox/index.tsx")).toContain('if (!FEATURES.notificationsInbox) return <Redirect href="/" />;');
  });

  test("nothing outside the inbox, its header and its preview reads the inbox", () => {
    const allowed = new Set(["app/inbox/index.tsx", "app/dev/inbox.tsx", "components/inbox/TodayHeader.tsx", "components/inbox/InboxList.tsx", "data/inbox.ts", "lib/inbox-seen.ts", "lib/inbox-open.ts", "app/(tabs)/(today)/_layout.tsx"]);
    const readers = files(src).map((f) => relative(src, f)).filter((f) => /\.(tsx?)$/.test(f) && /@\/data\/inbox|@\/components\/inbox|getInbox|@\/lib\/inbox-/.test(readFileSync(join(src, f), "utf8")));
    expect(readers.filter((f) => !allowed.has(f))).toEqual([]);
  });

  test("the preview is for development builds only", () => {
    expect(read("app/dev/inbox.tsx")).toContain('if (!__DEV__) return <Redirect href="/" />;');
    expect(read("app/_layout.tsx")).toContain('{__DEV__ && <Stack.Screen name="dev/inbox" />}');
  });
});
