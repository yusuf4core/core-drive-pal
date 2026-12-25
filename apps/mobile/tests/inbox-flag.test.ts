// Two proposals, each behind its own flag, both off: the notifications inbox (FEATURES.notificationsInbox, the bell
// and the list) and the level as words in Today's header (FEATURES.headerLevel). With both off the app is main as it
// was: every tab's header is TabStack's own (TabStack.tsx and AvatarButton.tsx are main's, untouched), the inbox
// screen is not registered and sends anyone who reaches it to Today, lib/push.ts is main's apart from one export and
// one line that does nothing with the flag off, Squad keeps main's own section state, and nothing else reads the inbox.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { FEATURES } from "../src/lib/features";

const src = join(import.meta.dir, "..", "src");
const read = (path: string) => readFileSync(join(src, path), "utf8");
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]));

// Main's HeaderActions, whole. TabStack.tsx is main's file; this pins the part the flagged header draws through. The
// streak opens through the one-push guard (push-gate.test.ts), as every tab header item does.
const MAIN_HEADER_ACTIONS = `export function HeaderActions({ children }: { children?: ReactNode }) {
  const game = useGameState();
  const days = game.data?.streak_days ?? 0;
  const go = useOnePush();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
      {children}
      <Pressable
        onPress={() => go("/streak")}
        accessibilityRole="button"
        accessibilityLabel={t("screens:components.tabStack.dayStreak", { days })}
        accessibilityHint={t("screens:components.tabStack.opensYourStreak")}
        hitSlop={4}
        style={({ pressed }) => [pressed && { opacity: 0.6 }]}
      >
        <StreakBadge days={days} bare />
      </Pressable>
      <AvatarButton />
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

  test("TabStack and AvatarButton are main's: the coach at the start of every tab, streak and avatar at the end", () => {
    const stack = read("components/TabStack.tsx");
    expect(stack).toContain("export function TabStack({ title, right }: { title: string; right?: () => ReactNode }) {");
    expect(stack).toContain('...(route.name === "index" ? { headerLeft: () => <CoachButton /> } : {}),');
    expect(stack).toContain("headerRight: right ?? (() => <HeaderActions />),");
    expect(stack).toContain(MAIN_HEADER_ACTIONS);
    expect(stack).not.toMatch(/HeaderActionsView|inbox/i);
    const avatar = read("components/AvatarButton.tsx");
    expect(avatar).toContain("export function AvatarButton() {");
    expect(avatar).toContain('const initial = (profile?.first_name ?? "").trim().charAt(0).toUpperCase() || "4";');
  });

  test("on: the bell and the level sit inside main's HeaderActions, before the streak", () => {
    const header = read("components/inbox/TodayHeader.tsx");
    expect(header).toContain('import { HeaderActions } from "@/components/TabStack";');
    expect(header.match(/<HeaderActions>/g)?.length).toBe(2);
  });

  test("the preview's drawn streak, avatar and coach look as main's do", () => {
    const drawing = read("components/inbox/HeaderDrawing.tsx");
    const avatarStyle = read("components/AvatarButton.tsx").match(/style=\{\(\{ pressed \}\) => \[.*\]\}/)![0];
    const coachStyle = read("components/CoachButton.tsx").match(/style=\{\(\{ pressed \}\) => \[.*\]\}/)![0];
    expect(drawing).toContain(avatarStyle);
    expect(drawing).toContain(coachStyle);
    expect(drawing).toContain('<View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>');
    expect(drawing).toContain("<StreakBadge days={days} bare />");
    expect(drawing).toContain('<Text variant="subheading" maxFontSizeMultiplier={1.2} style={{ color: c.onAccent }}>{initial}</Text>');
  });

  test("lib/push.ts is main's: the inbox refresh lives in the flagged header, not in the push code", () => {
    const push = read("lib/push.ts");
    expect(push).toContain("export async function openTogether(path: string): Promise<void> {");
    // The one other line: a Squad push asks for its section only with the flag on (openSquadPush returns false when off).
    expect(push.match(/openSquadPush/g)?.length).toBe(2);
    expect(push).toContain("    if (openSquadPush(path)) return;\n    const [pathname, query] = path.split(\"?\");");
    // AppState is main's own (it checks the push permission on return to the app); nothing of the inbox listens here.
    expect(push).not.toMatch(/inbox|FEATURES|addNotificationReceivedListener|invalidateQueries/);
    expect(push.match(/AppState/g)?.length).toBe(2);
    const header = read("components/inbox/TodayHeader.tsx");
    expect(header.match(/useInboxLive\(\)/g)?.length).toBe(1);
    expect(header).toMatch(/function WithBell\(\{ showLevel \}: \{ showLevel: boolean \}\) \{\n  useInboxLive\(\);/);
    expect(header).toContain("return bell ? <WithBell showLevel={level} /> : level ? <LevelOnly /> : null;");
  });

  test("the level is words with no hexagon or core colour", () => {
    const drawing = read("components/inbox/HeaderDrawing.tsx");
    expect(drawing).not.toMatch(/hexPath|react-native-svg|coreColours/);
    expect(drawing).toContain("<Text variant=\"label\" maxFontSizeMultiplier={1.2} numberOfLines={1}>{shown.text}</Text>");
  });

  test("the bell: a 44 pt button, a 12 pt dot, and words that say when something is new", () => {
    const drawing = read("components/inbox/HeaderDrawing.tsx");
    expect(drawing).toContain("export const BELL_DOT = 12;");
    expect(drawing).toContain("width: 44, height: 44");
    expect(drawing).toContain('accessibilityLabel={t(hasNew ? "inbox:bell.labelNew" : "inbox:bell.label")}');
    const words = JSON.parse(readFileSync(join(import.meta.dir, "..", "..", "..", "packages", "core", "languages", "en-GB", "inbox.json"), "utf8"));
    expect(words.bell.labelNew).toBe("Notifications, something new");
  });

  test("the bell and the level keep a tap when the header has moved under them", () => {
    const drawing = read("components/inbox/HeaderDrawing.tsx");
    expect(drawing.match(/pressRetentionOffset=\{HEADER_PRESS_RETENTION\}/g)?.length).toBe(2);
  });

  test("an age not known yet counts as under 18, and the bell's dot waits for the inbox and the profile", () => {
    const data = read("data/inbox.ts");
    expect(data).toContain('const minor = !profile || profile.age_band === "16-17";');
    expect(data).toContain("pending: query.isPending || !profile,");
    expect(data).toContain("return !pending && seenAt !== undefined && inboxHasNew(rows, seenAt, unreadChats);");
  });

  test("rows are marked seen only through core's look rule: focused, in the foreground, when the look ends", () => {
    const screen = read("app/inbox/index.tsx");
    expect(screen).toContain("const looking = focused && active;");
    expect(screen).toContain("inboxLookStep(lookRef.current, { looking, ready: !inbox.pending, rows: inbox.rows, seenAt: inbox.seenAt })");
    expect(screen.match(/markInboxSeen\(/g)?.length).toBe(2);
    expect(screen).not.toContain("inboxSeenAt(");
  });

  test("a row that opens a tab goes back to the tabs, never pushes a second copy over the inbox", () => {
    const open = read("lib/inbox-open.ts");
    expect(open).toContain("router.dismissTo({");
    expect(open).not.toContain("router.navigate(");
  });

  test("off: the inbox screen is not registered and redirects to Today", () => {
    expect(read("app/_layout.tsx")).toContain('{FEATURES.notificationsInbox && <Stack.Screen name="inbox/index"');
    expect(read("app/inbox/index.tsx")).toContain('if (!FEATURES.notificationsInbox) return <Redirect href="/" />;');
  });

  test("nothing outside the inbox, its header and its preview reads the inbox", () => {
    const allowed = new Set(["app/inbox/index.tsx", "app/dev/inbox.tsx", "components/inbox/TodayHeader.tsx", "components/inbox/HeaderDrawing.tsx", "components/inbox/InboxList.tsx", "data/inbox.ts", "lib/inbox-seen.ts", "lib/inbox-open.ts", "app/(tabs)/(today)/_layout.tsx"]);
    const readers = files(src).map((f) => relative(src, f)).filter((f) => /\.(tsx?)$/.test(f) && /@\/data\/inbox|@\/components\/inbox|getInbox|@\/lib\/inbox-/.test(readFileSync(join(src, f), "utf8")));
    expect(readers.filter((f) => !allowed.has(f))).toEqual([]);
  });
});
