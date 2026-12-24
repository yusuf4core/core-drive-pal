// Test gaps 1: breaks the code reviews of merged PRs made on purpose that no test caught. These read the source, as the
// other accessibility guards do; they do not run VoiceOver.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const src = resolve(import.meta.dir, "../src");
const read = (path: string) => readFileSync(join(src, path), "utf8");

function files(path: string): string[] {
  const full = join(src, path);
  if (statSync(full).isFile()) return /\.tsx?$/.test(path) ? [path] : [];
  return readdirSync(full).flatMap((n) => files(join(path, n)));
}

/** Each <Pressable ...> opening tag in a file, up to the > that closes it. */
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

/** A Pressable that reads as text when it has nothing to open, with the name its role is tied to. */
const TEXT_WHEN_IDLE = /accessibilityRole=\{\s*([\w.]+)\s*\?\s*"button"\s*:\s*"text"\s*\}/;

/** What is wrong with one such tag: disabled set in any way, a spread, or a pressed look not tied to the same name. */
function idleFaults(tag: string): string[] {
  const name = TEXT_WHEN_IDLE.exec(tag)?.[1];
  if (!name) return [];
  const faults: string[] = [];
  // Comments inside a tag may say "not disabled"; the prop itself, written any way, may not appear.
  const code = tag.replace(/\/\/[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
  if (/\bdisabled\b/.test(code)) faults.push("disabled");
  if (/\{\s*\.\.\./.test(tag)) faults.push("spread");
  for (const m of tag.matchAll(/\bpressed\b(?!\s*\})/g)) {
    const after = tag.slice((m.index ?? 0) + "pressed".length);
    if (!new RegExp(`^\\s*&&\\s*${name.replace(".", "\\.")}\\b`).test(after)) faults.push("pressed look not tied to its handler");
  }
  return faults;
}

const idleTags = () =>
  files(".").flatMap((f) => pressables(read(f)).filter((tag) => TEXT_WHEN_IDLE.test(tag)).map((tag) => ({ f, tag })));

describe("from #163: a thing that cannot be pressed is never dimmed and never looks pressed", () => {
  test("the guard sees every way the review wrote disabled, and a pressed look shown without a handler", () => {
    const base = '<Pressable onPress={onOpen} accessibilityRole={onOpen ? "button" : "text"} style={({ pressed }) => ({ opacity: pressed && onOpen ? 0.7 : 1 })}>';
    expect(idleFaults(base)).toEqual([]);
    for (const d of ["disabled={onOpen === undefined}", "disabled={!Boolean(onOpen)}", "disabled={!p.onOpen}", "disabled={ !onOpen }", "disabled"])
      expect(idleFaults(base.replace("<Pressable ", `<Pressable ${d} `))).toContain("disabled");
    expect(idleFaults(base.replace("onPress={onOpen}", "onPress={() => onOpen?.()} disabled={!onOpen}"))).toContain("disabled");
    expect(idleFaults(base.replace("<Pressable ", "<Pressable {...rest} "))).toContain("spread");
    expect(idleFaults(base.replace("pressed && onOpen ? 0.7 : 1", "pressed ? 0.7 : 1"))).toContain("pressed look not tied to its handler");
    const move = '<Pressable onPress={go} accessibilityRole={page ? "button" : "text"} style={({ pressed }) => [{ flex: 1 }, pressed && page && { opacity: 0.7 }]}>';
    expect(idleFaults(move)).toEqual([]);
    expect(idleFaults(move.replace("pressed && page && ", "pressed && "))).toContain("pressed look not tied to its handler");
  });

  test("it reads the real tags: the chip, the comment count, the together strip, a move with no page, a league row", () => {
    expect(idleTags().map((x) => x.f).sort()).toEqual([
      "app/session/[dayId].tsx",
      "components/squad/LeagueTab.tsx",
      "components/squad/PostCard.tsx",
      "components/together/TogetherStrip.tsx",
      "ui/Chip.tsx",
    ]);
  });

  test("none of them is disabled, spreads props, or looks pressed when it opens nothing", () => {
    const bad = idleTags().flatMap(({ f, tag }) => idleFaults(tag).map((fault) => `${f}: ${fault}`));
    expect(bad).toEqual([]);
  });

  test("a ring and a macro bar never speak a value: their label already says how far, and Hide numbers hides it", () => {
    for (const f of ["components/HexRing.tsx", "components/fuel/Visuals.tsx"]) expect(read(f)).not.toMatch(/accessibilityValue/);
  });
});

describe("from #160: no screen gives a checkbox, radio or tab role by any route", () => {
  // The guard in a11y-follow-ups-1.test.ts reads role= and accessibilityRole=. A role in a spread object or held in a
  // variable got past it. Only ui/roles.ts may hold these words as strings at all.
  const ROLE_WORD = /["'`](?:checkbox|radio|tab|tablist)["'`]/;

  test("the guard sees a role in a spread object and a role held in a variable", () => {
    expect(ROLE_WORD.test('<Pressable {...{ accessibilityRole: "checkbox" }}>')).toBe(true);
    expect(ROLE_WORD.test("const kind = 'radio';\n<View accessibilityRole={kind}>")).toBe(true);
    expect(ROLE_WORD.test('<View accessibilityRole={tabListRole()} role="choice">')).toBe(false);
  });

  test("only ui/roles.ts holds them", () => {
    expect(ROLE_WORD.test(read("ui/roles.ts"))).toBe(true);
    expect(files(".").filter((f) => f !== "ui/roles.ts" && ROLE_WORD.test(read(f)))).toEqual([]);
  });
});
