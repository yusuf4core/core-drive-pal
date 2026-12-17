// Finds member-facing text written straight into code, where it should be t("namespace:key") with the words in the
// language files (docs/languages.md). Used by hard-coded-text.test.ts, and by hand:
//   bun apps/mobile/tests/hard-coded-text.ts
// It reads the syntax only, so it is quick, and errs towards flagging: anything that is not text is listed in
// hard-coded-text.allow.ts with the reason.
import ts from "typescript";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

export const REPO = join(import.meta.dir, "../../..");

/** Props and attributes whose value is shown or read out. */
const TEXT_NAMES = new Set([
  "label", "title", "accessibilityLabel", "accessibilityHint", "detail", "body", "placeholder", "subtitle", "hint", "intro",
  "message", "cta", "actionLabel", "confirmLabel", "cancelLabel", "emptyTitle", "emptyBody", "heading", "caption",
  "description", "note", "eyebrow", "headerTitle", "headerBackTitle", "text", "line", "tip", "question", "help", "summary",
  "lead", "footer", "status", "reason", "why", "explainer", "notificationTitle", "notificationBody", "dialogTitle", "answer",
  "headline", "tagline", "blurb", "warning",
]);
/** Calls whose string arguments are shown. */
const TEXT_CALLS = /^(toast|Alert\.alert|Alert\.prompt|Share\.share|AccessibilityInfo\.announceForAccessibility|announce)$/;
/** Calls whose string arguments are never shown. */
const CODE_CALLS = /^(t|tx|tList|translate|translateList|i18next\.t|require|console\.\w+|router\.\w+|Linking\.\w+|track|crumb|AsyncStorage\.\w+|.*\.(includes|startsWith|endsWith|split|replace|replaceAll|match|test|indexOf|from|select|eq|neq|rpc|invoke|channel|on|getItem|setItem|removeItem|has|get|set|delete|join|order|in|is|filter|upsert|insert|update|localeCompare|ilike|like)|RegExp|Error|TypeError|ignoreLogs|LogBox\.\w+)$/;

export interface Finding {
  file: string;
  line: number;
  text: string;
}

function letters(s: string): boolean {
  return /\p{L}{2,}/u.test(s);
}
function codeLike(s: string): boolean {
  const b = s.trim();
  return (
    /^[a-z0-9_\-./:@#?=&%*+\[\]()$]+$/.test(b) ||
    /^(https?:|\/|#|\.\/|mailto:|tel:|fourcore:)/.test(b) ||
    /^[A-Z][A-Z_0-9]+$/.test(b) ||
    /^[\w-]+\.[\w-]+(\.[\w-]+)*$/.test(b) ||
    /^(Saira|Geist)_/.test(b)
  );
}
/** Reads like a sentence or a label: starts with a capital or number and has a space, or ends a sentence. */
function prose(s: string): boolean {
  const b = s.trim();
  if (!letters(b) || codeLike(b)) return false;
  return (/^[A-Z0-9£“‘(+]/.test(b) && /\s/.test(b)) || (/[.?!…]$/.test(b) && /\s/.test(b));
}
function label(s: string): boolean {
  const b = s.trim();
  return letters(b) && !codeLike(b) && /^[A-Z0-9£“‘(+]/.test(b);
}

function staticText(node: ts.Node): string | null {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isTemplateExpression(node)) return [node.head.text, ...node.templateSpans.map((s) => `0${s.literal.text}`)].join("");
  return null;
}

function nameOf(n: ts.Node | undefined): string | undefined {
  if (!n) return undefined;
  if (ts.isIdentifier(n) || ts.isStringLiteral(n)) return n.text;
  if (ts.isJsxNamespacedName(n)) return n.name.text;
  return undefined;
}

/** Where a string sits, climbing through ternaries, ?? and the like. */
function where(node: ts.Node): { kind: "jsx" | "textName" | "textCall" | "free" | "code"; name?: string } {
  let n: ts.Node = node;
  let p = n.parent;
  while (
    p &&
    (ts.isParenthesizedExpression(p) ||
      ts.isAsExpression(p) ||
      ts.isSatisfiesExpression(p) ||
      ts.isNonNullExpression(p) ||
      (ts.isConditionalExpression(p) && p.condition !== n) ||
      (ts.isBinaryExpression(p) && [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.AmpersandAmpersandToken].includes(p.operatorToken.kind) && p.right === n) ||
      ts.isArrayLiteralExpression(p) ||
      ts.isTemplateSpan(p) ||
      ts.isTemplateExpression(p))
  ) {
    n = p;
    p = p.parent;
  }
  if (!p) return { kind: "code" };
  if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isLiteralTypeNode(p) || ts.isCaseClause(p) || ts.isElementAccessExpression(p) || ts.isComputedPropertyName(p)) return { kind: "code" };
  if (ts.isBinaryExpression(p)) return p.operatorToken.kind === ts.SyntaxKind.PlusToken ? { kind: "free" } : { kind: "code" };
  if (ts.isJsxAttribute(p) || (ts.isJsxExpression(p) && p.parent && ts.isJsxAttribute(p.parent))) {
    const name = nameOf((ts.isJsxAttribute(p) ? p : (p.parent as ts.JsxAttribute)).name)!;
    return TEXT_NAMES.has(name) ? { kind: "textName", name } : { kind: "code", name };
  }
  if (ts.isJsxExpression(p)) return { kind: "jsx" };
  if (ts.isPropertyAssignment(p) && p.initializer === n) {
    const name = nameOf(p.name);
    // An exercise in a plan: its name comes from the exercise files by id (exercises.ts currentExerciseName).
    if ((name === "name" || name === "exercise") && ts.isObjectLiteralExpression(p.parent) && p.parent.properties.some((q) => ["sets", "reps", "restSec"].includes(nameOf(q.name) ?? ""))) return { kind: "code" };
    // A value put into a translated sentence: words there belong in the sentence, as their own key.
    const call = p.parent.parent;
    if (ts.isCallExpression(call) && /^(t|tx)$/.test(call.expression.getText()) && call.arguments[1] === p.parent) return { kind: "jsx" };
    if (name && TEXT_NAMES.has(name)) return { kind: "textName", name };
    return { kind: "free", ...(name ? { name } : {}) };
  }
  if (ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p) || ts.isEnumMember(p) || ts.isTypeAliasDeclaration(p) || ts.isPropertySignature(p)) return { kind: "code" };
  if (ts.isCallExpression(p) || ts.isNewExpression(p)) {
    if (p.expression === n) return { kind: "code" };
    const call = p.expression.getText().replace(/\s+|\?/g, "");
    if (TEXT_CALLS.test(call)) return { kind: "textCall" };
    if (CODE_CALLS.test(call)) return { kind: "code" };
    return { kind: "free" };
  }
  if (ts.isThrowStatement(p) || ts.isTaggedTemplateExpression(p)) return { kind: "code" };
  return { kind: "free" };
}

/** Hard-coded text in one file. */
export function findInSource(file: string, source: string): Finding[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out: Finding[] = [];
  const add = (node: ts.Node, text: string) => out.push({ file, line: sf.getLineAndCharacterOfPosition(node.getStart()).line + 1, text: text.trim().replace(/\s+/g, " ") });
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node)) {
      if (letters(node.text)) add(node, node.text);
      return;
    }
    // A list of labels, such as ["Poor", "Fair", "Good"]: each one a word or two that would show as it is.
    if (ts.isArrayLiteralExpression(node) && node.elements.length >= 3 && node.elements.every((e) => (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) && label(e.text) && e.text.length <= 30) && where(node).kind !== "code") {
      add(node, node.elements.map((e) => (e as ts.StringLiteral).text).join(", "));
      return;
    }
    const text = staticText(node);
    if (text !== null) {
      const w = where(node);
      const shown =
        w.kind === "jsx" || w.kind === "textCall" ? letters(text) && !codeLike(text) : w.kind === "textName" ? label(text) || prose(text) : w.kind === "free" ? prose(text) : false;
      if (shown) {
        add(node, text);
        return;
      }
      if (ts.isTemplateExpression(node)) ts.forEachChild(node, visit);
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? files(full) : /\.(ts|tsx)$/.test(name) && !name.endsWith(".d.ts") ? [full] : [];
  });
}

/** The code the rule covers: the app’s screens, components and helpers, and core. */
export const SCANNED = ["apps/mobile/src", "packages/core/src", "packages/api/src"];

export function findAll(): Finding[] {
  return SCANNED.flatMap((d) => files(join(REPO, d))).flatMap((f) => findInSource(relative(REPO, f), readFileSync(f, "utf8")));
}

if (import.meta.main) {
  const found = findAll();
  for (const f of found) console.log(`${f.file}:${f.line}  ${f.text}`);
  console.log(`${found.length} found`);
}
