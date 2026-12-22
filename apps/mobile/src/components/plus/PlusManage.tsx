// Manage or cancel 4Core Plus, outside Profile > Subscription: the row in Help, and the row on Delete account. Both
// open the store's own subscription screen (manageUrl in core). Neither shows with Plus off or to an under 18.
import { manageUrl, type Store } from "@4core/core/plus";
import { Linking } from "react-native";
import { usePlusStanding } from "@/data/plus";
import { t } from "@/lib/i18n";
import { thisStore } from "@/lib/purchases";
import { ListGroup, ListRow } from "@/ui";

/** The Help row, for a member who can see Plus: its label and what it opens, or null. */
export function usePlusManage(): { label: string; open: () => void } | null {
  const { standing } = usePlusStanding();
  if (!standing || standing.kind === "youth") return null;
  const store = standing.kind === "plus" ? standing.store : thisStore;
  return { label: t("plus:subscription.helpManage"), open: () => void Linking.openURL(manageUrl(store)) };
}

/**
 * On Delete account, only while Plus is active: the Manage row. The confirm alert already says deleting doesn't cancel a
 * subscription (screens:settings.account), so it is not said twice.
 */
export function PlusDeleteNote() {
  const { standing } = usePlusStanding();
  if (standing?.kind !== "plus") return null;
  return <PlusDeleteNoteView store={standing.store} />;
}

/** The row, drawn from props (also for the development preview). */
export function PlusDeleteNoteView({ store }: { store: Store }) {
  return (
    <ListGroup>
      <ListRow label={t("plus:subscription.helpManage")} onPress={() => void Linking.openURL(manageUrl(store))} accessibilityHint={t("plus:subscription.manageHint")} />
    </ListGroup>
  );
}
