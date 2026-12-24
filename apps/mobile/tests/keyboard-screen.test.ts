// Every Screen list follows the keyboard only while it is in front, in layout mode. In the library's default (insets)
// mode a list shorter than the screen is scrolled back as the keyboard hides even while it is not enabled, which left
// Squad scrolled past its large title after typing on a sheet or a screen over it. And a vertical scroll view with a
// field goes through KeyboardScroll, so the field always sits clear of the keyboard.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const SRC = join(import.meta.dir, "..", "src");
const read = (...p: string[]) => readFileSync(join(SRC, ...p), "utf8");

const screen = read("ui", "Screen.tsx");
const keyboard = read("ui", "keyboard.tsx");
// The KeyboardScroll element in Screen, from its tag to the end of its props.
const scrollTag = screen.slice(screen.indexOf("<KeyboardScroll"), screen.indexOf(">", screen.indexOf("refreshControl=")));

describe("Screen and the keyboard", () => {
  test("the mode is decided in keyboard.tsx, and it is layout", () => {
    expect(keyboard).toMatch(/export const SCREEN_KEYBOARD_MODE = "layout"/);
    expect(screen).not.toMatch(/mode="/);
    expect(scrollTag).toContain("mode={SCREEN_KEYBOARD_MODE}");
  });

  test("only the screen in front follows the keyboard", () => {
    expect(screen).toMatch(/const focused = useIsFocused\(\);/);
    expect(scrollTag).toContain("enabled={focused}");
  });

  test("the list ends in the same place with the keyboard spacer", () => {
    expect(screen).toMatch(/keyboardSpacerPadding\(bottom, space\.lg, focused\)/);
    expect(scrollTag).toContain("contentContainerStyle={[scrollPadding, contentStyle]}");
  });
});

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : path.endsWith(".tsx") ? [path] : [];
  });
}

const FIELD = /<(TextInput|TextField|BigField|CodeField|DateOfBirthField|Field)[\s>/]/;
// Screens with their own keyboard handling from before this rule, moved over in a follow-up.
const KNOWN: string[] = [];
const PLAIN_SCROLL = /<(ScrollView|FlatList|SectionList|KeyboardAvoidingView)[\s>/]/g;

describe("fields scroll through KeyboardScroll", () => {
  const sources = files(SRC)
    .filter((path) => !path.endsWith(join("ui", "keyboard.tsx")))
    .map((path) => ({ name: relative(SRC, path), src: readFileSync(path, "utf8") }));

  test("no vertical ScrollView or list holds a field", () => {
    const bypass: string[] = [];
    for (const { name, src } of sources) {
      for (const m of src.matchAll(PLAIN_SCROLL)) {
        if (m[1] === "KeyboardAvoidingView") continue;
        const tagEnd = src.indexOf(">", m.index);
        const tag = src.slice(m.index, tagEnd);
        // A horizontal row of chips never holds the field beside it.
        if (/\bhorizontal\b/.test(tag)) continue;
        const close = src.indexOf(`</${m[1]}>`, tagEnd);
        const body = src.slice(m.index, src[tagEnd - 1] === "/" || close < 0 ? tagEnd : close);
        if (FIELD.test(body)) bypass.push(`${name}: <${m[1]}>`);
      }
    }
    expect(bypass).toEqual(KNOWN);
  });

  test("React Native's KeyboardAvoidingView is never used: the one from @/ui (keyboard-controller) is", () => {
    const rn = sources.filter(({ src }) => /import \{[^}]*\bKeyboardAvoidingView\b[^}]*\} from "react-native"/.test(src)).map(({ name }) => name);
    expect(rn).toEqual([]);
  });
});
