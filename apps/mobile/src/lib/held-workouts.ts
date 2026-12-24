// The phone's one list of finished workouts waiting for the server (lib/workout-outbox.ts), kept in AsyncStorage.
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { WorkoutEntry } from "@4core/core/programmes";
import { workoutOutbox } from "./workout-outbox";

export type HeldFinish = { uid: string; entry: WorkoutEntry; seq?: number; planId: string | null; planSessionId: string | null };

export const heldWorkouts = workoutOutbox<HeldFinish>(AsyncStorage);

// Read at launch, so Today and History count a held workout from their first read.
void heldWorkouts.load();
