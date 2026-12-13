// Usage analytics, behind the member's consent. This is the only file that may send analytics or touch its random
// ID (tests/analytics-gate.test.ts checks). Until Usage analytics is turned on in Privacy and safety, nothing here
// runs and no ID exists: track() does nothing, and turning it off deletes the ID.
// No analytics service is added yet. When PostHog is, start it in setAnalyticsAllowed(true) and send from track().
import AsyncStorage from "@react-native-async-storage/async-storage";
import { analyticsAllowed } from "@4core/core/account";
import { randomUUID } from "expo-crypto";
import { useEffect } from "react";
import { useConsents } from "@/data/consents";

const ID_KEY = "4core.analytics.id";
let allowed = false;

/** Turns analytics on or off. Off deletes the random ID; on never makes one until something is sent. */
export async function setAnalyticsAllowed(on: boolean): Promise<void> {
  allowed = on;
  if (!on) await AsyncStorage.removeItem(ID_KEY);
}

/** The random ID, made the first time it is needed, and only while analytics is allowed. */
async function analyticsId(): Promise<string | null> {
  if (!allowed) return null;
  const saved = await AsyncStorage.getItem(ID_KEY);
  if (saved) return saved;
  const id = randomUUID();
  await AsyncStorage.setItem(ID_KEY, id);
  return id;
}

/** Records that a screen or feature was used. Does nothing without consent. Never pass health or body data. */
export async function track(event: string): Promise<void> {
  if (!allowed) return;
  const id = await analyticsId();
  if (!id) return;
  // No analytics service yet: the event goes nowhere.
  void event;
}

/** Keeps analytics in step with the member's consent. Signed out, or not yet known, counts as off. */
export function useAnalyticsConsentSync() {
  const consents = useConsents().data;
  const on = analyticsAllowed(consents);
  useEffect(() => {
    void setAnalyticsAllowed(on);
  }, [on]);
}
