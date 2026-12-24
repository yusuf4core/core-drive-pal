// What the intervals timer remembers, per account on this phone (keyed by the account, as the celebrations queue and
// the music app are): the one-line first-use hint, shown until dismissed or a session starts, and the last setup
// started, so the next session opens on it. A second member on the same phone gets their own hint and setup.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { readSavedSetup, type IntervalSetup } from "@4core/core/intervals";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./auth";

const HINT_KEY = (uid: string) => `fourcore-intervals-hint-seen:${uid}`;
const LAST_KEY = (uid: string) => `fourcore-intervals-last:${uid}`;

/** [show the hint, mark it seen]. Hidden until the phone has been read, so it never flashes up for a returning member. */
export function useIntervalsHint(): [boolean, () => void] {
  const uid = useAuth().session?.user.id ?? null;
  const [show, setShow] = useState(false);
  useEffect(() => {
    let live = true;
    setShow(false);
    if (!uid) return;
    AsyncStorage.getItem(HINT_KEY(uid))
      .then((v) => live && setShow(v === null))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [uid]);
  const seen = useCallback(() => {
    setShow(false);
    if (uid) void AsyncStorage.setItem(HINT_KEY(uid), "1").catch(() => undefined);
  }, [uid]);
  return [show, seen];
}

/** [the last setup this member started, or null; remember one]. Checked by readSavedSetup in core. */
export function useLastIntervals(): [IntervalSetup | null, (s: IntervalSetup) => void] {
  const uid = useAuth().session?.user.id ?? null;
  const [last, setLast] = useState<IntervalSetup | null>(null);
  useEffect(() => {
    let live = true;
    setLast(null);
    if (!uid) return;
    AsyncStorage.getItem(LAST_KEY(uid))
      .then((v) => live && setLast(readSavedSetup(v)))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [uid]);
  const remember = useCallback(
    (s: IntervalSetup) => {
      if (uid) void AsyncStorage.setItem(LAST_KEY(uid), JSON.stringify(s)).catch(() => undefined);
    },
    [uid],
  );
  return [last, remember];
}
