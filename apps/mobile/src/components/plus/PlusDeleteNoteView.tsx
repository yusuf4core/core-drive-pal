// The row above Delete account while Plus is active, drawn from props only. PlusDeleteNote (PlusManage.tsx) feeds it
// the member's standing and opens the store's own subscription screen; the development preview feeds it nothing real.
import { View } from "react-native";
import { t } from "@/lib/i18n";
import { ListGroup, ListRow, space, Text } from "@/ui";

export function PlusDeleteNoteView({ onManage }: { onManage: () => void }) {
  return (
    <View style={{ gap: space.sm }}>
      <ListGroup>
        <ListRow label={t("plus:subscription.helpManage")} onPress={onManage} accessibilityHint={t("plus:subscription.manageHint")} />
      </ListGroup>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("plus:subscription.deleteNote")}</Text>
    </View>
  );
}
