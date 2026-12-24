// One update carries every notification switch, and the server refuses the whole update for a column it does not have
// yet (PGRST204). So the app sends notification_settings only through core's notificationSettingsToSave, which leaves
// out a newer column the account has not shown. This test fails if any file sends every switch in one update again.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
function files(path: string): string[] {
  const full = join(root, path);
  if (statSync(full).isFile()) return [path];
  return readdirSync(full).flatMap((name) => files(join(path, name)));
}
const sources = files("src").filter((f) => /\.(ts|tsx)$/.test(f));
const read = (f: string) => readFileSync(join(root, f), "utf8");

describe("notification switches are saved without columns the server may not have", () => {
  test("no file sends prefsToNotificationSettings to the account", () => {
    expect(sources.filter((f) => /prefsToNotificationSettings\s*\(/.test(read(f)))).toEqual([]);
  });

  test("every notification_settings update goes through notificationSettingsToSave with the columns seen", () => {
    const calls = sources.flatMap((f) => [...read(f).matchAll(/updateNotificationSettings\(\s*db\s*,\s*([^)]*\))/g)].map((m) => ({ f, arg: m[1]! })));
    expect(calls.length).toBeGreaterThan(0);
    for (const c of calls) expect(c.arg).toMatch(/^notificationSettingsToSave\([^,]+,\s*saved\.columns\)$/);
  });

  test("the columns are learned from the rows the account returns, read and saved", () => {
    const prefs = read("src/lib/prefs.ts");
    expect(prefs).toMatch(/learnColumns\(notif\)/);
    expect(prefs).toMatch(/learnColumns\(row\)/);
  });

  test("the Notifications screen shows a newer switch only once the account has its column", () => {
    expect(read("src/app/settings/notifications.tsx")).toMatch(/accountHasSwitch\(type\.id, columns\)/);
  });
});
