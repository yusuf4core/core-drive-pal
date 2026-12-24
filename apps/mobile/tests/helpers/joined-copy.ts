// Finds pieces of member-facing copy that JSX puts side by side with nothing between them, where the first ends a
// sentence: “Up to 1,000 kcal a day.Sessions from Strava…”. JSX drops whitespace that holds a line break, so two
// {t(...)} containers on their own lines join with no space, as do two written next to each other.
// Reads the source only: each container's t("ns:key") or tx("ns:key") keys are looked up in English (UK).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { RESOURCES } from "@4core/core/language-files";

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) && !/\.d\.ts$/.test(f) ? [p] : [];
  });

/** The English (UK) text of "ns:a.b.c", with a plural key read as its _other form. */
export function english(key: string): string | undefined {
  const [ns, path] = key.split(":");
  if (!ns || !path) return undefined;
  let node: unknown = (RESOURCES["en-GB"] as Record<string, unknown>)[ns];
  const parts = path.split(".");
  for (const [i, p] of parts.entries()) {
    const n = node as Record<string, unknown> | undefined;
    node = n?.[p] ?? (i === parts.length - 1 ? n?.[`${p}_other`] : undefined);
  }
  return typeof node === "string" ? node : undefined;
}

const keysIn = (code: string) => [...code.matchAll(/\btx?\(\s*"([a-z0-9-]+:[^"]+)"/gi)].map((m) => m[1]!);

/** From a "}" at `end`, back to its "{" (strings are short and brace-free in these containers, so counting is enough). */
function openOf(src: string, end: number): number {
  let depth = 0;
  for (let i = end; i >= 0; i--) {
    if (src[i] === "}") depth++;
    else if (src[i] === "{" && --depth === 0) return i;
  }
  return -1;
}

/** From a "{" at `start`, on to its "}". */
function closeOf(src: string, start: number): number {
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}" && --depth === 0) return i;
  }
  return -1;
}

export type Join = { at: string; before: string; after: string };

/** The English of every t() key in a piece of code, or none when it holds no key (a name, a number: not judged). */
const textsOf = (code: string) => keysIn(code).map(english).filter((x): x is string => !!x);

/** A piece ending a sentence, then one starting with no space: “a day.Sessions”. */
const runsOn = (a: string, b: string) => /[.!?:;,]$/.test(a) && /^[\p{L}\p{N}“‘"']/u.test(b);

/** The parts of a template literal's body: literal text and ${...} code, in order. */
function templateParts(body: string): { code: boolean; text: string }[] {
  const parts: { code: boolean; text: string }[] = [];
  let i = 0;
  let lit = "";
  while (i < body.length) {
    if (body[i] === "$" && body[i + 1] === "{") {
      if (lit) parts.push({ code: false, text: lit });
      lit = "";
      const close = closeOf(body, i + 1);
      if (close < 0) return [];
      parts.push({ code: true, text: body.slice(i + 2, close) });
      i = close + 1;
    } else lit += body[i++];
  }
  if (lit) parts.push({ code: false, text: lit });
  return parts;
}

/** What a part can end or start with: its keys' English when it is code, itself when it is literal text. */
const sides = (p: { code: boolean; text: string }) => (p.code ? textsOf(p.text) : [p.text]);

/** Every place in `srcDir` where a piece ending a sentence is followed by a piece starting with no space. */
export function sentencesRunTogether(srcDir: string): Join[] {
  const out: Join[] = [];
  for (const file of files(srcDir)) {
    const src = readFileSync(file, "utf8");
    const at = (index: number) => `${relative(srcDir, file)}:${src.slice(0, index).split("\n").length}`;
    const check = (index: number, first: string[], next: string[]) => {
      for (const a of first) for (const b of next) if (runsOn(a, b)) out.push({ at: at(index), before: a.slice(-30), after: b.slice(0, 30) });
    };

    // 1. Two JSX containers: a container's end, then nothing or only whitespace holding a line break, then the next.
    for (const m of src.matchAll(/\}(\s*)\{/g)) {
      const gap = m[1]!;
      if (gap !== "" && !gap.includes("\n")) continue;
      const end = m.index!;
      const start = end + 1 + gap.length;
      // Both must be JSX children: the one before sits after a ">" or another container, not in props or code.
      const open = openOf(src, end);
      const close = closeOf(src, start);
      if (open < 0 || close < 0) continue;
      const lead = src.slice(0, open).trimEnd();
      if (!/[>}]$/.test(lead)) continue;
      // Text, not elements: a container that draws a View or a Text is a block of its own, laid out apart.
      if (/<[A-Za-z]/.test(src.slice(open, end + 1)) || /<[A-Za-z]/.test(src.slice(start, close + 1))) continue;
      check(end, textsOf(src.slice(open, end + 1)), textsOf(src.slice(start, close + 1)));
    }

    // 2. A JSX container of copy with literal text written straight after or before it: {t("…")}Sessions, Note:{t("…")}.
    for (const m of src.matchAll(/(?<![=-])>([^<>{}\n]*)\{/g)) {
      const open = m.index! + m[0].length - 1;
      const close = closeOf(src, open);
      if (close < 0) continue;
      const inside = src.slice(open, close + 1);
      if (/<[A-Za-z]/.test(inside)) continue;
      const before = m[1]!;
      const after = /^[^<>{}\n]*/.exec(src.slice(close + 1))![0];
      if (before.trim()) check(open, [before], textsOf(inside));
      if (after.trim()) check(close, textsOf(inside), [after]);
    }

    // 3. Template literals: `${t("a")}${t("b")}`, or a key and literal text side by side.
    for (const m of src.matchAll(/`([^`]*)`/g)) {
      const parts = templateParts(m[1]!);
      for (let i = 0; i + 1 < parts.length; i++) check(m.index!, sides(parts[i]!), sides(parts[i + 1]!));
    }

    // 4. Joined with +: t("a") + t("b"), or t("a") + "literal".
    for (const m of src.matchAll(/\btx?\(\s*"([a-z0-9-]+:[^"]+)"[^()]*(?:\([^()]*\)[^()]*)*\)\s*\+\s*(?:(tx?\(\s*"[a-z0-9-]+:[^"]+")|"([^"]*)")/gi)) {
      const first = [english(m[1]!)].filter((x): x is string => !!x);
      const next = m[2] ? textsOf(m[2]) : [m[3]!];
      check(m.index!, first, next);
    }

    // Through a variable (const or let, as first set): const intro = t("a"); then `${intro}${t("b")}`, intro + outro, [intro, outro].join("").
    const vars = new Map<string, string[]>();
    for (const m of src.matchAll(/\b(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*(tx?\(\s*"[a-z0-9-]+:[^"]+"[^()\n]*(?:\([^()\n]*\)[^()\n]*)*\))\s*;/gi)) {
      const texts = textsOf(m[2]!);
      if (texts.length) vars.set(m[1]!, texts);
    }
    /** What a piece of code says: its keys' English, a variable holding a key, or a string literal. */
    const said = (code: string): string[] => {
      const own = code.trim();
      const literal = /^"([^"]*)"$/.exec(own) ?? /^'([^']*)'$/.exec(own);
      if (literal) return [literal[1]!];
      if (vars.has(own)) return vars.get(own)!;
      return textsOf(own);
    };
    if (vars.size) {
      for (const m of src.matchAll(/`([^`]*)`/g)) {
        const parts = templateParts(m[1]!);
        for (let i = 0; i + 1 < parts.length; i++) {
          const a = parts[i]!;
          const b = parts[i + 1]!;
          if (!(a.code && vars.has(a.text.trim())) && !(b.code && vars.has(b.text.trim()))) continue;
          check(m.index!, a.code ? said(a.text) : [a.text], b.code ? said(b.text) : [b.text]);
        }
      }
      for (const m of src.matchAll(/\b([A-Za-z_$][\w$]*)\s*\+\s*(tx?\(\s*"[a-z0-9-]+:[^"]+"|[A-Za-z_$][\w$]*|"[^"]*")/g)) {
        if (vars.has(m[1]!)) check(m.index!, vars.get(m[1]!)!, said(m[2]!));
      }
    }

    // 5. An array of pieces joined with nothing: [t("a"), t("b")].join("").
    for (const m of src.matchAll(/\]\.join\(\s*(?:""|''|``)\s*\)/g)) {
      const open = openBracketOf(src, m.index!);
      if (open < 0) continue;
      const items = topLevel(src.slice(open + 1, m.index!), ",");
      for (let i = 0; i + 1 < items.length; i++) check(open, said(items[i]!), said(items[i + 1]!));
    }

    // 6. concat: t("a").concat(t("b")), or "text".concat(t("a"), t("b")).
    for (const m of src.matchAll(/(\btx?\(\s*"[a-z0-9-]+:[^"]+"[^()]*(?:\([^()]*\)[^()]*)*\)|"[^"]*"|[A-Za-z_$][\w$]*)\.concat\(/gi)) {
      const start = m.index! + m[0].length - 1;
      const close = closeParenOf(src, start);
      if (close < 0) continue;
      const pieces = [m[1]!, ...topLevel(src.slice(start + 1, close), ",")];
      for (let i = 0; i + 1 < pieces.length; i++) check(m.index!, said(pieces[i]!), said(pieces[i + 1]!));
    }
  }
  return out;
}

/** From a "]" at `end`, back to its "[". */
function openBracketOf(src: string, end: number): number {
  let depth = 0;
  for (let i = end; i >= 0; i--) {
    if (src[i] === "]") depth++;
    else if (src[i] === "[" && --depth === 0) return i;
  }
  return -1;
}

/** From a "(" at `start`, on to its ")". */
function closeParenOf(src: string, start: number): number {
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    if (src[i] === "(") depth++;
    else if (src[i] === ")" && --depth === 0) return i;
  }
  return -1;
}

/** Splits code at `sep` where it is not inside brackets, braces, parentheses or a string. */
function topLevel(code: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let piece = "";
  for (const ch of code) {
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'" || ch === "`") quote = ch;
    else if ("([{".includes(ch)) depth++;
    else if (")]}".includes(ch)) depth--;
    else if (ch === sep && depth === 0) {
      out.push(piece);
      piece = "";
      continue;
    }
    piece += ch;
  }
  if (piece.trim()) out.push(piece);
  return out;
}
