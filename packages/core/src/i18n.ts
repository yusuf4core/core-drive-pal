// Languages: every piece of member-facing text is looked up here, by key, in the language files in
// packages/core/languages/<code>/<namespace>.json. The files use i18next’s JSON format: dotted keys, {{name}} for a value
// inside a sentence, and _one / _other (and the other plural forms a language needs) for plurals.
//
// In the app, i18next does the lookups (apps/mobile/src/lib/i18n.ts hands its t to setTranslator), so screens and core
// share one library and one set of files. Tests and the edge functions have no i18next: they use translate() below,
// which reads the same files the same way (tests/i18n.test.mjs checks it agrees with i18next on every key).
//
// Pure: no React, no browser APIs. Imports use explicit .ts paths and JSON import attributes so Deno can bundle it.
import { RESOURCES } from "./language-files.ts";

/** A language’s strings: namespace, then nested keys, then text. */
export type Strings = { [key: string]: string | string[] | Strings };
export type Resources = Record<string, Record<string, Strings>>;
export type Params = Record<string, unknown>;
export type Translate = (key: string, params?: Params) => string;

export type LanguageCode = string;
export interface Language {
  code: LanguageCode;
  /** The language’s name in itself, as the picker shows it. */
  name: string;
  /** Right to left. */
  rtl: boolean;
  /** The locale dates and numbers are formatted in. */
  locale: string;
  /** The writing system. Saira and Geist share only Latin (with accents and Vietnamese). */
  script: Script;
  /** Only in development builds. */
  dev?: boolean;
}

/**
 * Writing systems. Saira (headings) has Latin, Latin Extended and Vietnamese. Geist (body) has those and Cyrillic.
 * Neither has Greek, Arabic, Hebrew, Devanagari, Thai, Chinese, Japanese or Korean. A language in any script but
 * Latin uses the fallback font slot (FALLBACK_FONTS in apps/mobile/src/ui/fonts.ts), and the phone's own font until
 * one is added there. Cyrillic goes there too, so headings and body match.
 */
export type Script = "latin" | "cyrillic" | "greek" | "arabic" | "hebrew" | "devanagari" | "thai" | "han" | "japanese" | "korean";
export const BRAND_FONT_SCRIPTS: readonly Script[] = ["latin"];

/** Whether text in this language needs the fallback font slot rather than Saira and Geist. */
export function needsFallbackFont(lang: LanguageCode): boolean {
  return !BRAND_FONT_SCRIPTS.includes(languageInfo(lang).script);
}

/** The language every key exists in, and the one used when a key or a language is missing. */
export const FALLBACK_LANGUAGE = "en-GB";

/** The request header the app sends its language in, so edge functions answer in it. */
export const LANGUAGE_HEADER = "x-app-language";

/** The development pseudo-language: every string about 40% longer, with accents, in brackets. */
export const PSEUDO_LANGUAGE = "en-XA";

/**
 * The languages members can choose. Adding one: its folder of language files, a line in language-files.ts, and a line
 * here. See docs/languages.md.
 */
export const LANGUAGES: readonly Language[] = [
  { code: "en-GB", name: "English (UK)", rtl: false, locale: "en-GB", script: "latin" },
  { code: PSEUDO_LANGUAGE, name: "Pseudo", rtl: false, locale: "en-GB", script: "latin", dev: true },
];

/** The namespaces, one file each: what area of the app the text belongs to. */
export const NAMESPACES = [
  "common",
  "screens",
  "errors",
  "notifications",
  "emails",
  "exercises",
  "cues",
  "plan",
  "share",
  "game",
  "fuel",
  "squad",
  "train",
  "coach",
  "links",
  "metrics",
  "export",
  "recap",
  "plus",
  "routes",
  "todayBrief",
  "fuelPastDay",
  "intervals",
  "inbox",
  "diet",
  "collections",
  "planExtras",
  "exerciseSheet",
  "nutrients",
] as const;
export type Namespace = (typeof NAMESPACES)[number];

/** The languages a member may pick. The pseudo-language only in development builds. */
export function pickableLanguages(dev: boolean): Language[] {
  return LANGUAGES.filter((l) => dev || !l.dev);
}

/** Whether to show a language picker at all: only once there is more than one real language. */
export function showLanguagePicker(): boolean {
  return pickableLanguages(false).length > 1;
}

export function languageInfo(code: LanguageCode): Language {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0]!;
}

/**
 * The language to use: the member’s saved choice if we have it, otherwise the first of the phone’s languages we
 * support (an exact match, then the same language in another region), otherwise English (UK).
 */
export function resolveLanguage(saved: string | null | undefined, phone: readonly string[], dev = false): LanguageCode {
  const codes = pickableLanguages(dev).map((l) => l.code);
  if (saved && codes.includes(saved)) return saved;
  for (const tag of phone) {
    if (codes.includes(tag)) return tag;
    const base = tag.split("-")[0]?.toLowerCase();
    const same = codes.find((c) => c.split("-")[0]?.toLowerCase() === base);
    if (same && !languageInfo(same).dev) return same;
  }
  return FALLBACK_LANGUAGE;
}

// ---------------------------------------------------------------------------------------------------------------------
// Looking text up.

const pluralRules = new Map<string, Intl.PluralRules>();

/**
 * Plural rules for where Intl.PluralRules is missing (Hermes, on the phone), by the locale's language. Only English so
 * far: a language with other plural forms needs its rule here before it is added (tests/inbox.test.mjs checks every
 * language in LANGUAGES has one).
 */
export const FALLBACK_PLURAL_RULES: Readonly<Record<string, (count: number) => string>> = {
  en: (count) => (Math.abs(count) === 1 ? "one" : "other"),
};

/** The plural form for a count, from Intl.PluralRules, or FALLBACK_PLURAL_RULES where there is none. */
export function pluralForm(lang: string, count: number): string {
  const locale = languageInfo(lang).locale;
  if (typeof Intl === "undefined" || typeof Intl.PluralRules !== "function") {
    return (FALLBACK_PLURAL_RULES[locale.split("-")[0]!] ?? FALLBACK_PLURAL_RULES["en"]!)(count);
  }
  let rules = pluralRules.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(locale);
    pluralRules.set(locale, rules);
  }
  return rules.select(count);
}

function splitKey(key: string): [string, string[]] {
  const at = key.indexOf(":");
  const ns = at === -1 ? "common" : key.slice(0, at);
  return [ns, (at === -1 ? key : key.slice(at + 1)).split(".")];
}

function find(lang: string, ns: string, path: readonly string[]): unknown {
  let node: unknown = languageResources(lang)[ns];
  for (const part of path) {
    if (node === null || typeof node !== "object") return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return node;
}

// The language files never change while running, so a plain key's text is found once per language.
const found = new Map<string, unknown>();

function lookup(lang: string, key: string, params: Params | undefined): unknown {
  const count = params?.["count"];
  if (typeof count !== "number") {
    const at = `${lang}|${key}`;
    if (found.has(at)) return found.get(at);
    const [ns, path] = splitKey(key);
    const value = find(lang, ns, path);
    found.set(at, value);
    return value;
  }
  const [ns, path] = splitKey(key);
  if (typeof count === "number" && path.length) {
    const last = path[path.length - 1]!;
    const head = path.slice(0, -1);
    for (const form of [pluralForm(lang, count), "other"]) {
      const found = find(lang, ns, [...head, `${last}_${form}`]);
      if (found !== undefined) return found;
    }
  }
  return find(lang, ns, path);
}

function valueAt(params: Params, name: string): unknown {
  let node: unknown = params;
  for (const part of name.split(".")) {
    if (node === null || typeof node !== "object") return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return node;
}

/** Puts values into {{name}} slots, as i18next does with escaping off. */
export function interpolate(text: string, params: Params | undefined): string {
  if (!params) return text;
  return text.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (slot, name: string) => {
    if (!(name.split(".")[0]! in params)) return slot;
    const v = valueAt(params, name);
    return v === undefined || v === null ? "" : String(v);
  });
}

/** Looks a key up in one language, falling back to English (UK), then to the key itself. Pure. */
export function translate(lang: LanguageCode, key: string, params?: Params): string {
  for (const l of lang === FALLBACK_LANGUAGE ? [lang] : [lang, FALLBACK_LANGUAGE]) {
    const found = lookup(l, key, params);
    if (typeof found === "string") return interpolate(found, params);
  }
  return key.slice(key.indexOf(":") + 1);
}

/** A list of lines (cues, steps) in one language. */
export function translateList(lang: LanguageCode, key: string): string[] {
  for (const l of lang === FALLBACK_LANGUAGE ? [lang] : [lang, FALLBACK_LANGUAGE]) {
    const found = lookup(l, key, undefined);
    if (Array.isArray(found)) return found.map(String);
  }
  return [];
}

/** Whether a key exists in English (UK). */
export function hasKey(key: string, params?: Params): boolean {
  return typeof lookup(FALLBACK_LANGUAGE, key, params) === "string";
}

/** A translator for one language, for server code that answers several members at once. */
export function translatorFor(lang: LanguageCode): Translate {
  return (key, params) => translate(lang, key, params);
}

// ---------------------------------------------------------------------------------------------------------------------
// The language in use. The app sets it once at start and when the member changes it; everything else reads it.

let active: LanguageCode = FALLBACK_LANGUAGE;
let external: Translate | null = null;

/** Sets the language core text is in. The app also passes i18next’s t, so all lookups go through the library. */
export function setLanguage(lang: LanguageCode, translator?: Translate): void {
  active = lang;
  external = translator ?? null;
}

export function currentLanguage(): LanguageCode {
  return active;
}

/** The locale for dates and numbers in the language in use. */
export function locale(): string {
  return languageInfo(active).locale;
}

/** Looks text up in the language in use. */
export function t(key: string, params?: Params): string {
  return external ? external(key, params) : translate(active, key, params);
}

/** A list of lines in the language in use. */
/**
 * Labels by code, read in the language in use each time: translatedLabels(["base", "peak"], "plan:goalPhases.phases")
 * gives { base, peak } that read "plan:goalPhases.phases.base" and "…peak".
 */
export function translatedLabels<K extends string>(codes: readonly K[], prefix: string): Record<K, string> {
  const out = {} as Record<K, string>;
  for (const code of codes) Object.defineProperty(out, code, { get: () => t(`${prefix}.${code}`), enumerable: true });
  return out;
}

export function tList(key: string): string[] {
  return translateList(active, key);
}

// ---------------------------------------------------------------------------------------------------------------------
// Dates and numbers, in the locale of the language in use. Units and week start stay the member’s own settings.

/** A number for reading: 1,234 in English (UK). */
export function formatNumber(n: number, options?: Intl.NumberFormatOptions): string {
  return n.toLocaleString(locale(), options);
}

/** A date for reading, with Intl options: formatDate(d, { day: "numeric", month: "short" }) is 3 Mar. */
export function formatDate(date: Date | number, options: Intl.DateTimeFormatOptions): string {
  const key = `${locale()} ${JSON.stringify(options)}`;
  let f = dateFormats.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale(), options);
    dateFormats.set(key, f);
  }
  return f.format(date);
}
// Making a formatter is slow, and plans ask for weekday names thousands of times.
const dateFormats = new Map<string, Intl.DateTimeFormat>();
const names = new Map<string, string>();

const DAY_CODES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/** A weekday's name, 1 for Monday to 7 for Sunday: Monday, Mon or M in English (UK). */
export function weekdayName(weekday: number, width: "long" | "short" | "narrow" = "long"): string {
  const key = `${locale()} d${weekday} ${width}`;
  const known = names.get(key);
  if (known !== undefined) return known;
  // 1 January 2024 was a Monday.
  const name = formatDate(Date.UTC(2024, 0, ((weekday - 1) % 7 + 7) % 7 + 1, 12), { weekday: width, timeZone: "UTC" });
  names.set(key, name);
  return name;
}

/** A month's name, 1 for January: January or Jan in English (UK). */
export function monthName(month: number, width: "long" | "short" = "long"): string {
  return formatDate(Date.UTC(2024, month - 1, 15, 12), { month: width, timeZone: "UTC" });
}

/** The name for a plan day's stored label ("Mon" to "Sun"), in the language in use. Other labels come back as they are. */
export function dayLabelName(label: string, width: "long" | "short" | "narrow" = "short"): string {
  const i = DAY_CODES.indexOf(label as (typeof DAY_CODES)[number]);
  return i < 0 ? label : weekdayName(i + 1, width);
}

// ---------------------------------------------------------------------------------------------------------------------
// Right to left.

/** Whether the language in use reads right to left. */
export function isRtl(lang: LanguageCode = active): boolean {
  return languageInfo(lang).rtl;
}

// ---------------------------------------------------------------------------------------------------------------------
// The pseudo-language, for finding text that is still hard-coded, clipped or cut short.

const ACCENTS: Record<string, string> = {
  a: "á", b: "ƀ", c: "ç", d: "ð", e: "é", f: "ƒ", g: "ĝ", h: "ĥ", i: "í", j: "ĵ", k: "ķ", l: "ļ", m: "ɱ", n: "ñ", o: "ó",
  p: "þ", q: "ǫ", r: "ŕ", s: "š", t: "ţ", u: "ú", v: "ṽ", w: "ŵ", x: "ẋ", y: "ý", z: "ž",
  A: "Á", B: "Ɓ", C: "Ç", D: "Ð", E: "É", F: "Ƒ", G: "Ĝ", H: "Ĥ", I: "Í", J: "Ĵ", K: "Ķ", L: "Ļ", M: "Ṁ", N: "Ñ", O: "Ó",
  P: "Þ", Q: "Ǫ", R: "Ŕ", S: "Š", T: "Ţ", U: "Ú", V: "Ṽ", W: "Ŵ", X: "Ẋ", Y: "Ý", Z: "Ž",
};
const PAD = " ·∙·∙·∙·∙·∙·∙·∙·∙·∙·∙·∙·∙·∙·∙·∙·∙·∙·∙·∙·∙·∙·∙·∙·∙";

/** A string in the pseudo-language: accented, about 40% longer, in brackets. Slots like {{name}} and tags like <b> are kept. */
export function pseudoLocalise(text: string): string {
  if (!text) return text;
  const parts = text.split(/(\{\{[^{}]*\}\}|<\/?\w+>)/);
  const kept = (p: string) => p.startsWith("{{") || /^<\/?\w+>$/.test(p);
  const accented = parts.map((p) => (kept(p) ? p : p.replace(/[A-Za-z]/g, (ch) => ACCENTS[ch] ?? ch))).join("");
  const letters = parts.filter((p) => !kept(p)).join("").length;
  const extra = Math.max(1, Math.round(letters * 0.4) - 2);
  return `[${accented}${PAD.slice(0, extra)}]`;
}

function pseudoStrings(strings: Strings): Strings {
  const out: Strings = {};
  for (const [k, v] of Object.entries(strings)) {
    out[k] = typeof v === "string" ? pseudoLocalise(v) : Array.isArray(v) ? v.map(pseudoLocalise) : pseudoStrings(v);
  }
  return out;
}

let pseudo: Record<string, Strings> | null = null;

/** Every namespace of one language. The pseudo-language is made from English (UK) the first time it is asked for. */
export function languageResources(lang: LanguageCode): Record<string, Strings> {
  if (lang === PSEUDO_LANGUAGE) {
    pseudo ??= Object.fromEntries(Object.entries(RESOURCES[FALLBACK_LANGUAGE] ?? {}).map(([ns, s]) => [ns, pseudoStrings(s)]));
    return pseudo;
  }
  return RESOURCES[lang] ?? {};
}

// ---------------------------------------------------------------------------------------------------------------------
// Saved text. Plans and workouts keep their session titles and plan names as text, in the language that was in use
// when they were built. These turn such a name back into its key, from any language's files, and show it in the
// language in use now. Text that is not one of ours (a name the member typed) comes back as it was saved.

/** The namespaces whose short, slot-free names the plan engine saves: session titles, plan names. */
const SAVED_NAMESPACES = ["plan", "train"] as const;
let savedIndex: Map<string, string> | null = null;

function indexStrings(prefix: string, strings: Strings, into: Map<string, string>): void {
  for (const [k, v] of Object.entries(strings)) {
    const key = prefix.endsWith(":") ? `${prefix}${k}` : `${prefix}.${k}`;
    if (typeof v === "string") {
      if (v && v.length <= 60 && !v.includes("{{") && !v.includes("<") && !into.has(v)) into.set(v, key);
    } else if (!Array.isArray(v)) indexStrings(key, v, into);
  }
}

/** The key of a saved name, from any language's files (the pseudo-language too), or null for the member's own words. */
export function savedTextKey(text: string): string | null {
  if (!savedIndex) {
    savedIndex = new Map();
    // English (UK) first, so a name two keys share resolves the same way in every language.
    for (const code of [FALLBACK_LANGUAGE, ...LANGUAGES.map((l) => l.code).filter((c) => c !== FALLBACK_LANGUAGE)]) {
      const files = languageResources(code);
      for (const ns of SAVED_NAMESPACES) if (files[ns]) indexStrings(`${ns}:`, files[ns]!, savedIndex);
    }
  }
  return savedIndex.get(text) ?? null;
}

/** A saved session title or plan name in the language in use. The member's own words are kept as they are. */
export function currentSavedText(text: string): string {
  const key = savedTextKey(text);
  return key ? t(key) : text;
}

/** All languages’ files, the pseudo-language included, for i18next. */
export function allResources(dev: boolean): Resources {
  return Object.fromEntries(pickableLanguages(dev).map((l) => [l.code, languageResources(l.code)]));
}
