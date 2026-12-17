// Profile > Settings > Language. Hidden while the app has one language.
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { LanguageList } from "@/components/LanguageList";
import { t } from "@/lib/i18n";
import { DirectionalIcon, Header, IconButton, Screen, Text, space, useColours } from "@/ui";

export default function LanguageScreen() {
  const c = useColours();
  return (
    <Screen header={<Header title={t("screens:language.title")} left={<IconButton icon={<DirectionalIcon icon={ChevronLeft} size={24} color={c.text} />} label={t("screens:language.back")} onPress={() => router.back()} />} />}>
      <LanguageList />
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("screens:language.note")}</Text>
    </Screen>
  );
}
