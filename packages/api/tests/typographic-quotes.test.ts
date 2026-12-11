// User-facing copy uses typographic apostrophes and quotes (’ “ ”), never straight ones (' ").
// Code is parsed, so only text a person can read is checked: JSX text and string literals that read
// as words. Comments, imports, types and identifiers are left alone.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

const repo = join(import.meta.dir, "..", "..", "..");
const roots = ["apps/mobile/src", "apps/mobile/app.config.ts", "packages/core/src", "packages/api/src", "apps/web/src/routes/auth.confirm.tsx", "apps/web/src/routes/post.$id.tsx"];

function files(path: string): string[] {
  const full = join(repo, path);
  if (statSync(full).isFile()) return [path];
  return readdirSync(full).flatMap((name) => files(join(path, name)));
}

/** Reads as words: has a letter and a space, or is a single word with an apostrophe in it. */
const prose = (text: string) => /[A-Za-z]/.test(text) && (/\s/.test(text) || /[A-Za-z]'[A-Za-z]/.test(text));
/** HTML or SVG built in code, such as email templates, where straight quotes are attribute syntax. */
const markup = (text: string) => /<\/?[a-z!][^>]*>?/i.test(text);

export function straightQuotes(source: string, fileName = "file.tsx"): string[] {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, fileName.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isLiteralTypeNode(node) || ts.isExternalModuleReference(node)) return;
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && /^(require|RegExp)$/.test(node.expression.text)) return;
    if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "RegExp") return;
    if (ts.isTemplateExpression(node) && markup(node.head.text + node.templateSpans.map((span) => span.literal.text).join(""))) return;
    let text: string | null = null;
    if (ts.isJsxText(node)) text = /['"]/.test(node.text) ? node.text : null;
    else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      text = /['"]/.test(node.text) && prose(node.text) && !markup(node.text) ? node.text : null;
    }
    if (text !== null) {
      const { line } = sf.getLineAndCharacterOfPosition(node.getStart());
      found.push(`${fileName}:${line + 1}: ${text.trim().slice(0, 80)}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

describe("typographic quotes in copy", () => {
  test("flags straight quotes in copy and nothing else", () => {
    expect(straightQuotes(`const a = <Text>Today's session</Text>;`)).toHaveLength(1);
    expect(straightQuotes(`const a = "Don't stop";`)).toHaveLength(1);
    expect(straightQuotes(`const a = \`It's \${n} days\`;`)).toHaveLength(1);
    expect(straightQuotes(`const a = 'Say "hi" now';`)).toHaveLength(1);
    expect(straightQuotes(`import x from 'react'; const a = "Today’s session"; type T = 'a' | 'b';`)).toHaveLength(0);
    expect(straightQuotes(`// it's a comment\nconst a = <Text>It’s fine</Text>;`)).toHaveLength(0);
    expect(straightQuotes(`const a = \`<td style="color:\${c};">Hi there</td>\`; const b = '<rect x="1" y="2"/>';`)).toHaveLength(0);
  });

  const sources = roots.flatMap(files).filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith(".gen.ts"));
  for (const file of sources) {
    test(file, () => {
      expect(straightQuotes(readFileSync(join(repo, file), "utf8"), file)).toEqual([]);
    });
  }
});
