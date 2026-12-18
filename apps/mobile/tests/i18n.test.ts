// The app looks text up with i18next; tests and edge functions use core's translate. They must read the language
// files the same way, and every key the code asks for must be in English (UK).
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import i18next from "i18next";
import { FALLBACK_LANGUAGE, hasKey, languageResources, NAMESPACES, translate, translateList } from "@4core/core/i18n";

const repo = join(import.meta.dir, "../../..");
type Node = string | string[] | { [k: string]: Node };
const leaves = (node: Node, path: string[] = []): [string, string][] =>
  typeof node === "string" ? [[path.join("."), node]] : Array.isArray(node) ? [] : Object.entries(node).flatMap(([k, v]) => leaves(v, [...path, k]));

const en = languageResources(FALLBACK_LANGUAGE) as Record<string, Node>;
const i18n = i18next.createInstance();
void i18n.init({ lng: FALLBACK_LANGUAGE, fallbackLng: FALLBACK_LANGUAGE, resources: { [FALLBACK_LANGUAGE]: en as never }, ns: [...NAMESPACES], interpolation: { escapeValue: false }, initAsync: false });

describe("core's translate agrees with i18next", () => {
  for (const ns of NAMESPACES) {
    test(ns, () => {
      const differ: string[] = [];
      for (const [path, text] of leaves(en[ns]!)) {
        const plural = /_(zero|one|two|few|many|other)$/.exec(path);
        const key = `${ns}:${plural ? path.slice(0, plural.index) : path}`;
        const params: Record<string, unknown> = Object.fromEntries([...text.matchAll(/\{\{\s*([\w]+)/g)].map((m) => [m[1], `<${m[1]}>`]));
        for (const count of plural ? [0, 1, 2, 5] : [undefined]) {
          const p = count === undefined ? params : { ...params, count };
          const ours = translate(FALLBACK_LANGUAGE, key, p);
          const theirs = i18n.t(key, p as never) as unknown as string;
          if (ours !== theirs) differ.push(`${key} ${JSON.stringify(p)}: ${ours} | ${theirs}`);
        }
      }
      expect(differ).toEqual([]);
    });
  }
});

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? (name === "node_modules" ? [] : files(full)) : /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

test("every key the code asks for is in English (UK)", () => {
  const roots = ["apps/mobile/src", "packages/core/src", "packages/api/src", "supabase/functions"].map((d) => join(repo, d));
  const missing: string[] = [];
  for (const file of roots.flatMap(files)) {
    for (const m of readFileSync(file, "utf8").matchAll(/\b(?:(?:t|tx|tList|translate\([^,]+,)\s*\(?\s*|i18nKey=)["']([a-z]+:[\w.-]+)["']/g)) {
      const key = m[1]!;
      if (!hasKey(key) && !hasKey(key, { count: 1 }) && translateList(FALLBACK_LANGUAGE, key).length === 0) missing.push(`${file.slice(repo.length + 1)}: ${key}`);
    }
  }
  expect(missing).toEqual([]);
});

test("the language files hold words, not code or sentence pieces", () => {
  const bad = NAMESPACES.flatMap((ns) => leaves(en[ns]!).map(([k, v]) => [`${ns}:${k}`, v] as const)).filter(
    ([k, v]) =>
      // Routes, CSS and font names belong in the code.
      /\w\/\[\w+\]|rgba?\(|\d+px\b|^(Saira|Geist)_/.test(v) ||
      // A piece glued on to other text, such as " · Nudged you": the whole line belongs in one key with {{slots}}.
      (/^[\s·,;:]/.test(v) && !k.startsWith("screens:lib.breadcrumbs.") && !k.startsWith("screens:settings.nutrition.")),
  );
  expect(bad).toEqual([]);
});
