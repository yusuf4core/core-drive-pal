// Keeps the home-screen widget in step with Today: it redraws when the 4 Cores or the streak change, so after every log,
// and when the day changes (checked each minute and whenever the app comes back to the front).
import { localDateKey } from "@4core/core/data";
import { homeWidget } from "@4core/core/home-widget";
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { useTodayCores } from "@/data/fuel";
import { useGameState } from "@/data/queries";
import { showOnHomeWidget } from "@/lib/home-widget";

function useLocalDay(): string {
  const [day, setDay] = useState(() => localDateKey());
  useEffect(() => {
    const check = () => setDay(localDateKey());
    const timer = setInterval(check, 60_000);
    const sub = AppState.addEventListener("change", (s) => s === "active" && check());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  return day;
}

export function HomeWidgetSync() {
  const { cores, loading } = useTodayCores();
  const game = useGameState();
  const day = useLocalDay();
  const streak = game.data?.streak_days ?? 0;
  const ready = !loading && !game.isPending;
  const e = cores?.energy, p = cores?.performance, h = cores?.hydration, r = cores?.recovery;
  useEffect(() => {
    if (!ready) return;
    const c = cores ? { energy: cores.energy, performance: cores.performance, hydration: cores.hydration, recovery: cores.recovery } : null;
    showOnHomeWidget(homeWidget({ cores: c, streakDays: streak, day, weekday: new Date().getDay() }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, e, p, h, r, streak, day]);
  return null;
}
