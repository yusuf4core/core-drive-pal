// In-app purchases. Nothing is sold yet: this is where RevenueCat plugs in (Purchases.restorePurchases), and
// Settings > Subscription calls it already, because Apple requires a Restore button.
export type RestoreResult = "restored" | "nothing";

export async function restorePurchases(): Promise<RestoreResult> {
  return "nothing";
}
