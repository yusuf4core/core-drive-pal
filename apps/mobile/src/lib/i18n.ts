// Languages in the app: i18next, with the language files in packages/core/languages (docs/languages.md).
// Every screen gets its text from t(namespace:key), never from words in the code (tests/hard-coded-text.test.ts).
// Core text goes through the same i18next instance: setLanguage hands core this t.
//
// Importing this file sets i18next up at once, in English (UK), so t works from the first line that uses it.
// language.tsx then picks the member’s language (their choice, or the phone’s) before the first screen draws.
// No React Native here, so tests can load any screen file.
import i18next from "i18next";
import { useSyncExternalStore } from "react";
import { initReactI18next } from "react-i18next";
import { allResources, FALLBACK_LANGUAGE, NAMESPACES, setLanguage as setCoreLanguage, type Params } from "@4core/core/i18n";

const dev = typeof __DEV__ !== "undefined" && __DEV__;

void i18next.use(initReactI18next).init({
  lng: FALLBACK_LANGUAGE,
  fallbackLng: FALLBACK_LANGUAGE,
  supportedLngs: Object.keys(allResources(dev)),
  resources: allResources(dev),
  ns: [...NAMESPACES],
  defaultNS: "common",
  // React Native draws text, not HTML: nothing to escape.
  interpolation: { escapeValue: false },
  returnNull: false,
  initAsync: false,
  react: { useSuspense: false },
});

/** Looks text up in the language in use: t("screens:app.streak.streak"), t("…days", { count: 3 }). */
export function t(key: string, params?: Params): string {
  return i18next.t(key, params as never) as unknown as string;
}
setCoreLanguage(i18next.language, t);

const listeners = new Set<() => void>();
i18next.on("languageChanged", (lang) => {
  setCoreLanguage(lang, t);
  for (const l of listeners) l();
});
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Separately translated parts shown on one line, set apart with a middle dot: "2 members · You run it". */
export function listParts(parts: (string | false | null | undefined)[]): string {
  return parts.filter((p): p is string => !!p).join(" · ");
}

/** The language in use. The root layout keys the app on it, so every screen redraws in the new language. */
export const useLanguage = (): string => useSyncExternalStore(subscribe, () => i18next.language);

/** Switches the language. Synchronous: the files are all in the app. */
export function changeLanguage(lang: string): void {
  if (lang !== i18next.language) void i18next.changeLanguage(lang);
}
