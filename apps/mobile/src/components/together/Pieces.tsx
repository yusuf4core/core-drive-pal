// Pieces shared by the Train together screens and the development preview.
import { t } from "@/lib/i18n";
import { qrText, spacedCode, TOGETHER_ACTIVITIES } from "@4core/core/together";
import { View } from "react-native";
import { Card, Chip, fixed, space, Text } from "@/ui";
import { QrCode } from "./QrCode";

export function ActivityPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="section">{t("screens:together.pieces.yourActivity")}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {TOGETHER_ACTIVITIES.map((a) => <Chip key={a.id} label={a.label} selected={value === a.id} onPress={() => onChange(a.id)} />)}
      </View>
    </View>
  );
}

/** The QR code and the code itself, for friends to scan or type. */
export function TogetherCode({ code }: { code: string }) {
  return (
    <Card style={{ alignItems: "center", gap: space.md, paddingVertical: space.xl }}>
      <View style={{ padding: space.sm, backgroundColor: fixed.white, borderRadius: 16 }}>
        <QrCode value={qrText(code)} size={208} label={t("screens:together.pieces.qrCodeToJoinThe", { split: code.split("").join(" ") })} />
      </View>
      <Text variant="caption" tone="muted">{t("screens:together.pieces.friendsScanThisOrType")}</Text>
      <Text variant="display" style={{ letterSpacing: 4 }} accessibilityLabel={t("screens:together.pieces.code", { split: code.split("").join(" ") })} selectable>{spacedCode(code)}</Text>
    </Card>
  );
}
