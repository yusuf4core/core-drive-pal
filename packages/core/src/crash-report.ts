// What a crash report may carry. Pure: apps/mobile/src/lib/monitoring.ts hands every breadcrumb and every event to
// these functions before Sentry keeps or sends it, so the rules hold whatever the Sentry SDK version records.
//
// A report may hold: the error's type, its stack, a scrubbed error message, the device model and OS, the app version
// and update channel, and navigation breadcrumbs that name screens by their route template ("/food/[id]").
// A report may not hold: anything the member typed, tapped or was shown (labels, text, names, titles, foods,
// messages, weights), route params, URLs or deep links, emails, ids, the user, network, console or touch breadcrumbs,
// screenshots or the view hierarchy.
//
// Two limits. scrubText cannot recognise a member's words with nothing around them (see there). And crashes the native
// layer catches itself (native crashes, ANRs, app hangs) never pass through these functions: they carry the native
// exception message unscrubbed, the native user (a random install id) and the native contexts. JavaScript breadcrumbs
// synced to native are already filtered, and the Android native SDK records no tap breadcrumbs at all
// (io.sentry.breadcrumbs.user-interaction is false in the manifest: apps/mobile/plugins/with-native-fixes.js).
// Nothing is recorded before the options in monitoring.ts apply: the native SDK is started from JavaScript with them.

/** Breadcrumb categories a report keeps. Everything else (touch, ui.*, http, xhr, fetch, console, deeplink, device.*,
 * app.lifecycle, sentry.event and any category a later SDK adds) is dropped. */
export const CRASH_REPORT_BREADCRUMBS: ReadonlySet<string> = new Set(["navigation"]);

/** The parts of a Sentry breadcrumb these rules read. Structural, so core needs no Sentry types. */
export type CrashBreadcrumb = {
  category?: string;
  type?: string;
  level?: string;
  timestamp?: number;
  message?: string;
  data?: Record<string, unknown>;
};

/**
 * The static route names in the app (apps/mobile/src/app), plus Expo Router's own. A mobile test fails when a screen
 * has a static segment missing from this list, so it cannot fall behind.
 */
export const ROUTE_SEGMENTS: ReadonlySet<string> = new Set([
  "_layout", "_sitemap", "+native-intent", "+not-found", "index",
  "about", "account", "activity", "add", "answer", "appearance", "apple", "apps", "auth", "badges", "benchmarks",
  "best-lifts", "body", "challenge", "chat", "chats", "coach", "collections", "compare", "confirm", "confirm-email",
  "connected", "consent", "copy", "core", "describe", "dev", "diet", "edit", "email", "email-change", "event", "export",
  "fine-tune", "food", "forgot-password", "free-forever", "fuel", "fuel-card", "fuel-past-day", "fuel-past-day-sheet",
  "fuel-text", "greeting", "group", "health-connect", "help", "history", "how", "icons", "import", "inbox", "indoor", "intervals",
  "invite", "join", "language", "league", "library", "licences", "list", "log", "logger", "member", "metrics",
  "moderation", "muscle", "music", "new", "new-post", "notifications", "nutrition", "onboarding", "one-on-one",
  "password", "photos", "pick", "plan", "plan-answers", "plan-editor-extras", "play-fair", "plus", "post", "privacy",
  "profile", "progress", "recap", "report", "reset-password", "route-suggest", "run", "save", "save-meal", "scan",
  "session", "settings", "share", "shared-links", "sign-in", "sign-in-buttons", "sleep", "squad", "streak",
  "subscription", "summary", "swap", "target", "targets", "templates", "timer", "today-brief", "together", "train",
  "training", "under-18", "units", "username", "water", "weight", "whats-new", "why-plan", "workout", "wrapped",
]);

/** A route segment that is a template: "[id]", "[...rest]", a group "(tabs)", or a static name on the list. */
export function templateSegment(segment: string): boolean {
  return /^\[(?:\.\.\.)?[A-Za-z][A-Za-z0-9]*\]$/.test(segment) || /^\([a-z0-9-]+\)$/.test(segment) || ROUTE_SEGMENTS.has(segment);
}

/**
 * A route name only if every segment is a template segment. The SDK builds route names from the router's segments,
 * which are templates already; this is the guard if it ever does not. A value (an id, a code, a username, a search)
 * is refused, unless it happens to equal a static route name such as "food".
 */
export function routeTemplate(name: unknown): string | undefined {
  if (typeof name !== "string" || name.length === 0 || name.length > 120) return undefined;
  if (name === "/") return name;
  const segments = name.replace(/^\//, "").split("/");
  if (segments.length > 8 || !segments.every(templateSegment)) return undefined;
  return name;
}

/**
 * The breadcrumb as a report may keep it, or null to drop it. Only navigation is kept, rebuilt from the route
 * templates alone: the SDK's own message, params, URLs, hrefs and paths are never copied across.
 */
export function crashBreadcrumb<T extends CrashBreadcrumb>(crumb: T): T | null {
  if (!crumb || typeof crumb !== "object" || !crumb.category || !CRASH_REPORT_BREADCRUMBS.has(crumb.category)) return null;
  const data = crumb.data && typeof crumb.data === "object" ? crumb.data : undefined;
  const from = routeTemplate(data?.from);
  const to = routeTemplate(data?.to);
  const kept: CrashBreadcrumb = {
    category: crumb.category,
    type: "navigation",
    message: to ? `Navigation to ${to}` : "Navigation",
    data: { ...(from ? { from } : {}), ...(to ? { to } : {}) },
  };
  if (crumb.level !== undefined) kept.level = crumb.level;
  if (crumb.timestamp !== undefined) kept.timestamp = crumb.timestamp;
  return kept as T;
}

const MAX_TEXT = 200;
/** Only the start of a message is scrubbed: the patterns cost more on long text, and the report keeps 200 at most. */
const MAX_INPUT = 1000;

/**
 * An error message with what could be a person's data taken out: emails (also written "sam @ example.com",
 * "sam%40example.com" or "sam(at)example.com"), quoted values (where server and database errors echo a row or an
 * input), "Key (column)=(value)" details and "Failing row contains (...)" rows, URLs (only the site is kept), any
 * "?query", ids, tokens and long numbers. What is left is the wording the code chose, capped at 200 characters.
 *
 * What it cannot recognise: plain words with nothing around them ("Food Chicken tikka not found"), text after a lone
 * apostrophe ("Jake's iPhone") and short codes ("Invalid code K7Q2PX"). Nothing in this codebase builds a message like
 * that; a third-party library could.
 */
export function scrubText(text: string): string {
  const out = text
    .slice(0, MAX_INPUT)
    .replace(/[^\s@"'“”‘’<>()]+ ?(?:@|%40|\(at\)|\[at\]) ?[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/gi, "[email]")
    .replace(/[^\s@"'“”‘’<>()]+@[^\s@"'“”‘’<>()]+/g, "[email]")
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/([^\s/?#"'“”‘’<>]+)[^\s"'“”‘’<>]*/gi, (_m, host: string) => `[url ${host.replace(/^[^@]*@/, "")}]`)
    // A path or host without a scheme ("supabase.co/rest/v1/foods?name=eq.Banana"): the query goes.
    .replace(/\?[^\s"'“”‘’<>]+/g, "?[query]")
    // Database details echo the row: the rest of the line goes, nested brackets and all.
    .replace(/Key \([^)\n]*\)=\([^\n]*\)/g, "Key [row]")
    .replace(/Failing row contains[^\n]*/g, "Failing row contains [row]")
    .replace(/"[^"]*"|“[^”]*”|‘[^’]*’|«[^»]*»|`[^`]*`/g, "[value]")
    // JavaScript engines quote the property they could not read ("Cannot read property 'name' of undefined"): code,
    // so a property name or path quoted after "property" or "evaluating" stays. Any other single-quoted text goes.
    .replace(/(property |Property |evaluating )?'([^']*)'/g, (m, lead: string | undefined, inner: string) => (lead && /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*(?:\(\))?$/.test(inner) ? m : `${lead ?? ""}[value]`))
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "[id]")
    .replace(/\beyJ[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*/g, "[token]")
    .replace(/\b(?=[A-Za-z0-9_-]*\d)[A-Za-z0-9_-]{16,}\b/g, "[id]")
    .replace(/\+?\d[\d\s-]{6,}\d/g, "[number]");
  return out.length > MAX_TEXT ? `${out.slice(0, MAX_TEXT)}...` : out;
}

/** The parts of a Sentry event these rules touch. Structural, so core needs no Sentry types. */
export type CrashEvent = {
  message?: string | { message?: string; formatted?: string; params?: unknown };
  logentry?: { message?: string; formatted?: string; params?: unknown };
  exception?: { values?: { type?: string; value?: string; mechanism?: { type?: string; handled?: boolean; data?: unknown } }[] };
  breadcrumbs?: CrashBreadcrumb[];
  user?: unknown;
  request?: unknown;
  extra?: unknown;
  server_name?: string;
  transaction?: string;
  contexts?: Record<string, unknown>;
};

/** Contexts a report keeps: the phone, the app and the error's own React component stack. */
export const CRASH_REPORT_CONTEXTS: ReadonlySet<string> = new Set(["app", "device", "os", "culture", "runtime", "react", "react_native_context", "expo_constants", "ota_updates", "turbo_module", "trace"]);

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * The event as it may leave the phone. Runs last (Sentry's beforeSend), after the SDK has merged in what the native
 * layer recorded, so it filters native breadcrumbs too. Returns the same event, changed in place. A part in a shape it
 * does not expect is removed, never passed on as it is.
 */
export function scrubCrashEvent<T extends CrashEvent>(event: T): T {
  delete event.user;
  delete event.request;
  delete event.extra;
  delete event.server_name;
  if (event.transaction !== undefined && !routeTemplate(event.transaction)) delete event.transaction;
  if (Array.isArray(event.breadcrumbs)) event.breadcrumbs = event.breadcrumbs.map((b) => crashBreadcrumb(b)).filter((b): b is CrashBreadcrumb => b !== null);
  else delete event.breadcrumbs;
  if (typeof event.message === "string") event.message = scrubText(event.message);
  else if (isObject(event.message)) event.message = scrubEntry(event.message);
  else delete event.message;
  if (isObject(event.logentry)) event.logentry = scrubEntry(event.logentry);
  else delete event.logentry;
  const exception = event.exception;
  if (isObject(exception) && Array.isArray(exception.values)) {
    exception.values = exception.values.filter(isObject);
    for (const value of exception.values) {
      if (typeof value.value === "string") value.value = scrubText(value.value);
      else delete value.value;
      if (isObject(value.mechanism)) delete value.mechanism.data;
      else delete value.mechanism;
    }
  } else delete event.exception;
  if (isObject(event.contexts)) {
    for (const key of Object.keys(event.contexts)) if (!CRASH_REPORT_CONTEXTS.has(key)) delete event.contexts[key];
    const device = event.contexts.device;
    // The phone's own name is set by its owner ("Sam's iPhone"): never sent.
    if (isObject(device)) delete device.name;
  } else delete event.contexts;
  return event;
}

function scrubEntry(entry: { message?: unknown; formatted?: unknown }): { message?: string; formatted?: string } {
  return {
    ...(typeof entry.message === "string" ? { message: scrubText(entry.message) } : {}),
    ...(typeof entry.formatted === "string" ? { formatted: scrubText(entry.formatted) } : {}),
  };
}
