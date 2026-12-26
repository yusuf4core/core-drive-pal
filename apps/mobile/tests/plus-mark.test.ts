// The 4Core Plus mark options (26 December 2026). Until the owner picks, PLUS_MARK_PICK is null and nothing in the app
// draws a mark. Every option is built from the real 4Core logo, unchanged (FOUR_PATH, the outline the site's favicon
// uses, and the wordmark PNGs the site serves), in its own black or white, with Plus or + in brand purple from tokens.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { FOUR_PATH, outlinePoints } from "@4core/core/launch-mark";
import { COMPACT_BELOW, compactAt, FOUR_BOUNDS, LOGO, PLUS_MARK_OPTIONS, PLUS_MARK_PICK, plusMark, PLUS_WORD } from "../src/components/plus/mark";
import { palette, plusMarkColours, tabIconColours } from "../src/ui/tokens";

const root = join(import.meta.dir, "..");
const repo = join(root, "../..");
const read = (path: string) => readFileSync(join(root, path), "utf8");
function files(path: string): string[] {
  return readdirSync(join(root, path)).flatMap((name) => {
    const rel = `${path}/${name}`;
    return statSync(join(root, rel)).isDirectory() ? files(rel) : [rel];
  });
}
const schemes = ["light", "dark"] as const;

describe("no mark until the owner picks", () => {
  test("the pick is null on main", () => {
    expect(PLUS_MARK_PICK).toBeNull();
  });
  test("no surface names an option itself: each draws the pick, so null draws nothing", () => {
    const users = files("src").filter((f) => /\.tsx$/.test(f) && /<PlusMark\b/.test(read(f)));
    expect(users.length).toBeGreaterThan(0);
    for (const f of users) {
      if (f.endsWith("PlusOffersPreview.tsx")) continue; // the development preview of the options, for the owner
      expect({ file: f, namesOption: /<PlusMark\b[^>]*\boption=/.test(read(f)) }).toEqual({ file: f, namesOption: false });
    }
  });
  test("PlusMark draws the pick, nothing without one, and shows its label as words when it has one", () => {
    const src = read("src/components/plus/PlusMark.tsx");
    expect(src).toContain("createContext<PlusMarkOption | null>(PLUS_MARK_PICK)");
    expect(src).toContain('if (!chosen) return label ? <Text variant="heading">{label}</Text> : null;');
  });
  test("nothing in the app provides another pick: only the component tests do", () => {
    const users = files("src").filter((f) => /\.(ts|tsx)$/.test(f) && /\bPlusMarkPick\b/.test(read(f)));
    expect(users).toEqual(["src/components/plus/PlusMark.tsx"]);
  });
});

describe("the real 4Core logo, unchanged", () => {
  test("FOUR_PATH is the outline of the site's own mark (favicon.svg)", () => {
    expect(readFileSync(join(repo, "apps/site/public/favicon.svg"), "utf8")).toContain(`d="${FOUR_PATH}"`);
  });
  test("the 4 is drawn from FOUR_PATH itself, never a copy of it", () => {
    const src = read("src/components/plus/PlusMark.tsx");
    expect(src).toContain('import { FOUR_PATH } from "@4core/core/launch-mark";');
    expect(src).toContain("<Path d={FOUR_PATH} fill={p.fill} />");
    expect(read("src/components/plus/mark.ts")).not.toContain(FOUR_PATH.slice(0, 40));
  });
  test("the wordmark is the site's own artwork, byte for byte", () => {
    for (const ink of ["black", "white"]) {
      const app = readFileSync(join(repo, `apps/mobile/assets/images/logo-${ink}.png`));
      const site = readFileSync(join(repo, `apps/site/public/logo-${ink}.png`));
      expect(app.equals(site)).toBe(true);
      // 800 by 222: the box the options are laid out in.
      expect([app.readUInt32BE(16), app.readUInt32BE(20)]).toEqual([LOGO.width, LOGO.height]);
    }
    const src = read("src/components/plus/PlusMark.tsx");
    expect(src).toContain('black: require("../../../assets/images/logo-black.png")');
    expect(src).toContain('white: require("../../../assets/images/logo-white.png")');
  });
  test("the 4's bounds are measured from the outline, so it is scaled, never stretched", () => {
    const pts = outlinePoints(FOUR_PATH);
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    expect(FOUR_BOUNDS).toEqual({ x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) });
    for (const option of PLUS_MARK_OPTIONS) {
      for (const compact of [false, true]) {
        for (const p of plusMark(option, "light", compact).parts) {
          if (p.kind === "four") expect(p.transform).toMatch(/^translate\([\d.]+ 0\) scale\([\d.]+\) translate\(-24 -24\)$/);
          if (p.kind === "logo") expect([p.x, p.y, p.width, p.height]).toEqual([0, 0, LOGO.width, LOGO.height]);
        }
      }
    }
  });
});

describe("colours from the tokens", () => {
  test("the logo keeps its own black or white; Plus and + are brand purple", () => {
    expect(plusMarkColours.light.plus).toBe(palette.light.accentText);
    expect(plusMarkColours.light.plus).toBe("#5802ae");
    expect(plusMarkColours.dark.plus).toBe(palette.dark.accentText);
    expect(plusMarkColours.light.badge).toBe(tabIconColours.purple.light);
    expect(plusMarkColours.dark.badge).toBe(tabIconColours.purple.dark);
    expect(plusMarkColours.light.ink).toBe(palette.light.text);
    expect(plusMarkColours.dark.ink).toBe(palette.dark.text);
  });
  test("mark.ts writes no colour of its own: a hex there would pass the checks below whenever it equals a token", () => {
    const src = read("src/components/plus/mark.ts");
    expect(src.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).toEqual([]);
    expect(src.match(/\brgba?\(|\bhsla?\(/g) ?? []).toEqual([]);
    // Its only colours are read from the token, by scheme.
    expect(src).toContain('plusMarkColours[scheme === "dark" ? "dark" : "light"]');
  });
  for (const option of PLUS_MARK_OPTIONS) {
    for (const scheme of schemes) {
      test(`${option}, ${scheme}: every part's colour comes from plusMarkColours`, () => {
        const ink = plusMarkColours[scheme];
        for (const compact of [false, true]) {
          const d = plusMark(option, scheme, compact);
          for (const p of d.parts) {
            if (p.kind === "logo") expect(p.ink).toBe(ink.logo);
            else if (p.kind === "four") expect(p.fill).toBe(ink.ink);
            else expect([ink.plus, ink.badge, ink.onBadge]).toContain(p.fill);
          }
          // Brand purple is in every option.
          expect(d.parts.some((p) => p.kind === "path" && (p.fill === ink.plus || p.fill === ink.badge))).toBe(true);
        }
      });
    }
  }
});

describe("sizes", () => {
  test("the wide options switch to the 4 alone below 24 points; the badge is the same at every size", () => {
    expect(COMPACT_BELOW).toBe(24);
    expect(compactAt(40)).toBe(false);
    expect(compactAt(18)).toBe(true);
    expect(plusMark("wordmark", "light", false).parts[0]!.kind).toBe("logo");
    expect(plusMark("wordmark", "light", true).parts[0]!.kind).toBe("four");
    expect(plusMark("lockup", "light", true).parts[0]!.kind).toBe("four");
    expect(plusMark("badge", "light", false)).toEqual(plusMark("badge", "light", true));
  });
  test("at 40 points every full option fits a 390 point phone inside its margins", () => {
    for (const option of PLUS_MARK_OPTIONS) {
      const d = plusMark(option, "light", false);
      expect((d.width / d.height) * 40).toBeLessThanOrEqual(390 - 40);
    }
  });
  test("PLUS is set at CORE's cap height", () => {
    const part = plusMark("wordmark", "light").parts[1]!;
    expect(part.kind).toBe("path");
    const scale = Number(/scale\(([\d.]+)\)/.exec((part as { transform: string }).transform)![1]);
    expect(PLUS_WORD.cap * scale).toBeCloseTo(LOGO.baseline - LOGO.capTop, 1);
  });
});
