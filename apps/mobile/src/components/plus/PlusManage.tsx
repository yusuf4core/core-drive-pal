// Manage or cancel 4Core Plus, outside Profile > Subscription: the row in Help, and the row above Delete account. Both
// open the store's own subscription screen (manageUrl in core). Neither shows with Plus off or to an under 18.
import { manageUrl } from "@4core/core/plus";
import { Linking } from "react-native";
import { usePlusStanding } from "@/data/plus";
import { t } from "@/lib/i18n";
import { thisStore } from "@/lib/purchases";
import { PlusDeleteNoteView } from "./PlusDeleteNoteView";

/** The Help row, for a member who can see Plus: its label and what it opens, or null. */
export function usePlusManage(): { label: string; open: () => void } | null {
  const { standing } = usePlusStanding();
  if (!standing || standing.kind === "youth") return null;
  const store = standing.kind === "plus" ? standing.store : thisStore;
  return { label: t("plus:subscription.helpManage"), open: () => void Linking.openURL(manageUrl(store)) };
}

/**
 * Above Delete account, only while Plus is active: the Manage row, with why it is there. The confirm alert's own line
 * (screens:settings.account) stays as it is; this says it before the member gets that far, for Plus by name.
 */
export function PlusDeleteNote() {
  const { standing } = usePlusStanding();
  if (standing?.kind !== "plus") return null;
  const store = standing.store;
  return <PlusDeleteNoteView onManage={() => void Linking.openURL(manageUrl(store))} />;
}
