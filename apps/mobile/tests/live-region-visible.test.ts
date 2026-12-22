// TalkBack only reads a live region it treats as visible: opacity 0 or display none and it is skipped, so an error or a
// timer cue would never be spoken on Android. The app has one hidden live region, SpokenCue (src/ui/spoken-cue.tsx):
// 1 pt, clipped, transparent text. Everything else that speaks goes through it.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
function files(path: string): string[] {
  const full = join(root, path);
  if (statSync(full).isFile()) return [path];
  return readdirSync(full).flatMap((name) => files(join(path, name)));
}
const read = (f: string) => readFileSync(join(root, f), "utf8");
const sources = files("src").filter((f) => /\.tsx?$/.test(f));

/** The opening tags that carry a live region, each with the style it names when that style is a constant. */
function liveTags(src: string): string[] {
  const tags: string[] = [];
  const re = /<[A-Z][\w.]*\b[^>]*?(?:accessibilityLiveRegion|aria-live)=[^>]*>/gs;
  for (const m of src.matchAll(re)) {
    let tag = m[0];
    const named = tag.match(/style=\{([A-Z_][A-Z0-9_]*)\}/);
    if (named) tag += src.match(new RegExp(`const ${named[1]}\\b[^;]*;`))?.[0] ?? "";
    tags.push(tag);
  }
  return tags;
}

describe("live regions TalkBack can see", () => {
  test("no live region is hidden with opacity 0 or display none", () => {
    const bad = sources.flatMap((f) => liveTags(read(f)).filter((t) => /opacity:\s*0(?![.\d])|display:\s*["']none/.test(t)).map((t) => `${f}: ${t.slice(0, 80)}`));
    expect(bad).toEqual([]);
  });

  test("the check finds a hidden region written that way", () => {
    expect(liveTags('const HIDDEN = { opacity: 0 };\n<Text accessibilityLiveRegion="assertive" style={HIDDEN}>')[0]).toMatch(/opacity: 0/);
  });

  test("SpokenCue's region is 1 pt, clipped, with transparent text", () => {
    const src = read("src/ui/spoken-cue.tsx");
    expect(src).toMatch(/accessibilityLiveRegion="polite"[^>]*width: 1, height: 1, overflow: "hidden"/);
    expect(src).toContain('color: "transparent"');
  });

  test("errors speak through SpokenCue, with no live region of their own", () => {
    const src = read("src/ui/announce.tsx");
    expect(src).toContain("<SpokenCue cue={cue} />");
    expect(src).not.toMatch(/accessibilityLiveRegion|announceForAccessibility/);
  });
});
