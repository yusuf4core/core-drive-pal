// The intervals timer's one-line hint: shown the first time the setup opens, gone for good once dismissed or once a
// session starts. Kept on this phone.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";

const KEY = "fourcore-intervals-hint-seen";

/** [show the hint, mark it seen]. Hidden until the phone has been read, so it never flashes up for a returning member. */
export function useIntervalsHint(): [boolean, () => void] {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(KEY)
      .then((v) => live && setShow(v === null))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  const seen = useCallback(() => {
    setShow(false);
    void AsyncStorage.setItem(KEY, "1").catch(() => undefined);
  }, []);
  return [show, seen];
}
