// The guard for development previews (apps/mobile/src/app/dev/*.tsx, opened as fourcore://dev/...). A preview is
// opened on a development build signed in to a real account, so it must draw made-up state only: nothing it reaches may
// write to the account, the query cache or the phone's storage, reach the network, or open a real screen.
//
// checkPreview walks everything an entry file reaches inside the repo (the @/ alias, relative paths, @4core/core) and
// returns every problem it finds. It reads source through the TypeScript compiler, not with line patterns, so comments,
// strings, quote styles (backquotes included), line breaks and renamed imports cannot hide anything. It is a pure
// function over a file reader, so tests can run it on an in-memory tree as well as on disk.
//
// What it refuses, in every file reached:
// - App modules that reach data, the cache, storage or our own native code (below), and any package that is not on
//   the allow list of drawing packages; from react-native, any name that is not a drawing part (Share, Linking, ...).
// - Names that write, clear, mutate or navigate, found as identifiers anywhere in the syntax tree: a call, a property
//   access (useRouter().push), a JSX tag (<Link>), a destructured key, the original name of a renamed import, or a
//   string used as a property key (client["setQueryData"]).
// - require() or import() of anything but a plain string, and require used other than as a call.
// From modules that both read and write (MIXED), only the named reads listed may be imported, checked by the original
// name even when renamed with `as`. A namespace, default, side-effect, require(), import() or `export *` of them fails.
//
// The one allowed use of the query library: the entry file itself (the route under app/dev, never anything it
// imports) may make its own in-memory client and provider to feed made-up data to what it draws. It is told apart by
// syntax: the only names imported from @tanstack/react-query are QueryClient and QueryClientProvider, not renamed;
// QueryClient appears only as `new QueryClient(...)`; that client is bound by `const x = new QueryClient(...)` or
// `const [x] = useState(() => new QueryClient(...))`; QueryClientProvider appears only as a JSX tag; and
// setQueryData or setQueriesData are called only on such a binding. The app's real client cannot be reached at all
// (useQueryClient and lib/query-client are refused), so a client made this way is always a fresh one in memory.
import { posix } from "node:path";
import ts from "typescript";

/** Reads a file by its path from the repo root ("apps/mobile/src/..."); null when there is no such file. */
export type Reader = (path: string) => string | null;

export type GuardResult = { problems: string[]; walked: string[] };

const SRC = "apps/mobile/src/";
const CORE = "packages/core/src/";

/**
 * Packages a preview may reach: only ones that draw, animate, lay out, load fonts or buzz. Anything else (data, storage,
 * the share sheet, other apps, permissions, the network, store review, updates, background tasks) fails until someone
 * has looked at it and added it here. expo-router, react-native and the entry's in-memory query client are judged by
 * name below, not here.
 */
const ALLOWED_PACKAGES: RegExp[] = [
  /^react$/,
  /^react\/jsx-runtime$/,
  /^react-native-svg$/,
  /^react-native-reanimated$/,
  /^react-native-gesture-handler$/,
  /^react-native-screens$/,
  /^react-native-safe-area-context$/,
  /^react-native-keyboard-controller$/,
  /^react-native-body-highlighter\/dist\/assets\//,
  // The body diagram itself (components/progress/MuscleBody.tsx): it imports only react, react-native-svg and its own
  // drawings, and draws an SVG. Read on 26 December 2026 for the exercise sheet preview.
  /^react-native-body-highlighter$/,
  /^lucide-react-native$/,
  /^expo-image$/,
  /^expo-haptics$/,
  /^expo-glass-effect$/,
  /^expo-symbols$/,
  /^@expo\/ui(\/|$)/,
  /^expo-font$/,
  /^@expo-google-fonts\//,
  /^expo-keep-awake$/,
  /^qrcode$/,
];

/**
 * The named imports react-native may give. Left out on purpose: Share (the share sheet), Linking, NativeModules,
 * TurboModuleRegistry, Settings, DevSettings, Appearance, BackHandler, PermissionsAndroid, Alert and Vibration.
 * I18nManager is here because components read isRTL; its writes (forceRTL, allowRTL, swapLeftAndRightInRTL) are
 * refused by name below.
 */
const REACT_NATIVE_NAMES = new Set([
  "AccessibilityInfo", "ActivityIndicator", "Animated", "AppState", "Dimensions", "Easing", "FlatList", "I18nManager", "Image", "ImageBackground",
  "InteractionManager", "Keyboard", "LayoutAnimation", "Modal", "PixelRatio", "Platform", "Pressable", "RefreshControl", "ScrollView", "SectionList",
  "StyleSheet", "Switch", "Text", "TextInput", "TouchableOpacity", "TouchableWithoutFeedback", "View", "VirtualizedList", "processColor", "useAnimatedValue",
  "useColorScheme", "useWindowDimensions",
  // findNodeHandle only reads a view's tag to compare it (ui/keyboard.tsx); it cannot navigate, write, share or open anything.
  "findNodeHandle",
  // Types imported without `type`: erased, but named here so they pass.
  "ColorValue", "GestureResponderEvent", "ImageSourcePropType", "ImageStyle", "LayoutChangeEvent", "NativeScrollEvent", "NativeSyntheticEvent", "StyleProp", "TextStyle", "ViewStyle",
]);

/** App modules that read or write the account or the cache, or run our own native code: refused outright, not walked. */
const BANNED_FILES: Array<[RegExp, string]> = [
  [/^apps\/mobile\/src\/data\//, "the account and the query cache"],
  [/^apps\/mobile\/src\/lib\/(supabase|query|query-client|history-refresh|auth|secure-storage|live-saves|sign-out|purchases|analytics|analytics-sync|push)\.tsx?$/, "the account, the cache or storage"],
  [/^apps\/mobile\/modules\//, "our own native code (Instagram Stories, MusicKit)"],
  [/^packages\/api\//, "the account (packages/api)"],
  [/^supabase\//, "the back end"],
];

/** Modules that both read and write: not walked, and only these named reads may be imported from them. */
export const MIXED: Record<string, readonly string[]> = {
  "apps/mobile/src/lib/prefs.ts": ["usePrefs", "useUnits", "useWeekSetting", "usePrefsReady", "currentPrefs", "currentWeekSetting", "phoneRegion"],
  "apps/mobile/src/lib/i18n.ts": ["t", "listParts", "useLanguage"],
  "apps/mobile/src/lib/language.tsx": ["useDevLanguage", "phoneLanguages"],
  // askPlayFair raises the real pledge sheet, whose only button saves the pledge to the account.
  "apps/mobile/src/lib/play-fair.ts": ["usePlayFairAsk"],
};

/**
 * The names expo-router may give anything a preview reaches. router, useNavigation and Redirect only in the narrow uses
 * below. useIsFocused only returns whether this screen is in front (ui/Screen.tsx follows the keyboard only then): it
 * cannot navigate, write, share or open anything, and it takes no callback.
 */
const ROUTER_NAMES = new Set(["router", "useNavigation", "Stack", "useLocalSearchParams", "useGlobalSearchParams", "usePathname", "useSegments", "useFocusEffect", "useIsFocused", "Redirect"]);
/** From expo-router/react-navigation, only the header height, to place a banner under the header. */
const HEADER_NAMES = new Set(["useHeaderHeight"]);

/** Identifiers that write, clear, mutate, navigate or reach the network, wherever they appear in the syntax tree. */
const BANNED_NAMES: Record<string, string> = {
  setQueryData: "a cache write",
  setQueriesData: "a cache write",
  removeQueries: "a cache write",
  invalidateQueries: "a cache write",
  resetQueries: "a cache write",
  refetchQueries: "a cache write",
  cancelQueries: "a cache write",
  clearQueryCache: "a cache write",
  queryClient: "the app's query client",
  useQueryClient: "the app's query client",
  QueryClient: "a query client",
  QueryClientProvider: "a query client",
  useMutation: "a mutation",
  mutate: "a mutation",
  mutateAsync: "a mutation",
  setPrefs: "a setting write",
  PrefsSync: "a setting write",
  AsyncStorage: "storage on the phone",
  SecureStore: "secure storage",
  router: "navigation",
  useRouter: "navigation",
  useNavigation: "navigation",
  useNavigationContainerRef: "navigation",
  useRootNavigation: "navigation",
  useLinkTo: "navigation",
  navigate: "navigation",
  CommonActions: "navigation",
  StackActions: "navigation",
  Link: "navigation",
  Redirect: "navigation",
  Linking: "a link out",
  openURL: "a link out",
  fetch: "the network",
  XMLHttpRequest: "the network",
  WebSocket: "the network",
  requireNativeModule: "native code",
  requireOptionalNativeModule: "native code",
  NativeModules: "native code",
  TurboModuleRegistry: "native code",
  forceRTL: "a setting kept on the phone",
  allowRTL: "a setting kept on the phone",
  swapLeftAndRightInRTL: "a setting kept on the phone",
  setColorScheme: "a setting kept on the phone",
  reloadAsync: "a restart",
  eval: "code from a string",
  Function: "code from a string",
  Reflect: "a hidden property access",
};

const CODE = /\.(ts|tsx)$/;
const ASSET = /\.(png|jpe?g|gif|webp|svg|json|ttf|otf|mp3|wav|m4a|mp4|lottie)$/;

type Ref = {
  spec: string;
  /** "named" lists the original names taken; the others take the whole module. */
  form: "named" | "default" | "namespace" | "side-effect" | "export-all" | "require" | "dynamic";
  names: Array<{ name: string; renamed: boolean }>;
  node: ts.Node;
};

type Analysis = { refs: Ref[]; problems: string[]; sf: ts.SourceFile };

const cache = new Map<string, Analysis>();

function stringOf(node: ts.Node | undefined): string | null {
  if (!node) return null;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  return null;
}

function nameOf(node: ts.ModuleExportName): string {
  return ts.isIdentifier(node) ? node.text : node.text;
}

/** True for `if (!__DEV__) return <Redirect href="/" />;`, the release guard every preview has. */
function isReleaseGuard(tag: ts.Node): boolean {
  const el = tag.parent;
  if (!el || !ts.isJsxSelfClosingElement(el) || el.tagName !== tag) return false;
  const attrs = el.attributes.properties;
  if (attrs.length !== 1) return false;
  const href = attrs[0]!;
  if (!ts.isJsxAttribute(href) || href.name.getText() !== "href" || !href.initializer || stringOf(href.initializer) !== "/") return false;
  let up: ts.Node = el.parent;
  while (ts.isParenthesizedExpression(up)) up = up.parent;
  if (!ts.isReturnStatement(up)) return false;
  const iff = ts.isBlock(up.parent) && up.parent.statements.length === 1 ? up.parent.parent : up.parent;
  return ts.isIfStatement(iff) && iff.expression.getText().replace(/\s/g, "") === "!__DEV__";
}

/** Names bound to a fresh in-memory client: `const x = new QueryClient(...)` or `const [x] = useState(() => new QueryClient(...))`. */
function isFreshClient(expr: ts.Expression | undefined): boolean {
  if (!expr) return false;
  if (ts.isNewExpression(expr) && ts.isIdentifier(expr.expression) && expr.expression.text === "QueryClient") return true;
  return false;
}

function inMemoryClients(sf: ts.SourceFile): Set<string> {
  const names = new Set<string>();
  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclarationList(node) && node.flags & ts.NodeFlags.Const) {
      for (const d of node.declarations) {
        if (ts.isIdentifier(d.name) && isFreshClient(d.initializer)) names.add(d.name.text);
        if (ts.isArrayBindingPattern(d.name) && d.initializer && ts.isCallExpression(d.initializer) && ts.isIdentifier(d.initializer.expression) && d.initializer.expression.text === "useState") {
          const first = d.name.elements[0];
          const arg = d.initializer.arguments[0];
          if (first && ts.isBindingElement(first) && ts.isIdentifier(first.name) && arg && ts.isArrowFunction(arg) && ts.isExpression(arg.body) && isFreshClient(arg.body as ts.Expression)) names.add(first.name.text);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return names;
}

/** Is this identifier use part of the allowed in-memory client pattern (entry file only)? */
function allowedInEntry(id: ts.Identifier, clients: Set<string>): boolean {
  const p = id.parent;
  if (id.text === "QueryClient") {
    if (ts.isImportSpecifier(p) && !p.propertyName) return true;
    return ts.isNewExpression(p) && p.expression === id;
  }
  if (id.text === "QueryClientProvider") {
    if (ts.isImportSpecifier(p) && !p.propertyName) return true;
    return (ts.isJsxOpeningElement(p) || ts.isJsxClosingElement(p) || ts.isJsxSelfClosingElement(p)) && p.tagName === id;
  }
  if (id.text === "setQueryData" || id.text === "setQueriesData") {
    return ts.isPropertyAccessExpression(p) && p.name === id && ts.isIdentifier(p.expression) && clients.has(p.expression.text) && ts.isCallExpression(p.parent) && p.parent.expression === p;
  }
  return false;
}

/**
 * `router` may only go back: `router.back()` or `router.canGoBack()`. Going back leaves the preview and opens no route of
 * its choosing. Any other use (push, replace, navigate, dismissTo, passing router on, a rename) is refused.
 */
function routerUseAllowed(id: ts.Identifier): boolean {
  const p = id.parent;
  if (ts.isImportSpecifier(p) && !p.propertyName) return true;
  return ts.isPropertyAccessExpression(p) && p.expression === id && (p.name.text === "back" || p.name.text === "canGoBack") && ts.isCallExpression(p.parent) && p.parent.expression === p;
}

const HOOKS_WITH_DEPS = new Set(["useEffect", "useLayoutEffect", "useMemo", "useCallback"]);

/**
 * `useNavigation` only as `const n = useNavigation()` where every use of n is `n.setOptions(...)` (the screen's own
 * header or sheet size) or an entry in a hook's dependency list. navigate, goBack, dispatch or passing n on are refused.
 */
function navigationUseAllowed(id: ts.Identifier, sf: ts.SourceFile): boolean {
  const p = id.parent;
  if (ts.isImportSpecifier(p) && !p.propertyName) return true;
  if (!(ts.isCallExpression(p) && p.expression === id && p.arguments.length === 0)) return false;
  const d = p.parent;
  if (!ts.isVariableDeclaration(d) || !ts.isIdentifier(d.name) || !(d.parent.flags & ts.NodeFlags.Const)) return false;
  const name = d.name.text;
  let ok = true;
  const visit = (n: ts.Node) => {
    if (ts.isIdentifier(n) && n.text === name && n !== d.name) {
      const q = n.parent;
      const setOptions = ts.isPropertyAccessExpression(q) && q.expression === n && q.name.text === "setOptions" && ts.isCallExpression(q.parent) && q.parent.expression === q;
      const dep = ts.isArrayLiteralExpression(q) && ts.isCallExpression(q.parent) && q.parent.arguments[1] === q && ts.isIdentifier(q.parent.expression) && HOOKS_WITH_DEPS.has(q.parent.expression.text);
      if (!setOptions && !dep) ok = false;
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return ok;
}

/** Reads one file: what it names, and the problems inside it that do not depend on where its imports lead. */
function analyse(path: string, text: string, isEntry: boolean): Analysis {
  const key = `${isEntry ? "entry" : "part"}\0${path}\0${text}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const sf = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const refs: Ref[] = [];
  const problems: string[] = [];
  const clients = isEntry ? inMemoryClients(sf) : new Set<string>();
  const banned = (name: string, node: ts.Node) => {
    const why = Object.hasOwn(BANNED_NAMES, name) ? BANNED_NAMES[name] : undefined;
    if (!why) return;
    if (name === "Redirect" && ts.isIdentifier(node) && (isReleaseGuard(node) || ((ts.isImportSpecifier(node.parent) || ts.isJsxClosingElement(node.parent)) && !ts.isExportSpecifier(node.parent)))) return;
    if (isEntry && ts.isIdentifier(node) && allowedInEntry(node, clients)) return;
    if (name === "router" && ts.isIdentifier(node) && routerUseAllowed(node)) return;
    if (name === "useNavigation" && ts.isIdentifier(node) && navigationUseAllowed(node, sf)) return;
    problems.push(`${name} (${why})`);
  };

  const visit = (node: ts.Node) => {
    // Types are erased before the app runs: a type named Link or a `typeof router` does nothing.
    if ((ts.isTypeNode(node) && !ts.isExpressionWithTypeArguments(node)) || ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node)) return;
    if (ts.isImportDeclaration(node)) {
      const spec = stringOf(node.moduleSpecifier)!;
      const clause = node.importClause;
      if (clause?.isTypeOnly) return; // `import type`: erased, never loaded.
      if (!clause) refs.push({ spec, form: "side-effect", names: [], node });
      else {
        if (clause.name) refs.push({ spec, form: "default", names: [], node });
        const b = clause.namedBindings;
        if (b && ts.isNamespaceImport(b)) refs.push({ spec, form: "namespace", names: [], node });
        if (b && ts.isNamedImports(b)) refs.push({ spec, form: "named", names: b.elements.filter((e) => !e.isTypeOnly).map((e) => ({ name: nameOf(e.propertyName ?? e.name), renamed: !!e.propertyName })), node });
      }
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      const spec = stringOf(node.moduleSpecifier)!;
      if (node.isTypeOnly) return;
      const c = node.exportClause;
      if (!c || ts.isNamespaceExport(c)) refs.push({ spec, form: "export-all", names: [], node });
      else refs.push({ spec, form: "named", names: c.elements.filter((e) => !e.isTypeOnly).map((e) => ({ name: nameOf(e.propertyName ?? e.name), renamed: !!e.propertyName })), node });
    } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
      if (node.isTypeOnly) return;
      const spec = stringOf(node.moduleReference.expression);
      if (spec === null) problems.push("import = require of a computed path");
      else refs.push({ spec, form: "require", names: [], node });
    } else if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(node.expression) && node.expression.text === "require"))) {
      const dynamic = node.expression.kind === ts.SyntaxKind.ImportKeyword;
      const spec = stringOf(node.arguments[0]);
      if (spec === null || node.arguments.length !== 1) problems.push(`${dynamic ? "import()" : "require()"} of a computed path`);
      else refs.push({ spec, form: dynamic ? "dynamic" : "require", names: [], node });
      for (const a of node.arguments) visit(a);
      return;
    }

    if (ts.isIdentifier(node)) {
      if (node.text === "require" && !(ts.isCallExpression(node.parent) && node.parent.expression === node)) problems.push("require used other than as a call");
      banned(node.text, node);
    }
    // A banned name written as a string where it names a property: c["setQueryData"], { "setPrefs": x }, import { "setPrefs" as x }.
    if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && Object.hasOwn(BANNED_NAMES, node.text)) {
      const p = node.parent;
      if ((ts.isElementAccessExpression(p) && p.argumentExpression === node) || ts.isComputedPropertyName(p) || (ts.isBindingElement(p) && p.propertyName === node) || (ts.isPropertyAssignment(p) && p.name === node) || ts.isImportSpecifier(p) || ts.isExportSpecifier(p)) banned(node.text, node);
    }
    // Any computed property read whose key is not a plain string or number could spell a banned name at run time.
    if (ts.isElementAccessExpression(node) && ts.isBinaryExpression(node.argumentExpression) && node.argumentExpression.operatorToken.kind === ts.SyntaxKind.PlusToken && [node.argumentExpression.left, node.argumentExpression.right].every((s) => ts.isStringLiteralLike(s))) problems.push("a property name built from strings");
    ts.forEachChild(node, visit);
  };
  visit(sf);
  const out = { refs, problems, sf };
  cache.set(key, out);
  return out;
}

/** Where a module specifier leads: a repo path, an asset (null file), or a package. */
function resolveSpec(spec: string, from: string, read: Reader): { file: string } | { asset: true } | { pkg: string } | { missing: string } {
  let base: string | null = null;
  if (spec.startsWith("@/assets/")) return { asset: true };
  if (spec.startsWith("@/")) base = SRC + spec.slice(2);
  else if (spec.startsWith("./") || spec.startsWith("../") || spec === "." || spec === "..") base = posix.normalize(posix.join(posix.dirname(from), spec));
  else if (spec === "@4core/core") base = CORE + "index";
  else if (spec.startsWith("@4core/core/")) base = CORE + spec.slice("@4core/core/".length);
  else return { pkg: spec };
  if (base.startsWith("../") || posix.isAbsolute(base)) return { missing: `${spec} (outside the repo)` };
  if (ASSET.test(base)) return { asset: true };
  const tries = CODE.test(base) ? [base] : [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`];
  for (const t of tries) if (read(t) !== null) return { file: t };
  return { missing: spec };
}

const short = (path: string) => (path.startsWith(SRC) ? path.slice(SRC.length) : path);

function formText(ref: Ref): string {
  return ref.form === "named" ? "" : ` (${ref.form === "export-all" ? "export *" : ref.form})`;
}

/** True when the source has the release guard in code (not in a comment or string): `if (!__DEV__) return <Redirect href="/" />`. */
export function hasReleaseGuard(path: string, text: string): boolean {
  const sf = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  let found = false;
  const visit = (n: ts.Node) => {
    if (ts.isJsxSelfClosingElement(n) && ts.isIdentifier(n.tagName) && n.tagName.text === "Redirect" && isReleaseGuard(n.tagName)) found = true;
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return found;
}

/** Everything wrong with the preview at `entry` (a repo path), read through `read`. Empty problems when it is safe. */
export function checkPreview(read: Reader, entry: string): GuardResult {
  const problems = new Set<string>();
  const seen = new Set<string>();
  const queue = [entry];
  while (queue.length) {
    const file = queue.shift()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const text = read(file);
    const here = short(file);
    if (text === null) {
      problems.add(`${here}: cannot be read`);
      continue;
    }
    const isEntry = file === entry;
    const { refs, problems: inside } = analyse(file, text, isEntry);
    for (const p of inside) problems.add(`${here}: ${p}`);
    for (const ref of refs) {
      const where = resolveSpec(ref.spec, file, read);
      if ("asset" in where) continue;
      if ("missing" in where) {
        problems.add(`${here}: cannot follow ${where.missing}`);
        continue;
      }
      if ("pkg" in where) {
        const pkg = where.pkg;
        if (pkg === "expo-router" || pkg.startsWith("expo-router/")) {
          const names = pkg === "expo-router" ? ROUTER_NAMES : pkg === "expo-router/react-navigation" ? HEADER_NAMES : null;
          if (!names || ref.form !== "named") problems.add(`${here}: ${pkg}${formText(ref)} (navigation)`);
          else for (const n of ref.names) if (!names.has(n.name) || (n.name === "Redirect" && n.renamed)) problems.add(`${here}: ${pkg} ${n.name}${n.renamed ? " renamed" : ""} (navigation)`);
          continue;
        }
        if (pkg === "@tanstack/react-query" && isEntry && ref.form === "named" && ref.names.every((n) => !n.renamed && (n.name === "QueryClient" || n.name === "QueryClientProvider"))) continue;
        if (pkg === "react-native") {
          if (ref.form !== "named") problems.add(`${here}: react-native${formText(ref)} (only named drawing parts)`);
          else for (const n of ref.names) if (!REACT_NATIVE_NAMES.has(n.name)) problems.add(`${here}: react-native ${n.name} (not a drawing part)`);
          continue;
        }
        if (!ALLOWED_PACKAGES.some((re) => re.test(pkg))) problems.add(`${here}: package ${pkg} (not on the allow list)`);
        continue;
      }
      const target = where.file;
      const bannedFile = BANNED_FILES.find(([re]) => re.test(target));
      if (bannedFile) {
        problems.add(`${here}: imports ${short(target)} (${bannedFile[1]})`);
        continue;
      }
      const reads = MIXED[target];
      if (reads) {
        if (ref.form !== "named") problems.add(`${here}: ${short(target)}${formText(ref)} (only named reads)`);
        else for (const n of ref.names) if (!reads.includes(n.name)) problems.add(`${here}: ${n.name} from ${short(target)} (not a read)`);
        continue;
      }
      if (!target.startsWith("apps/mobile/") && !target.startsWith("packages/core/")) {
        problems.add(`${here}: reaches ${target}, outside the app and core`);
        continue;
      }
      if (!CODE.test(target)) continue;
      queue.push(target);
    }
  }
  return { problems: [...problems].sort(), walked: [...seen].sort() };
}
