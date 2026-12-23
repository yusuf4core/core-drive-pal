// Development only: the home-screen widgets with sample figures, to check them on a simulator without an account.
// Open fourcore://dev/home-widget?view=sample (71, 0, 60, 77 and a 12-day streak), full (all 100), new (all 0, no
// streak) or signed-out, then go to the home screen. Saves nothing; signing in redraws the real figures.
import { localDateKey } from "@4core/core/data";
import { homeWidget, signedOutHomeWidget } from "@4core/core/home-widget";
import { Redirect, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { showOnHomeWidget } from "@/lib/home-widget";
import { Screen } from "@/ui";

type View = "sample" | "full" | "new" | "signed-out";

const FIGURES: Record<Exclude<View, "signed-out">, { cores: { energy: number; performance: number; hydration: number; recovery: number }; streakDays: number }> = {
  sample: { cores: { energy: 71, performance: 0, hydration: 60, recovery: 77 }, streakDays: 12 },
  full: { cores: { energy: 100, performance: 100, hydration: 100, recovery: 100 }, streakDays: 365 },
  new: { cores: { energy: 0, performance: 0, hydration: 0, recovery: 0 }, streakDays: 0 },
};

export default function HomeWidgetPreview() {
  const { view = "sample" } = useLocalSearchParams<{ view?: View }>();
  useEffect(() => {
    if (!__DEV__) return;
    const now = new Date();
    showOnHomeWidget(view === "signed-out" ? signedOutHomeWidget() : homeWidget({ ...FIGURES[view], day: localDateKey(now), weekday: now.getDay() }));
  }, [view]);
  if (!__DEV__) return <Redirect href="/" />;
  return <Screen>{null}</Screen>;
}
