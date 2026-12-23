// Development only: the intervals timer drawn from made-up numbers, to check light, dark and the largest text size.
// Open fourcore://dev/intervals?view=setup (or plan, work, rest, paused, last, finished, zones, nozones, youth).
// setup: the quick defaults with the first-use hint. plan: filled in from a planned session. work, rest, paused and
// last: a session 8 x 1 min hard, 30 sec rest, at that point. finished: done, no heart rate (nothing about zones
// shows). zones: done, with made-up heart rate zones, as 4Core would work them out from age. nozones: finished early, no heart rate. youth: the setup as a
// 16 year old, held to 60 minutes. Every button is inert or goes back; nothing is saved.
import { clampSetup, INTERVAL_DEFAULTS, intervalAt, zoneRows, type IntervalSetup, type IntervalSummary } from "@4core/core/intervals";
import { t } from "@/lib/i18n";
import { Redirect, router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { IntervalsFinish } from "@/components/intervals/IntervalsFinish";
import { IntervalsLive } from "@/components/intervals/IntervalsLive";
import { IntervalsSetup } from "@/components/intervals/IntervalsSetup";

type View = "setup" | "plan" | "work" | "rest" | "paused" | "last" | "finished" | "zones" | "nozones" | "youth";

const S = INTERVAL_DEFAULTS;
const at = (sec: number) => intervalAt(S, sec * 1000);
const FULL: IntervalSummary = { roundsDone: 8, rounds: 8, workSec: 480, totalSec: 690, minutes: 12 };
const EARLY: IntervalSummary = { roundsDone: 5, rounds: 8, workSec: 312, totalSec: 437, minutes: 7 };

export default function IntervalsPreview() {
  const { view = "setup" } = useLocalSearchParams<{ view?: View }>();
  if (!__DEV__) return <Redirect href="/" />;
  const back = () => router.back();
  const none = () => undefined;
  const title = view === "plan" ? t("intervals:setup.title") : undefined;
  const body = (() => {
    switch (view) {
      case "work":
        return <IntervalsLive moment={at(3 * 90 + 18)} paused={false} cue={null} onPause={none} onSkip={none} onFinish={back} />;
      case "rest":
        return <IntervalsLive moment={at(3 * 90 + 71)} paused={false} cue={null} onPause={none} onSkip={none} onFinish={back} />;
      case "paused":
        return <IntervalsLive moment={at(2 * 90 + 41)} paused cue={null} onPause={none} onSkip={none} onFinish={back} />;
      case "last":
        return <IntervalsLive moment={at(7 * 90 + 12)} paused={false} cue={null} onPause={none} onSkip={none} onFinish={back} />;
      case "finished":
        return <IntervalsFinish summary={FULL} zones={null} onSave={back} onClose={back} />;
      case "zones":
        return <IntervalsFinish summary={FULL} zones={zoneRows({ heartRateZones: [2, 3, 2, 4, 1] })} zonesFromAge onSave={back} onClose={back} />;
      case "nozones":
        return <IntervalsFinish summary={EARLY} zones={zoneRows({ heartRateZones: [] })} onSave={back} onClose={back} />;
      default:
        return <SetupPreview key={view} view={view} title={title ?? null} />;
    }
  })();
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: view === "finished" || view === "zones" || view === "nozones" ? t("intervals:finish.title") : t("intervals:setup.title") }} />
      {body}
    </>
  );
}

/** Its own component, keyed on the view, so each view starts from its own numbers. */
function SetupPreview({ view, title }: { view: View; title: string | null }) {
  const [setup, setSetup] = useState<IntervalSetup>(view === "plan" ? { workSec: 120, restSec: 90, rounds: 5 } : view === "youth" ? { workSec: 240, restSec: 120, rounds: 14 } : S);
  const age = view === "youth" ? 16 : 30;
  return <IntervalsSetup setup={clampSetup(setup, age)} age={age} planTitle={title} hint={view === "setup"} onHintSeen={() => undefined} onChange={setSetup} onStart={() => router.back()} />;
}
