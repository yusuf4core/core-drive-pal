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

/**
 * A Pressable whose role mentions "text" in any quotes, written as accessibilityRole= or the newer role=: every one must
 * be a shape idleFaults can read.
 */
const MENTIONS_TEXT = /(?:accessibilityRole|\brole)=\{[^}]*["'`]text["'`]/;
/** `X ? "button" : "text"`, X a name, a.b, a?.b or Boolean(any of those), in any quotes, on either role prop. */
const TEXT_WHEN_IDLE = /(?:accessibilityRole|\brole)=\{\s*(?:Boolean\(\s*)?([\w$]+(?:\??\.[\w$]+)*)\s*\)?\s*\?\s*(["'`])button\2\s*:\s*(["'`])text\3\s*\}/;

/**
 * The tag with comments taken out, split into what sits at its top level (prop names, with string values blanked) and
 * the contents of each top-level {...}. A spread or a disabled written as a prop is at the top level; the same text
 * inside a prop's value (a style spread, accessibilityState={{ ...state }}, a translation key) is not.
 */
function topLevel(tag: string): { top: string; groups: string[] } {
  const code = tag.replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
  let top = "";
  let group = "";
  const groups: string[] = [];
  let depth = 0;
  let quote = "";
  for (const ch of code) {
    if (quote) {
      if (ch === quote) quote = "";
      if (depth > 0) group += ch;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      if (depth > 0) group += ch;
      else top += '""';
      continue;
    }
    if (ch === "{") {
      if (depth++ === 0) {
        group = "";
        top += "{}";
        continue;
      }
    } else if (ch === "}") {
      if (--depth === 0) {
        groups.push(group);
        continue;
      }
    }
    if (depth > 0) group += ch;
    else top += ch;
  }
  return { top, groups };
}

/**
 * What is wrong with one such tag: a role this guard cannot read, a disabled prop written any way, props spread in,
 * or a pressed look not tied to the same name (`pressed && X`, `X && pressed` or `X ? (pressed ? a : b) : c` are tied).
 */
function idleFaults(tag: string): string[] {
  const role = TEXT_WHEN_IDLE.exec(tag);
  if (!role) return MENTIONS_TEXT.test(tag) ? ["role not read: write it X ? \"button\" : \"text\""] : [];
  const faults: string[] = [];
  const { top, groups } = topLevel(tag);
  if (/(^|\s)disabled(?=[\s=/>]|$)/.test(top)) faults.push("disabled");
  // Read as dimmed too: aria-disabled written as a prop, and a disabled key (or shorthand) in accessibilityState.
  if (/(^|\s)aria-disabled(?=[\s=/>]|$)/.test(top)) faults.push("aria-disabled");
  // Each {} at the top level is the next group, in order; the prop it belongs to is the name just before it.
  const props = [...top.matchAll(/(?:([\w-]+)\s*=\s*)?\{\}/g)].map((m) => m[1]);
  groups.forEach((g, i) => {
    if (props[i] === "accessibilityState" && /\bdisabled\b/.test(g.replace(/(["'`])(?:(?!\1)[\s\S])*\1/g, '""'))) faults.push("disabled in accessibilityState");
  });
  if (groups.some((g) => g.trimStart().startsWith("..."))) faults.push("spread");
  const name = `(?:Boolean\\(\\s*)?${role[1].replace(/\?\./g, ".").replace(/[$]/g, "\\$").split(".").join("\\??\\.")}\\b\\)?`;
  // Drop the style's own parameter list, ({ pressed }) or ({ pressed, hovered }), then read every use of pressed.
  const body = tag.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "").replace(/\(\s*\{[^}]*\}\s*\)\s*=>/g, "");
  for (const m of body.matchAll(/\bpressed\b/g)) {
    const before = body.slice(0, m.index ?? 0);
    const after = body.slice((m.index ?? 0) + "pressed".length);
    const tied =
      new RegExp(`^\\s*&&\\s*${name}`).test(after) ||
      new RegExp(`${name}\\s*&&\\s*$`).test(before) ||
      new RegExp(`${name}\\s*\\?\\s*\\(?\\s*$`).test(before);
    if (!tied) faults.push("pressed look not tied to its handler");
  }
  return faults;
}

const idleTags = () =>
  files(".").flatMap((f) => pressables(read(f)).filter((tag) => MENTIONS_TEXT.test(tag)).map((tag) => ({ f, tag })));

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

  test("from #166's re-stamp: it reads the newer role= prop, aria-disabled and a disabled in accessibilityState", () => {
    const base = '<Pressable onPress={onOpen} role={onOpen ? "button" : "text"} style={({ pressed }) => ({ opacity: pressed && onOpen ? 0.7 : 1 })}>';
    expect(idleFaults(base)).toEqual([]);
    expect(idleFaults(base.replace("<Pressable ", "<Pressable disabled={!onOpen} "))).toContain("disabled");
    expect(idleFaults(base.replace("<Pressable ", "<Pressable {...rest} "))).toContain("spread");
    expect(idleFaults(base.replace("pressed && onOpen ? 0.7 : 1", "pressed ? 0.7 : 1"))).toContain("pressed look not tied to its handler");
    expect(idleFaults(base.replace('role={onOpen ? "button" : "text"}', "role={!onOpen ? 'text' : 'button'}"))[0]).toMatch(/^role not read/);
    const old = base.replace("role=", "accessibilityRole=");
    for (const tag of [base, old]) {
      expect(idleFaults(tag.replace("<Pressable ", "<Pressable aria-disabled={!onOpen} "))).toContain("aria-disabled");
      expect(idleFaults(tag.replace("<Pressable ", "<Pressable aria-disabled "))).toContain("aria-disabled");
      for (const state of ["{{ disabled: !onOpen }}", "{{ disabled }}", "{{ selected, disabled: busy }}", "{{\n  disabled: !onOpen,\n}}"])
        expect(idleFaults(tag.replace("<Pressable ", `<Pressable accessibilityState=${state} `))).toContain("disabled in accessibilityState");
      // Honest: other state, the word in a string, and a hint whose key names it.
      for (const honest of ["accessibilityState={{ selected }}", 'accessibilityState={{ selected: mode === "disabled" }}', 'accessibilityHint={t("screens:squad.disabledHint")}'])
        expect(idleFaults(tag.replace("<Pressable ", `<Pressable ${honest} `))).toEqual([]);
    }
  });

  test("it passes honest code: spreads inside a value, the handler first, more style arguments, a nested ternary", () => {
    const base = '<Pressable onPress={onOpen} accessibilityRole={onOpen ? "button" : "text"} style={({ pressed }) => ({ opacity: pressed && onOpen ? 0.7 : 1 })}>';
    for (const honest of [
      base.replace("({ opacity:", "({ ...{ minHeight: touch }, flexGrow: 1, opacity:"),
      base.replace("<Pressable ", "<Pressable accessibilityState={{ ...state, selected }} "),
      base.replace("pressed && onOpen", "onOpen && pressed"),
      base.replace("({ pressed })", "({ pressed, hovered })"),
      base.replace("pressed && onOpen ? 0.7 : 1", "onOpen ? (pressed ? 0.7 : 1) : 1"),
      base.replace("<Pressable ", '<Pressable accessibilityHint={t("screens:squad.disabledHint")} '),
      base.replace("<Pressable ", '<Pressable accessibilityLabel="disabled for now" '),
      base.replace("<Pressable ", "<Pressable {/* never disabled, never {...spread} */} "),
    ])
      expect({ honest, faults: idleFaults(honest) }).toEqual({ honest, faults: [] });
  });

  test("it reads the other ways a role can be written, and fails loudly on one it cannot read", () => {
    const tag = (role: string, tied = "onOpen") =>
      `<Pressable onPress={onOpen} accessibilityRole={${role}} style={({ pressed }) => ({ opacity: pressed && ${tied} ? 0.7 : 1 })}>`;
    expect(idleFaults(tag('p?.onOpen ? "button" : "text"', "p?.onOpen"))).toEqual([]);
    expect(idleFaults(tag('p?.onOpen ? "button" : "text"', "p.onOpen"))).toEqual([]);
    expect(idleFaults(tag("Boolean(onOpen) ? 'button' : 'text'"))).toEqual([]);
    expect(idleFaults(tag("onOpen ? 'button' : 'text'"))).toEqual([]);
    expect(idleFaults(`${tag("p?.onOpen ? 'button' : 'text'", "p?.onOpen")} `.replace("<Pressable ", "<Pressable disabled={!p?.onOpen} "))).toContain("disabled");
    expect(idleFaults(tag("onOpen ? 'button' : 'text'", "other"))).toContain("pressed look not tied to its handler");
    expect(idleFaults(tag('onOpen && !busy ? "button" : "text"'))[0]).toMatch(/^role not read/);
    expect(idleFaults(tag('onOpen ? (busy ? "none" : "button") : "text"'))[0]).toMatch(/^role not read/);
    expect(idleFaults(tag('onOpen ? "link" : "header"'))).toEqual([]);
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
  // This is broad on purpose: an honest "radio" or "tab" string that is not a role (a music source typed
  // "playlist" | "radio", a router param "tab") would trip it too. If one is ever needed, do not weaken the role check:
  // list that file and the exact string as an allowed exception here, or narrow ROLE_WORD to accessibilityRole and
  // role values, spreads and variables that reach them.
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
