// Spoken splits on GPS sessions: the switch (kept on this phone, on until turned off) and the voice. The words and
// when to speak are packages/core/src/run-cues.ts. The recorder calls speakRunCues from the background location
// task, so cues play with the screen locked: iOS through the "audio" background mode (app.config.ts), Android through
// the session's foreground service. Speech ducks the member's music for a moment and never stops it.
import { locale } from "@4core/core/i18n";
import { RUN_CUES_DEFAULT } from "@4core/core/run-cues";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Speech from "expo-speech";
import { useSyncExternalStore } from "react";

const KEY = "fourcore-run-cues";
let on = RUN_CUES_DEFAULT;
const listeners = new Set<() => void>();
const set = (next: boolean) => {
  on = next;
  for (const l of listeners) l();
};
const loaded = AsyncStorage.getItem(KEY).then((v) => set(v === null ? RUN_CUES_DEFAULT : v === "on")).catch(() => undefined);

export function setRunCues(next: boolean): void {
  set(next);
  void AsyncStorage.setItem(KEY, next ? "on" : "off").catch(() => undefined);
  if (!next) void Speech.stop().catch(() => undefined);
}

/** The switch, read once it has loaded from the phone (the background task may run before any screen). */
export async function runCuesOn(): Promise<boolean> {
  await loaded;
  return on;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useRunCues = (): boolean => useSyncExternalStore(subscribe, () => on);

/**
 * Says each line in turn. On iOS the speech runs in its own audio session, which ducks other audio while it speaks
 * and lets it back up after. Anything that goes wrong is ignored: a missed cue never gets in the way of the session.
 */
export function speakRunCues(lines: string[]): void {
  for (const line of lines) {
    try {
      Speech.speak(line, { language: locale(), rate: 1, useApplicationAudioSession: false });
    } catch {
      // No voice, then.
    }
  }
}
