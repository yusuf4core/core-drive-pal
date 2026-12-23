// The notifications inbox is a proposal behind FEATURES.notificationsInbox, off. With it off the app is main as it
// was: Today's header is TabStack's own (the coach at the start, streak and avatar at the end), no bell and no level,
// the inbox screen is not registered and sends anyone who reaches it to Today, and nothing else reads the inbox.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { FEATURES } from "../src/lib/features";

const src = join(import.meta.dir, "..", "src");
const read = (path: string) => readFileSync(join(src, path), "utf8");
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]));

describe("notifications inbox flag", () => {
  test("is off", () => {
    expect(FEATURES.notificationsInbox).toBe(false);
  });

  test("off: Today's layout is TabStack with only its title, as on main", () => {
    const layout = read("app/(tabs)/(today)/_layout.tsx");
    const off = layout.slice(layout.indexOf("if (FEATURES.notificationsInbox)"));
    expect(off).toContain('return <TabStack title={t("screens:tabs.todayLayout.today")} />;');
    // The flagged header is reached only through the flag.
    expect(layout.match(/TodayHeaderStart|TodayHeaderEnd/g)?.length).toBe(4);
    expect(layout).toMatch(/if \(FEATURES\.notificationsInbox\) return <TabStack [^\n]*left=\{\(\) => <TodayHeaderStart \/>\} right=\{\(\) => <TodayHeaderEnd \/>\} \/>;/);
  });

  test("TabStack without left or right draws main's header: the coach, then streak and avatar", () => {
    const stack = read("components/TabStack.tsx");
    expect(stack).toContain("headerLeft: left ?? (() => <CoachButton />)");
    expect(stack).toContain("headerRight: right ?? (() => <HeaderActions />)");
    expect(stack).toContain("return <HeaderActionsView days={game.data?.streak_days ?? 0}>{children}</HeaderActionsView>;");
    // The avatar keeps the member's own initial unless a preview passes one.
    expect(read("components/AvatarButton.tsx")).toContain("const initial = shown ?? ((profile?.first_name ?? \"\").trim().charAt(0).toUpperCase() || \"4\");");
  });

  test("off: the inbox screen is not registered and redirects to Today", () => {
    expect(read("app/_layout.tsx")).toContain('{FEATURES.notificationsInbox && <Stack.Screen name="inbox/index"');
    const screen = read("app/inbox/index.tsx");
    expect(screen).toContain('if (!FEATURES.notificationsInbox) return <Redirect href="/" />;');
  });

  test("nothing outside the inbox, its header and its preview reads the inbox", () => {
    const allowed = new Set(["app/inbox/index.tsx", "app/dev/inbox.tsx", "components/inbox/TodayHeader.tsx", "components/inbox/InboxList.tsx", "data/inbox.ts", "lib/inbox-seen.ts", "lib/inbox-open.ts", "app/(tabs)/(today)/_layout.tsx"]);
    const readers = files(src).map((f) => relative(src, f)).filter((f) => /\.(tsx?)$/.test(f) && /@\/data\/inbox|@\/components\/inbox|getInbox|@\/lib\/inbox-/.test(readFileSync(join(src, f), "utf8")));
    expect(readers.filter((f) => !allowed.has(f))).toEqual([]);
  });

  test("the preview is for development builds only", () => {
    const preview = read("app/dev/inbox.tsx");
    expect(preview).toContain('if (!__DEV__) return <Redirect href="/" />;');
    expect(read("app/_layout.tsx")).toContain('{__DEV__ && <Stack.Screen name="dev/inbox" />}');
  });
});
