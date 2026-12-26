// The exercise sheet's first-use hint in a workout: one line, shown once per account on this phone until dismissed or
// until the member opens a sheet from a workout (by the name or by How to do it). Kept as the intervals hint is
// (lib/intervals-hint.ts). Marking it seen anywhere hides it everywhere at once: the sheet, the menu and every header.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./auth";

const HINT_KEY = (uid: string) => `fourcore-exercise-sheet-hint-seen:${uid}`;
const listeners = new Set<(uid: string) => void>();

/** Marks the hint seen for this account: saved on the phone, and hidden at once wherever it shows. */
export function markExerciseSheetHintSeen(uid: string | null): void {
  if (!uid) return;
  for (const hide of listeners) hide(uid);
  void AsyncStorage.setItem(HINT_KEY(uid), "1").catch(() => undefined);
}

/** [show the hint, mark it seen]. Off, and nothing read, while `on` is false. Hidden until the phone has been read. */
export function useExerciseSheetHint(on: boolean): [boolean, () => void] {
  const uid = useAuth().session?.user.id ?? null;
  const [show, setShow] = useState(false);
  useEffect(() => {
    let live = true;
    setShow(false);
    if (!on || !uid) return;
    const hide = (who: string) => {
      if (who === uid) setShow(false);
    };
    listeners.add(hide);
    AsyncStorage.getItem(HINT_KEY(uid))
      .then((v) => live && setShow(v === null))
      .catch(() => undefined);
    return () => {
      live = false;
      listeners.delete(hide);
    };
  }, [on, uid]);
  const seen = useCallback(() => {
    if (on) markExerciseSheetHintSeen(uid);
  }, [on, uid]);
  return [show, seen];
}
