// The sound a celebration makes. Off until the member turns it on, quiet when the phone is on silent, and it never
// stops or turns down their music.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import { useSyncExternalStore } from "react";

const KEY = "fourcore-celebration-sound";
let on = false;
const listeners = new Set<() => void>();
const set = (next: boolean) => {
  on = next;
  for (const l of listeners) l();
};
void AsyncStorage.getItem(KEY).then((v) => set(v === "on")).catch(() => undefined);

export function setCelebrationSound(next: boolean): void {
  set(next);
  void AsyncStorage.setItem(KEY, next ? "on" : "off").catch(() => undefined);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useCelebrationSound = (): boolean => useSyncExternalStore(subscribe, () => on);

let player: AudioPlayer | null = null;

/** Plays it, if sounds are on. A sound never gets in the way: anything that goes wrong is ignored. */
export async function playCelebration(): Promise<void> {
  if (!on) return;
  try {
    await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: "mixWithOthers", shouldPlayInBackground: false });
    player ??= createAudioPlayer(require("../../assets/sounds/celebration.wav"));
    await player.seekTo(0);
    player.play();
  } catch {
    // No sound, then.
  }
}
