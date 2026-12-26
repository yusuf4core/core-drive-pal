// The exercise sheet's first-use hint in a workout: one line, shown once per account on this phone until dismissed or
// until the member opens a sheet from a workout. Kept as the intervals hint is (lib/intervals-hint.ts).
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./auth";

const HINT_KEY = (uid: string) => `fourcore-exercise-sheet-hint-seen:${uid}`;

/** [show the hint, mark it seen]. Off, and nothing read or written, while `on` is false. Hidden until the phone has been read. */
export function useExerciseSheetHint(on: boolean): [boolean, () => void] {
  const uid = useAuth().session?.user.id ?? null;
  const [show, setShow] = useState(false);
  useEffect(() => {
    let live = true;
    setShow(false);
    if (!on || !uid) return;
    AsyncStorage.getItem(HINT_KEY(uid))
      .then((v) => live && setShow(v === null))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [on, uid]);
  const seen = useCallback(() => {
    setShow(false);
    if (on && uid) void AsyncStorage.setItem(HINT_KEY(uid), "1").catch(() => undefined);
  }, [on, uid]);
  return [show, seen];
}
