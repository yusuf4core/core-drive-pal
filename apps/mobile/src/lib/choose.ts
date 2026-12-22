import { t } from "@/lib/i18n";
import { ActionSheetIOS, Alert, Platform } from "react-native";

export type Choice = { label: string; onPress: () => void; destructive?: boolean };

/** A short list of things to do, as the phone shows one. */
export function choose(title: string | undefined, choices: Choice[]): void {
  if (Platform.OS === "ios") {
    ActionSheetIOS.showActionSheetWithOptions(
      { ...(title ? { title } : {}), options: [...choices.map((x) => x.label), t("screens:lib.choose.cancel")], cancelButtonIndex: choices.length, destructiveButtonIndex: choices.flatMap((x, i) => (x.destructive ? [i] : [])) },
      (i) => choices[i]?.onPress(),
    );
    return;
  }
  Alert.alert(title ?? "", undefined, [...choices.map((x) => ({ text: x.label, onPress: x.onPress, style: x.destructive ? ("destructive" as const) : ("default" as const) })), { text: t("screens:lib.choose.cancel"), style: "cancel" as const }]);
}
