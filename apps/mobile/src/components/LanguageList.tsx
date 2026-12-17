// The language picker: the phone's language, then each language the app has, by its own name. Shown on Get started
// and in Profile > Settings > Language, and only once there is more than one language (showLanguagePicker in core).
// The choice is saved with the other preferences, on the account once there is one.
import { languageInfo, pickableLanguages, resolveLanguage, showLanguagePicker } from "@4core/core/i18n";
import { haptic } from "@/lib/haptics";
import { t, useLanguage } from "@/lib/i18n";
import { phoneLanguages } from "@/lib/language";
import { setPrefs, usePrefs } from "@/lib/prefs";
import { ListGroup, ListRow } from "@/ui";

/** Whether either picker shows. Development builds show it too, so it can be checked before a second language. */
export const languagePickerShown = (): boolean => showLanguagePicker() || __DEV__;

/** The name of the language in use, for the row that opens the picker. */
export function useLanguageName(): string {
  const chosen = usePrefs().language;
  return chosen ? languageInfo(chosen).name : t("screens:language.phone");
}

export function LanguageList({ onChosen }: { onChosen?: () => void }) {
  useLanguage(); // Redraws in the new language straight away, on screens the switch keeps open.
  const chosen = usePrefs().language;
  const choose = (language: string | null) => {
    if (language === chosen) return;
    haptic.selection();
    setPrefs({ language });
    onChosen?.();
  };
  const phone = languageInfo(resolveLanguage(null, phoneLanguages()));
  return (
    <ListGroup>
      <ListRow label={t("screens:language.phone")} detail={phone.name} selected={chosen === null} onPress={() => choose(null)} />
      {pickableLanguages(false).map((l) => (
        <ListRow key={l.code} label={l.name} selected={chosen === l.code} onPress={() => choose(l.code)} />
      ))}
    </ListGroup>
  );
}
