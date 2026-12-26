// The streak flame in the widgets is the app's own flame: lucide's Flame as lucide-react-native ships it, filled in
// Energy with a streak and a muted outline with none. The drawing itself is tested in packages/core (streak-flame).
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { STREAK_FLAME_PATH } from "@4core/core/streak-flame";

const src = (path: string) => readFileSync(join(import.meta.dir, "../src", path), "utf8");
const widgetFiles = readdirSync(join(import.meta.dir, "../src/widgets")).filter((f) => f.endsWith(".tsx"));

describe("the widgets' streak flame", () => {
  it("is lucide's flame path exactly as lucide-react-native ships it", () => {
    const req = createRequire(join(import.meta.dir, "../package.json"));
    const icon = readFileSync(join(dirname(req.resolve("lucide-react-native/package.json")), "dist/cjs/icons/flame.js"), "utf8");
    const shipped = icon.match(/\bd:\s*"([^"]+)"/)?.[1];
    expect(shipped).toBe(STREAK_FLAME_PATH);
  });

  it("is never a system symbol or another icon in any widget", () => {
    for (const f of widgetFiles) {
      const code = src(`widgets/${f}`);
      expect(code).not.toMatch(/["'`]flame(\.fill)?["'`]|systemName=["{][^>]*flame/i);
      // A widget that shows the streak draws the app's flame, from its props, before the words.
      if (code.includes("props.streakLine")) {
        expect(code).toContain("props.flame.uri");
        expect(code).not.toMatch(/systemName=/);
        for (const line of code.split("\n").filter((l) => l.includes("{props.streakLine}"))) {
          const before = code.slice(0, code.indexOf(line));
          expect(before.lastIndexOf("props.flame")).toBeGreaterThan(before.lastIndexOf("</Row>"));
        }
      }
    }
  });

  it("colours the flame as the app does: Energy when filled, muted when an outline, with nothing to read", () => {
    const ios = src("widgets/TodayCores.tsx");
    expect(ios).toContain("color={props.flame.filled ? c.streak : c.muted}");
    expect(ios).toContain('renderingMode("template")');
    expect(ios).toContain("accessibilityHidden(true)");
    const android = src("widgets/TodayCoresAndroid.tsx");
    expect(android.match(/tint=\{props\.flame\.filled \? c\.streak : c\.muted\} contentDescription=\{null\}/g)?.length).toBe(2);
  });

  it("reaches every widget from the shared drawing in core, filled or outline by core's rule", () => {
    const lib = src("lib/widget-flame.ts");
    expect(lib).toContain("streakFlamePng(look");
    expect(lib).toContain("streakFlameLook(streakDays)");
    expect(lib).toContain('require("expo-widgets").widgetsDirectory');
    const glue = src("lib/home-widget.ts");
    expect(glue).toContain("flame: widgetFlame(data.streakDays)");
    expect(glue).toContain("flame: widgetFlame(e.props.streakDays)");
  });

  it("is the same drawing the share cards use: core's path, and no flame of their own", () => {
    const scene = src("components/share/scene.ts");
    expect(scene).toContain('import { STREAK_FLAME_PATH } from "@4core/core/streak-flame";');
    expect(scene).toContain("const FLAME = STREAK_FLAME_PATH;");
    // The older lucide flame the cards drew until December 2026.
    expect(scene).not.toContain("M8.5 14.5A2.5 2.5");
    const snap = readFileSync(join(import.meta.dir, "__snapshots__/share-cards.test.ts.snap"), "utf8");
    expect(snap).toContain(`"d": "${STREAK_FLAME_PATH}"`);
    expect(snap).not.toContain("M8.5 14.5A2.5 2.5");
  });

  it("matches the app's own streak flame: lucide's Flame, filled in Energy or a muted outline", () => {
    for (const f of ["components/StreakBadge.tsx", "app/streak.tsx", "components/squad/FriendsTab.tsx"]) {
      const code = src(f);
      expect(code).toMatch(/import \{[^}]*\bFlame\b[^}]*\} from "lucide-react-native"/);
      expect(code).toContain("c.core.energy");
      expect(code).toContain('"transparent"');
    }
  });

  it("is not needed in the Live Activities, which show no streak", () => {
    for (const f of ["widgets/RestActivity.tsx", "widgets/RunActivity.tsx"]) expect(src(f)).not.toMatch(/streak|flame/i);
  });
});
