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
    return statSync(p).isDirectory() ? files(p) : /\.tsx$/.test(f) ? [p] : [];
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

/** Every place in `srcDir` where a piece ending a sentence is followed by a piece starting with no space. */
export function sentencesRunTogether(srcDir: string): Join[] {
  const out: Join[] = [];
  for (const file of files(srcDir)) {
    const src = readFileSync(file, "utf8");
    // A container's end, then nothing or only whitespace holding a line break, then the next container.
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
      const first = keysIn(src.slice(open, end + 1)).map(english).filter((x): x is string => !!x);
      const next = keysIn(src.slice(start, close + 1)).map(english).filter((x): x is string => !!x);
      for (const a of first) {
        for (const b of next) {
          if (/[.!?:,;]$/.test(a) && /^[^\s]/.test(b)) {
            out.push({ at: `${relative(srcDir, file)}:${src.slice(0, end).split("\n").length}`, before: a.slice(-30), after: b.slice(0, 30) });
          }
        }
      }
    }
  }
  return out;
}
