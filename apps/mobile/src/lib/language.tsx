// Which language the app is in: the member’s choice (Prefs.language, saved on the account), or the first of the
// phone’s languages we support, or English (UK). Right to left follows the language. In development builds,
// Profile > Developer can switch on the pseudo-language and force right to left.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLocales } from "expo-localization";
import { useEffect, useSyncExternalStore } from "react";
import { DevSettings, I18nManager } from "react-native";
import { isRtl, PSEUDO_LANGUAGE, resolveLanguage } from "@4core/core/i18n";
import { changeLanguage } from "./i18n";

/** The phone’s languages, most preferred first, as BCP 47 tags (en-GB). */
export function phoneLanguages(): string[] {
  try {
    return getLocales().map((l) => l.languageTag);
  } catch {
    return [];
  }
}

// The phone’s language straight away, before saved choices are read, so the first screen is already in it.
changeLanguage(resolveLanguage(null, phoneLanguages()));

type DevLanguage = { pseudo: boolean; rtl: boolean };
const DEV_KEY = "fourcore-dev-language";
let devLanguage: DevLanguage = { pseudo: false, rtl: false };
const devListeners = new Set<() => void>();
const emitDev = () => {
  for (const l of devListeners) l();
};
const devReady = __DEV__
  ? AsyncStorage.getItem(DEV_KEY)
      .then((raw) => {
        const v = raw ? (JSON.parse(raw) as Partial<DevLanguage>) : {};
        devLanguage = { pseudo: v.pseudo === true, rtl: v.rtl === true };
        emitDev();
      })
      .catch(() => undefined)
  : Promise.resolve();

/** The development switches. Always off in a store build. */
export const useDevLanguage = (): DevLanguage =>
  useSyncExternalStore(
    (l) => {
      devListeners.add(l);
      return () => devListeners.delete(l);
    },
    () => devLanguage,
  );

/** The pseudo-language: every string about 40% longer, accented, in brackets. Development builds only. */
export function setPseudoLanguage(on: boolean): void {
  if (!__DEV__) return;
  devLanguage = { ...devLanguage, pseudo: on };
  emitDev();
  void AsyncStorage.setItem(DEV_KEY, JSON.stringify(devLanguage));
}

/** Forces right to left, to check layouts before a right-to-left language exists. Reloads the app. Development only. */
export function setForceRtl(on: boolean): void {
  if (!__DEV__) return;
  devLanguage = { ...devLanguage, rtl: on };
  void AsyncStorage.setItem(DEV_KEY, JSON.stringify(devLanguage)).then(() => {
    I18nManager.allowRTL(on);
    I18nManager.forceRTL(on);
    DevSettings.reload();
  });
}

/**
 * Keeps i18next on the right language. A change of direction (to or from a right-to-left language) takes effect the
 * next time the app starts. Mounted once, in the root layout.
 */
export function LanguageSync({ chosen }: { chosen: string | null }): null {
  const devChoice = useDevLanguage();
  useEffect(() => {
    void devReady.then(() => {
      const lang = __DEV__ && devLanguage.pseudo ? PSEUDO_LANGUAGE : resolveLanguage(chosen, phoneLanguages());
      changeLanguage(lang);
      const rtl = (__DEV__ && devLanguage.rtl) || isRtl(lang);
      if (I18nManager.isRTL !== rtl) {
        I18nManager.allowRTL(rtl);
        I18nManager.forceRTL(rtl);
      }
    });
  }, [chosen, devChoice]);
  return null;
}
