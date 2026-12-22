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

/** From `open` (a `{` or `[`), the text up to and including its matching close. */
function balanced(src: string, open: number): string {
  const pairs: Record<string, string> = { "{": "}", "[": "]", "(": ")" };
  const stack: string[] = [];
  for (let i = open; i < src.length; i++) {
    const ch = src[i];
    if (pairs[ch]) stack.push(pairs[ch]);
    else if (ch === stack[stack.length - 1] && (stack.pop(), stack.length === 0)) return src.slice(open, i + 1);
  }
  return src.slice(open);
}

/** The style a name refers to: `const NAME = …` or, for `sheet.key`, the `key: {…}` inside `const sheet = StyleSheet.create({…})`. */
function resolveStyle(src: string, ref: string): string {
  const [base, key] = ref.split(".");
  const decl = new RegExp(`const ${base}\\b[^=]*=\\s*`).exec(src);
  if (!decl) return "";
  const start = src.slice(decl.index).search(/[{[(]/) + decl.index;
  const body = balanced(src, start);
  if (!key) return body;
  const at = new RegExp(`\\b${key}\\s*:\\s*\\{`).exec(body);
  return at ? balanced(body, at.index + at[0].length - 1) : "";
}

/** The opening tags that carry a live region, each followed by the styles it names (constants, sheets, arrays). */
function liveTags(src: string): string[] {
  const tags: string[] = [];
  const re = /<[A-Z][\w.]*\b[^>]*?(?:accessibilityLiveRegion|aria-live)=[^>]*>/gs;
  for (const m of src.matchAll(re)) {
    let tag = m[0];
    const styleAt = tag.indexOf("style={");
    if (styleAt >= 0) {
      const expr = balanced(tag, styleAt + 6);
      for (const ref of expr.match(/\b[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)?/g) ?? []) tag += resolveStyle(src, ref);
    }
    tags.push(tag);
  }
  return tags;
}

describe("live regions TalkBack can see", () => {
  test("no live region is hidden with opacity 0 or display none", () => {
    const bad = sources.flatMap((f) => liveTags(read(f)).filter((t) => /opacity:\s*0(?![.\d])|display:\s*["']none/.test(t)).map((t) => `${f}: ${t.slice(0, 80)}`));
    expect(bad).toEqual([]);
  });

  test("the check finds a hidden region however its style is written", () => {
    const hidden = /opacity:\s*0(?![.\d])|display:\s*["']none/;
    expect(liveTags('const HIDDEN = { opacity: 0 };\n<Text accessibilityLiveRegion="assertive" style={HIDDEN}>')[0]).toMatch(hidden);
    expect(liveTags('<Text aria-live="polite" style={{ opacity: 0 }}>')[0]).toMatch(hidden);
    const sheet = 'const styles = StyleSheet.create({ shown: { opacity: 1 }, h: { display: "none" } });\n';
    expect(liveTags(sheet + '<View accessibilityLiveRegion="polite" style={styles.h}>')[0]).toMatch(hidden);
    expect(liveTags(sheet + '<View accessibilityLiveRegion="polite" style={styles.shown}>')[0]).not.toMatch(hidden);
    expect(liveTags('const HIDE = { opacity: 0 };\n<Text accessibilityLiveRegion="polite" style={[HIDE, { color: "red" }]}>')[0]).toMatch(hidden);
    expect(liveTags('<Text accessibilityLiveRegion="polite" style={[base, { display: "none" }]}>')[0]).toMatch(hidden);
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
