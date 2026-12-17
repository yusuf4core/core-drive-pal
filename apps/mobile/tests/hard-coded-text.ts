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
/** Of those, the ones that are never a code: a plain lower-case word such as "closed" is shown as it is. */
const ALWAYS_SHOWN = new Set(["text", "accessibilityLabel", "accessibilityHint", "placeholder", "caption"]);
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
    /^(Saira|Geist)_/.test(b) ||
    /rgba?\(|\d+px\b/.test(b)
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

/** A t("…") call, or a ternary whose every branch is one (or nothing). */
function translatedCall(e: ts.Expression): boolean {
  if (ts.isParenthesizedExpression(e)) return translatedCall(e.expression);
  if (ts.isCallExpression(e)) return /^(t|tx)$/.test(e.expression.getText());
  if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return e.text === "";
  if (ts.isConditionalExpression(e)) return translatedCall(e.whenTrue) && translatedCall(e.whenFalse);
  return false;
}

/** Hard-coded text in one file. */
export function findInSource(file: string, source: string): Finding[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out: Finding[] = [];
  const add = (node: ts.Node, text: string) => out.push({ file, line: sf.getLineAndCharacterOfPosition(node.getStart()).line + 1, text: text.trim().replace(/\s+/g, " ") });
  const visit = (node: ts.Node) => {
    // A sentence put together from a translated piece and other words or values around it, such as
    // {t("of")} {total} {t("today")}: the whole sentence belongs in one key with {{slots}}.
    if (ts.isJsxElement(node)) {
      const kids = node.children.filter((k) => !(ts.isJsxText(k) && k.containsOnlyTriviaWhiteSpaces) && !(ts.isJsxExpression(k) && k.expression && ts.isStringLiteral(k.expression) && !k.expression.text.trim()));
      const translated = kids.some((k) => ts.isJsxExpression(k) && k.expression && translatedCall(k.expression));
      // Whole sentences side by side, or parts each translated and set apart with " · ", are fine.
      const other = kids.find((k) => !(ts.isJsxExpression(k) && k.expression && translatedCall(k.expression)) && !(ts.isJsxText(k) && /^[\s·]*$/.test(k.text)));
      if (translated && other) add(node, `joined: ${node.children.map((k) => k.getText()).join("").replace(/\s+/g, " ").slice(0, 120)}`);
    }
    if (ts.isJsxText(node)) {
      if (letters(node.text)) add(node, node.text);
      return;
    }
    // A list of labels, such as ["Poor", "Fair", "Good"]: each one a word or two that would show as it is.
    if (ts.isArrayLiteralExpression(node) && node.elements.length >= 3 && node.elements.every((e) => (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) && label(e.text) && e.text.length <= 30) && where(node).kind !== "code") {
      add(node, node.elements.map((e) => (e as ts.StringLiteral).text).join(", "));
      return;
    }
    // A choice between labels, such as kind === "band" ? "Band" : "Bodyweight".
    if (ts.isConditionalExpression(node)) {
      const branch = (e: ts.Expression) => (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e) ? e.text : null);
      const [yes, no] = [branch(node.whenTrue), branch(node.whenFalse)];
      if (yes !== null && no !== null && [yes, no].every((v) => /^\p{Lu}\p{Ll}[\p{L}’-]*( [\p{L}’-]+)?$/u.test(v)) && where(node).kind !== "code") {
        add(node, `${yes}, ${no}`);
        return;
      }
    }
    // A map half moved to the language files: { get system() { return t("…"); }, light: "Light", dark: "Dark" }.
    if (ts.isObjectLiteralExpression(node) && node.properties.some((q) => ts.isGetAccessorDeclaration(q))) {
      for (const q of node.properties)
        if (ts.isPropertyAssignment(q) && !["family", "id", "code", "category"].includes(q.name.getText().replace(/^["']|["']$/g, "")) && (ts.isStringLiteral(q.initializer) || ts.isNoSubstitutionTemplateLiteral(q.initializer)) && /^\p{Lu}\p{Ll}[\p{L}’ -]*$/u.test(q.initializer.text)) add(q.initializer, q.initializer.text);
    }
    // A map of labels, such as { base: "Base", build: "Build", peak: "Peak" }.
    if (ts.isObjectLiteralExpression(node) && node.properties.length >= 3) {
      const values = node.properties.map((q) => (ts.isPropertyAssignment(q) && (ts.isStringLiteral(q.initializer) || ts.isNoSubstitutionTemplateLiteral(q.initializer)) ? q.initializer.text : null));
      if (values.every((v) => v !== null && /^\p{Lu}[\p{L}’-]*( \p{Lu}[\p{L}’-]*)?$/u.test(v)) && where(node).kind !== "code") {
        add(node, values.join(", "));
        return;
      }
    }
    const text = staticText(node);
    if (text !== null) {
      // One word as a choice or a fallback, such as m.isMe ? "You" : m.firstName, or name ?? "Member".
      let up = node.parent;
      while (up && ts.isParenthesizedExpression(up)) up = up.parent;
      const branch = up && ((ts.isConditionalExpression(up) && up.condition !== node) || (ts.isBinaryExpression(up) && up.right === node && [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken].includes(up.operatorToken.kind)));
      if (branch && /^\p{Lu}\p{Ll}[\p{L}’-]*$/u.test(text) && where(node).kind !== "code") {
        add(node, text);
        return;
      }
      const w = where(node);
      const shown =
        w.kind === "jsx" ? letters(text) && (!codeLike(text) || /^\p{Ll}+$/u.test(text.trim())) : w.kind === "textCall" ? letters(text) && !codeLike(text) : w.kind === "textName" ? label(text) || prose(text) || (ALWAYS_SHOWN.has(w.name!) && /^\p{Ll}+( \p{Ll}+)*$/u.test(text.trim())) : w.kind === "free" ? prose(text) : false;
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
