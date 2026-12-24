// Accessibility follow-ups 2. These pin the source: the role a thing is given, what it is called and what VoiceOver
// can do with it. They do not run VoiceOver, which still needs a pass on a phone.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const src = resolve(import.meta.dir, "../src");
const read = (path: string) => readFileSync(join(src, path), "utf8");
const screens = JSON.parse(readFileSync(resolve(import.meta.dir, "../../../packages/core/languages/en-GB/screens.json"), "utf8"));

function files(path: string): string[] {
  const full = join(src, path);
  if (statSync(full).isFile()) return /\.tsx?$/.test(path) ? [path] : [];
  return readdirSync(full).flatMap((n) => files(join(path, n)));
}

/** Each <Pressable ...> opening tag in a file, up to the > that closes it (the tags here hold no bare >). */
function pressables(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/<Pressable\b/g)) {
    let depth = 0;
    let i = m.index ?? 0;
    for (; i < text.length; i++) {
      const ch = text[i];
      if (ch === "{") depth++;
      else if (ch === "}") depth--;
      else if (ch === ">" && depth === 0 && text[i - 1] !== "=") break;
    }
    out.push(text.slice(m.index, i + 1));
  }
  return out;
}

describe("a thing that cannot be pressed is not a dimmed button", () => {
  test("a chip only shown is text, keeps its selected state, and is never disabled", () => {
    const chip = read("ui/Chip.tsx");
    expect(chip).not.toContain("disabled={!onPress}");
    expect(chip).toContain('accessibilityRole={onPress ? "button" : "text"}');
    expect(chip).toContain("accessibilityState={{ selected }}");
    expect(chip).toContain("pressed && onPress && { opacity: 0.7 }");
  });

  test("a list row only shown is text; only a row turned off is disabled", () => {
    const row = read("ui/ListGroup.tsx");
    expect(row).not.toContain("disabled={!onPress}");
    expect(row).toContain("disabled={disabled}");
    expect(row).toContain('accessibilityRole: toggle ? "switch" : onPress || disabled ? "button" : "text"');
    expect(row).toContain("pressed && onPress && { backgroundColor: c.pressed }");
  });

  test("a post's comment count on its own page, the dev strip and a move with no page are text, not dimmed", () => {
    expect(read("components/squad/PostCard.tsx")).toContain('<Pressable onPress={onOpen} accessibilityRole={onOpen ? "button" : "text"}');
    expect(read("components/together/TogetherStrip.tsx")).toContain('<Pressable onPress={onPress} accessibilityRole={onPress ? "button" : "text"}');
    const session = read("app/session/[dayId].tsx");
    expect(session).toContain('accessibilityRole={page ? "button" : "text"}');
    expect(session).not.toContain("disabled={!page}");
  });

  // React Native's Pressable adds disabled to the state whenever disabled is true, and VoiceOver says “dimmed”.
  // Known limit: a handler given through a spread or under another name than the one disabled tests is not seen.
  const TIED = /onPress=\{(\w+)\}[\s\S]*disabled=\{!\1\}|disabled=\{!(\w+)\}[\s\S]*onPress=\{\2\}/;

  test("the guard sees disabled tied to a missing handler, either way round", () => {
    expect(TIED.test("<Pressable onPress={onOpen} disabled={!onOpen}>")).toBe(true);
    expect(TIED.test("<Pressable disabled={!onPress} style={x} onPress={onPress}>")).toBe(true);
    expect(TIED.test("<Pressable onPress={onPress} disabled={busy}>")).toBe(false);
    expect(TIED.test("<Pressable onPress={save} disabled={!ready}>")).toBe(false);
  });

  test("no Pressable is disabled only because it has nothing to do", () => {
    const bad = files(".").flatMap((f) => pressables(read(f)).filter((tag) => TIED.test(tag)).map(() => f));
    expect(bad).toEqual([]);
  });
});

describe("a sheet VoiceOver can close", () => {
  test("the panel is modal and takes the escape gesture", () => {
    const sheet = read("ui/Sheet.tsx");
    expect(sheet).toMatch(/accessibilityViewIsModal\n\s+onAccessibilityEscape=\{onClose\}/);
    // Android's back gesture.
    expect(sheet).toContain("onRequestClose={onClose}");
  });

  test("every sheet is the shared one, so each gains it", () => {
    const own = files(".").filter((f) => f !== "ui/Sheet.tsx" && /accessibilityViewIsModal/.test(read(f)));
    // Full-screen moments with their own button, not sheets: the Play fair pledge and a celebration.
    expect(own.sort()).toEqual(["components/PlayFair.tsx", "components/celebrate/CelebrationScreen.tsx"]);
  });
});

describe("left over from follow-ups 1", () => {
  test("Start one's touch area reaches 44 pt on Groups and on a group, without growing the row", () => {
    // About 18 pt of text plus 17 above and 9 below: the card 8 pt under the row takes touches that overlap it.
    expect(read("ui/tokens.ts")).toContain("export const textLinkSlop = { top: 17, bottom: 9, left: 8, right: 8 } as const;");
    for (const f of ["components/squad/GroupsTab.tsx", "app/squad/group/[id].tsx"]) {
      const tag = pressables(read(f)).find((p) => p.includes("/squad/challenge/new"));
      expect(tag).toContain("hitSlop={textLinkSlop}");
      // Growing it moved the cards under it and put the button before its heading for VoiceOver.
      expect(tag).not.toContain("minHeight");
    }
  });

  test("each move's Today or Targets heading says which move it is", () => {
    expect(read("components/fuel/SheetScreen.tsx")).toContain('accessibilityRole="header" accessibilityLabel={spoken}');
    const session = read("app/session/[dayId].tsx");
    expect(session).toContain('tx("screens:session.dayId.todayFor", { name: exerciseTitle(e.exerciseId, e.name, e.reps) })');
    expect(session).toContain('tx("screens:session.dayId.targetsFor", { name: exerciseTitle(e.exerciseId, e.name, e.reps) })');
    expect(screens.session.dayId.todayFor).toBe("Today: {{name}}");
    expect(screens.session.dayId.targetsFor).toBe("Targets: {{name}}");
  });

  test("the rest bar says Rest once: the clock's name already has it", () => {
    expect(read("app/logger/index.tsx")).toContain('<Text variant="caption" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ color: DARK.muted }}>{tx("screens:logger.index.rest2")}</Text>');
  });

  test("rings and macro bars are progress; badge art with no name is hidden", () => {
    expect(read("components/HexRing.tsx")).toContain('accessibilityRole={saysHowFar(label) ? "progressbar" : undefined}');
    expect(read("components/fuel/Visuals.tsx")).toContain('accessibilityRole={saysHowFar(spoken) ? "progressbar" : undefined}');
    const badge = read("components/league/LeagueBadge.tsx");
    expect(badge).toContain("accessibilityElementsHidden={!label}");
    expect(badge).toContain('importantForAccessibility={label ? "yes" : "no-hide-descendants"}');
  });

  test("New personal best is a heading on the finish screen", () => {
    expect(read("app/logger/index.tsx")).toContain('<Text variant="label" accessibilityRole="header" style={{ color: immersive.accentSoft }}>{tx("screens:logger.index.newPersonalBest")}</Text>');
  });
});

describe("from follow-ups 1's reviews", () => {
  test("the toast copy's no-op sits above ToastInSheet's doc comment, not between it and the function", () => {
    const toast = read("ui/Toast.tsx");
    expect(toast).toMatch(/const IGNORE_ACTIVATION = \(\) => \{\};\n\n\/\*\*\n \* iOS hides everything/);
    expect(toast).toMatch(/\*\/\nexport function ToastInSheet\(\)/);
  });

  test("roles.ts reads the platform when called (tested on both in roles-platform.test.ts)", () => {
    const roles = read("ui/roles.ts");
    expect(roles).toContain('const isIos = () => Platform.OS === "ios";');
    expect(roles).not.toMatch(/const ios = /);
    expect(roles).not.toContain("TAB_LIST_ROLE");
  });
});
