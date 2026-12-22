// Manage or cancel 4Core Plus, outside Profile > Subscription: the row in Help, and the line on Delete account. Both
// open the store's own subscription screen (manageUrl in core). Neither shows with Plus off or to an under 18.
import { manageUrl, type Store } from "@4core/core/plus";
import { Linking, View } from "react-native";
import { usePlusStanding } from "@/data/plus";
import { t } from "@/lib/i18n";
import { thisStore } from "@/lib/purchases";
import { ListGroup, ListRow, space, Text } from "@/ui";

/** The Help row, for a member who can see Plus: its label and what it opens, or null. */
export function usePlusManage(): { label: string; open: () => void } | null {
  const { standing } = usePlusStanding();
  if (!standing || standing.kind === "youth") return null;
  const store = standing.kind === "plus" ? standing.store : thisStore;
  return { label: t("plus:subscription.helpManage"), open: () => void Linking.openURL(manageUrl(store)) };
}

/** On Delete account, only while Plus is active: deleting the account does not stop the store charging. */
export function PlusDeleteNote() {
  const { standing } = usePlusStanding();
  if (standing?.kind !== "plus") return null;
  return <PlusDeleteNoteView store={standing.store} />;
}

/** The line and its row, drawn from props (also for the development preview). */
export function PlusDeleteNoteView({ store }: { store: Store }) {
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("plus:subscription.deleteNote")}</Text>
      <ListGroup>
        <ListRow label={t("plus:subscription.manage")} onPress={() => void Linking.openURL(manageUrl(store))} accessibilityHint={t("plus:subscription.manageHint")} />
      </ListGroup>
    </View>
  );
}
