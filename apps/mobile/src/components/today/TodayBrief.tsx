// Today as the coach's daily brief: what the brief keeps on this phone. The drawing is TodayBriefView.tsx.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

const HINT_KEY = "4core.today-brief.cores-hint.v1";

/** The 4 Cores note: shown until dismissed once, kept on this phone. */
export function useCoresHint(): { show: boolean; dismiss: () => void } {
  const [seen, setSeen] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(HINT_KEY).then((v) => live && setSeen(v === "1")).catch(() => live && setSeen(false));
    return () => {
      live = false;
    };
  }, []);
  return {
    show: seen === false,
    dismiss: () => {
      setSeen(true);
      void AsyncStorage.setItem(HINT_KEY, "1").catch(() => undefined);
    },
  };
}
