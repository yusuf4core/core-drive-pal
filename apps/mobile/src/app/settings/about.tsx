// About: version and build, what's new, terms, privacy, open-source licences.
import { t } from "@/lib/i18n";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { Linking } from "react-native";
import { PRIVACY_URL, TERMS_URL, appBuild, appVersion } from "@/lib/support";
import { Header, IconButton, ListGroup, ListRow, Screen, Text, space, useColours } from "@/ui";

export default function AboutScreen() {
  const c = useColours();
  const version = appVersion();
  const build = appBuild();
  return (
    <Screen header={<Header title={t("screens:settings.about.about")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.about.back")} onPress={() => router.back()} />} />}>
      <ListGroup>
        <ListRow label={t("screens:settings.about.version")} value={version ? `${version}${build ? ` (${build})` : ""}` : t("screens:settings.about.unknown")} accessibilityLabel={(build ? t("screens:settings.about.version2Build", { value: version ?? t("screens:settings.about.version2Fallback"), build }) : t("screens:settings.about.version2None", { value: version ?? t("screens:settings.about.version2Fallback") }))} />
        <ListRow label={t("screens:settings.about.whatSNew")} onPress={() => router.push("/settings/whats-new")} />
      </ListGroup>
      <ListGroup>
        <ListRow label={t("screens:settings.about.termsOfUse")} onPress={() => void Linking.openURL(TERMS_URL)} />
        <ListRow label={t("screens:settings.about.privacyPolicy")} onPress={() => void Linking.openURL(PRIVACY_URL)} />
        <ListRow label={t("screens:settings.about.openSourceLicences")} detail={t("screens:settings.about.theCode4coreIsBuilt")} onPress={() => router.push("/settings/licences")} />
      </ListGroup>
      <Text variant="caption" tone="muted" align="center" style={{ paddingHorizontal: space.xs }}>{t("screens:settings.about.n4coreIsMadeBy4core")}</Text>
    </Screen>
  );
}
