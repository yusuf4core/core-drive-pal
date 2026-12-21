// Health Connect on Android: steps, heart rate, sleep and workouts, read on the phone and written through
// packages/api with the same rules as the other apps. Permission is asked only from Connected apps.
//
// The native reader is not in this build yet. It needs `react-native-health-connect` and its config plugin, then a new
// Android build (see WAITING_FOR_YUSUF.md). Until then FEATURES.healthConnect is off and Connected apps leaves the row
// out. The reader below is the only part that changes: the mapping (healthConnectBatch) and the writes are done.
import { healthConnectBatch, type HealthConnectRecords } from "@4core/core/activity-sources";
import { Platform } from "react-native";
import { FEATURES } from "./features";

export const healthConnectReady = () => Platform.OS === "android" && FEATURES.healthConnect;

/** The record types 4Core reads. Read only: 4Core never writes to Health Connect. */
export const HEALTH_CONNECT_PERMISSIONS = ["ExerciseSession", "Distance", "TotalCaloriesBurned", "HeartRate", "RestingHeartRate", "HeartRateVariabilityRmssd", "SleepSession", "Steps", "Weight", "BodyFat"] as const;

export type Reader = {
  /** Shows Android's permission sheet. True if reading was allowed. */
  requestPermission(): Promise<boolean>;
  read(fromMs: number, toMs: number): Promise<HealthConnectRecords>;
};

/** Filled in with the native module. Null in a build without it. */
let reader: Reader | null = null;

/** Where the native reader plugs in, once react-native-health-connect is in the build. */
export function setHealthConnectReader(r: Reader) {
  reader = r;
}

export const requestHealthConnect = async () => (healthConnectReady() && reader ? reader.requestPermission() : false);

/** What changed in Health Connect since a time, as rows to write. Null when it cannot be read on this phone. */
export async function readHealthConnect(fromMs: number, toMs: number) {
  if (!healthConnectReady() || !reader) return null;
  const records = await reader.read(fromMs, toMs);
  return healthConnectBatch(records, -new Date().getTimezoneOffset());
}
