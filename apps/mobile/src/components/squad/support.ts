import { t } from "@/lib/i18n";
import { SUPPORT_NOTES, type SupportKind } from "@4core/core/moderation";
import { stackLines } from "@4core/core/spoken-text";
import { Alert, Linking } from "react-native";

const call = (number: string) => () => void Linking.openURL(`tel:${number}`).catch(() => undefined);

/** Where to find help, for someone whose words suggest they may need it: self-harm, or eating. */
export function showSupport(kind: SupportKind | boolean | null | undefined = "self-harm"): void {
  const which: SupportKind = kind === "eating" ? "eating" : "self-harm";
  const note = SUPPORT_NOTES[which];
  const buttons =
    which === "eating"
      ? [{ text: t("screens:squad.support.callBeat"), onPress: call("08088010677") }, { text: t("screens:squad.support.callSamaritans"), onPress: call("116123") }]
      : [{ text: t("screens:squad.support.callSamaritans"), onPress: call("116123") }, { text: t("screens:squad.support.textShout"), onPress: () => void Linking.openURL("sms:85258").catch(() => undefined) }];
  Alert.alert(note.title, stackLines([note.body, stackLines(note.lines.map((l) => `${l.name}: ${l.how}`))], true), [...buttons, { text: t("screens:squad.support.close"), style: "cancel" }]);
}
