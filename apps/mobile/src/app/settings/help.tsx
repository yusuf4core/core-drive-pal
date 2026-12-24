// Help and feedback: report a bug, send an idea, contact support, the FAQ and rating 4Core.
import { t } from "@/lib/i18n";
import { router } from "expo-router";
import { Linking } from "react-native";
import { setPrefs, usePrefs } from "@/lib/prefs";
import { rateApp } from "@/lib/rate";
import { HELP_URL, SUPPORT_EMAIL, appVersion } from "@/lib/support";
import { usePlusManage } from "@/components/plus/PlusManage";
import { ChevronLeft, Header, IconButton, ListGroup, ListRow, Screen, space, Text, useColours, useToast } from "@/ui";

export default function HelpScreen() {
  const c = useColours();
  const toast = useToast();
  const prefs = usePrefs();
  // 4Core Plus: Manage or cancel, for a member who can see Plus (never with Plus off or under 18).
  const plus = usePlusManage();
  const mail = () => {
    const subject = encodeURIComponent(t("screens:settings.help.n4coreHelp", { value: appVersion() ?? "" }).replace("  ", " "));
    void Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${subject}`).catch(() => toast(t("screens:settings.help.emailUsAt", { SUPPORT_EMAIL })));
  };
  return (
    <Screen header={<Header title={t("screens:settings.help.helpAndFeedback")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.help.back")} onPress={() => router.back()} />} />}>
      <ListGroup>
        <ListRow label={t("screens:settings.help.reportABug")} detail={t("screens:settings.help.tellUsWhatWentWrong")} onPress={() => router.push({ pathname: "/settings/report", params: { kind: "bug" } })} />
        <ListRow label={t("screens:settings.help.sendFeedbackOrAnIdea")} onPress={() => router.push({ pathname: "/settings/report", params: { kind: "idea" } })} />
        <ListRow label={t("screens:settings.help.shakeToReportABug")} detail={t("screens:settings.help.shakeThePhoneOnAny")} toggle={{ value: prefs.shakeToReport, onChange: (v) => setPrefs({ shakeToReport: v }) }} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("screens:settings.help.neverDuringARunOr")}</Text>
      <ListGroup>
        <ListRow label={t("screens:settings.help.help")} detail={t("screens:settings.help.answersToCommonQuestions")} onPress={() => void Linking.openURL(HELP_URL)} />
        <ListRow label={t("screens:settings.help.contactSupport")} detail={SUPPORT_EMAIL} onPress={mail} accessibilityHint={t("screens:settings.help.opensAnEmailToThe")} />
        {plus ? <ListRow label={plus.label} onPress={plus.open} accessibilityHint={t("plus:subscription.manageHint")} /> : null}
      </ListGroup>
      <ListGroup>
        <ListRow label={t("screens:settings.help.rate4core")} detail={t("screens:settings.help.itHelpsOtherPeopleFind")} onPress={() => void rateApp()} />
      </ListGroup>
    </Screen>
  );
}
