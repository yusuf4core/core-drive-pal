// On iOS a FullWindowOverlay (react-native-screens) is its own window above the app, and by default it is modal for
// VoiceOver: while it is mounted, nothing beneath it can be read. The toast host's overlay is mounted all the time, so
// a modal default there hid every screen from VoiceOver. Every overlay must say which it is: modal only while it
// covers the whole screen (the Play fair pledge, a full celebration), never for the toast or a Core pop.
import { describe, expect, test } from "bun:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const SRC = join(import.meta.dir, "../src");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? files(full) : /\.tsx?$/.test(name) ? [full] : [];
  });
}

const read = (path: string) => readFileSync(join(SRC, path), "utf8");

describe("full-window overlays and VoiceOver", () => {
  test("every FullWindowOverlay says whether it is modal", () => {
    const uses = files(SRC).flatMap((f) => [...readFileSync(f, "utf8").matchAll(/<FullWindowOverlay\b[^>]*>/g)].map((m) => ({ f, tag: m[0] })));
    expect(uses.length).toBeGreaterThanOrEqual(3);
    for (const { tag } of uses) expect(tag).toContain("unstable_accessibilityContainerViewIsModal");
  });

  test("the toast window, always mounted, is never modal", () => {
    expect(read("ui/Toast.tsx")).toContain("<FullWindowOverlay unstable_accessibilityContainerViewIsModal={false}>");
  });

  test("a celebration is modal only when it covers the screen, the pledge always", () => {
    expect(read("components/celebrate/Celebrations.tsx")).toContain("<FullWindowOverlay unstable_accessibilityContainerViewIsModal={full}>");
    expect(read("components/celebrate/Celebrations.tsx")).toContain("full = false");
    expect(read("components/PlayFair.tsx")).toContain("<FullWindowOverlay unstable_accessibilityContainerViewIsModal>");
  });
});
