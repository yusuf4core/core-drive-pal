// Keeps the home-screen widget in step with Today: it redraws when the 4 Cores or the streak change, so after every log.
import { homeWidget } from "@4core/core/home-widget";
import { useEffect } from "react";
import { useTodayCores } from "@/data/fuel";
import { useGameState } from "@/data/queries";
import { showOnHomeWidget } from "@/lib/home-widget";

export function HomeWidgetSync() {
  const { cores, loading } = useTodayCores();
  const game = useGameState();
  const streak = game.data?.streak_days ?? 0;
  const ready = !loading && !game.isPending;
  const e = cores?.energy, p = cores?.performance, h = cores?.hydration, r = cores?.recovery;
  useEffect(() => {
    if (!ready) return;
    showOnHomeWidget(homeWidget({ cores: cores ? { energy: cores.energy, performance: cores.performance, hydration: cores.hydration, recovery: cores.recovery } : null, streakDays: streak }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, e, p, h, r, streak]);
  return null;
}
