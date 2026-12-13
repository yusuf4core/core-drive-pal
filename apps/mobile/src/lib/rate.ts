// Rate 4Core: Apple's own review prompt, which iOS shows at most three times a year whatever we ask. When the prompt
// can't show (or iOS has used its allowance), the App Store page opens instead.
import { Linking } from "react-native";

type StoreReview = { isAvailableAsync(): Promise<boolean>; requestReview(): Promise<void>; storeUrl(): string | null };

function storeReview(): StoreReview | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("expo-store-review") as StoreReview;
  } catch {
    return null;
  }
}

export async function rateApp(): Promise<void> {
  const r = storeReview();
  try {
    if (r && (await r.isAvailableAsync())) return await r.requestReview();
  } catch {
    // Fall through to the store page.
  }
  const url = r?.storeUrl();
  if (url) await Linking.openURL(url).catch(() => undefined);
}
