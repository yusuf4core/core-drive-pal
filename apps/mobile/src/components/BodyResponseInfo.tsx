import { t } from "@/lib/i18n";
import { BODY_RESPONSE_INFO, BODY_RESPONSE_QUESTION } from "@4core/core/body-response";
import { Info } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { Button, IconButton, Sheet, space, Text, useColours } from "@/ui";

/** The question, with an (i) that says how much the answer matters. */
export function BodyResponseHeading() {
  const c = useColours();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
      <Text variant="subheading" accessibilityRole="header" style={{ flex: 1 }}>{BODY_RESPONSE_QUESTION()}</Text>
      <IconButton icon={<Info size={20} color={c.accentText} />} label={t("screens:components.bodyResponseInfo.aboutThisQuestion")} onPress={() => setOpen(true)} />
      <Sheet visible={open} onClose={() => setOpen(false)} title={t("screens:components.bodyResponseInfo.aRoughGuide")}>
        <Text>{BODY_RESPONSE_INFO()}</Text>
        <Button label={t("screens:components.bodyResponseInfo.gotIt")} onPress={() => setOpen(false)} />
      </Sheet>
    </View>
  );
}
