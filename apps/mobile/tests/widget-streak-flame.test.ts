// The streak flame in the widgets is the app's own flame: lucide's Flame as lucide-react-native ships it, filled in
// Energy with a streak and a muted outline with none. The drawing itself is tested in packages/core (streak-flame).
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { STREAK_FLAME_PATH } from "@4core/core/streak-flame";

const src = (path: string) => readFileSync(join(import.meta.dir, "../src", path), "utf8");
const widgetFiles = readdirSync(join(import.meta.dir, "../src/widgets")).filter((f) => f.endsWith(".tsx"));

describe("the widgets' streak flame", () => {
  it("is lucide's flame exactly as lucide-react-native ships it: one path, the same path data", () => {
    const req = createRequire(join(import.meta.dir, "../package.json"));
    const dist = join(dirname(req.resolve("lucide-react-native/package.json")), "dist");
    // Both builds: Metro bundles the esm one. Every path's data, so a second path in the icon fails too.
    for (const file of ["cjs/icons/flame.js", "esm/icons/flame.mjs"]) {
      const icon = readFileSync(join(dist, file), "utf8");
      expect([...icon.matchAll(/\bd:\s*"([^"]+)"/g)].map((m) => m[1])).toEqual([STREAK_FLAME_PATH]);
      expect([...icon.matchAll(/\[\s*"(path|circle|rect|line|polyline|polygon|ellipse|g)"/g)].map((m) => m[1])).toEqual(["path"]);
    }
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
    // 4 between the flame and the words everywhere, as the app's streak badge: an HStack of its own on both iPhone sizes.
    expect(ios.match(/<HStack spacing=\{4\}>\s*(\{\/\*[^}]*\*\/\}\s*)?\{flame\}/g)?.length).toBe(2);
    const android = src("widgets/TodayCoresAndroid.tsx");
    expect(android.match(/padding\(0, 0, 4, 0\)\]\} \/> : null\}/g)?.length).toBe(2);
    expect(android.match(/tint=\{props\.flame\.filled \? c\.streak : c\.muted\} contentDescription=\{null\}/g)?.length).toBe(2);
  });

  it("reaches every widget as core's ready-made PNG, filled or outline by core's rule, saved safely", () => {
    const lib = src("lib/widget-flame.ts");
    expect(lib).toContain("saveStreakFlame(look, folder)");
    expect(lib).toContain("streakFlameLook(streakDays)");
    expect(lib).toContain('require("expo-widgets").widgetsDirectory');
    // Bytes written as they are, decoded natively: no drawing and no decoding in JavaScript.
    expect(lib).toContain('writeSync(base64, { encoding: "base64" })');
    // The glue hands the sender the real flame and folder; what is sent is run in tests/home-widget-send.test.ts.
    const glue = src("lib/home-widget.ts");
    expect(glue).toContain("flame: widgetFlame,");
    expect(glue).toContain("folder: widgetFlameFolder,");
    const send = src("lib/home-widget-send.ts");
    expect(send).toContain("const flame = d.signedIn ? deps.flame(d.streakDays) : null;");
    expect(send).toContain("props: propsFor(e.props)");
    expect(send).toContain("const props = propsFor(data);");
    // Old flame files go only after the widgets have their new props (afterWidgetUpdate in core, tested there), and
    // the update itself runs inside it, so a failed update deletes nothing.
    const wrap = send.indexOf("afterWidgetUpdate(deps.folder(), given, () => {");
    expect(wrap).toBeGreaterThan(-1);
    for (const call of ["kinds.ios.updateTimeline(", "w.updateSnapshot(props)"]) expect(send.indexOf(call)).toBeGreaterThan(wrap);
    expect(lib).not.toMatch(/staleStreakFlameFiles|\.remove\(old\)/);
  });

  it("is never drawn on the phone: nothing in the app imports the drawing, only the bytes", () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const n of readdirSync(dir)) {
        const p = join(dir, n);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|tsx|js|jsx|mjs)$/.test(n)) files.push(p);
      }
    };
    walk(join(import.meta.dir, "../src"));
    expect(files.length).toBeGreaterThan(100);
    for (const f of files) {
      const code = readFileSync(f, "utf8");
      expect(code).not.toMatch(/streak-flame-draw|@4core\/core\/png\b|core\/src\/png\b|\bstreakFlamePng\b|\bstreakFlameMask\b|\bflattenSvgPath\b|\bencodePng\b/);
    }
    // And core's light module, which the app does import, does not reach the drawing either.
    const core = readFileSync(join(import.meta.dir, "../../../packages/core/src/streak-flame.ts"), "utf8");
    expect(core).not.toMatch(/from "\.\/(streak-flame-draw|png)\.ts"/);
    const generated = readFileSync(join(import.meta.dir, "../../../packages/core/src/streak-flame-png.generated.ts"), "utf8");
    expect(generated.match(/^import .*$/gm)).toEqual(['import type { StreakFlameFile, StreakFlameLook } from "./streak-flame.ts";']);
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
