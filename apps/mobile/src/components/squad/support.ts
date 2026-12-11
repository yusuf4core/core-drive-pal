import { SUPPORT_NOTE } from "@4core/core/moderation";
import { Alert, Linking } from "react-native";

/** Where to find help, for someone whose words suggest they may need it. */
export function showSupport(): void {
  Alert.alert(SUPPORT_NOTE.title, `${SUPPORT_NOTE.body}\n\n${SUPPORT_NOTE.lines.map((l) => `${l.name}: ${l.how}`).join("\n")}`, [
    { text: "Call Samaritans", onPress: () => void Linking.openURL("tel:116123").catch(() => undefined) },
    { text: "Text Shout", onPress: () => void Linking.openURL("sms:85258").catch(() => undefined) },
    { text: "Close", style: "cancel" },
  ]);
}
