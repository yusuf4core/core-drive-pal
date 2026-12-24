// Development only: the intervals timer drawn from made-up numbers, to check light, dark and the largest text size.
// Open fourcore://dev/intervals?view=setup (or plan, today, youth, youthdrop, ready, work, soon, rest, away, paused,
// last, finished, plandone, planearly, short, zones, nozones).
// setup: the quick defaults with the first-use hint. plan: filled in from a planned session, with why the plan's minutes
// are more. today: opened from + Log on a day with intervals planned. youth: the setup as a 16 year old, held to 60
// minutes; youthdrop: after a longer hard part brought the rounds down. ready: the 3, 2, 1 before the first Go. work,
// soon (the last seconds before a switch), rest, away (back after missing switches), paused and last: a session
// 8 x 1 min hard, 30 sec rest, at that point. finished: done, no heart rate. plandone: done, counting for today's plan. planearly: done, counting for a later day's session done early. short: a session under 5 minutes, with the
// line on what it logs as. zones: done, with made-up heart rate zones. nozones: finished early, no heart rate.
//
// Made-up state only: everything is drawn from props here, nothing reads or writes the account, the query cache or the
// phone's storage, and every button does nothing (the banner says so). tests/dev-intervals-preview.test.ts walks
// everything this file imports to keep it that way.
import { awayLine, clampSetup, firstPartLine, INTERVAL_DEFAULTS, intervalAt, nudgeSetup, planTimeLine, roundsDropLine, zoneRows, type IntervalSetup, type IntervalSummary } from "@4core/core/intervals";
import { t } from "@/lib/i18n";
import { Redirect, Stack, useLocalSearchParams } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { View } from "react-native";
import { IntervalsCountdown } from "@/components/intervals/IntervalsCountdown";
import { IntervalsFinish } from "@/components/intervals/IntervalsFinish";
import { IntervalsLive } from "@/components/intervals/IntervalsLive";
import { IntervalsSetup } from "@/components/intervals/IntervalsSetup";
import { space, Text, useColours } from "@/ui";

type PreviewView = "setup" | "plan" | "today" | "youth" | "youthdrop" | "ready" | "work" | "soon" | "rest" | "away" | "paused" | "last" | "finished" | "plandone" | "planearly" | "short" | "zones" | "nozones";

const S = INTERVAL_DEFAULTS;
const at = (sec: number) => intervalAt(S, sec * 1000);
const FULL: IntervalSummary = { roundsDone: 8, rounds: 8, workSec: 480, totalSec: 690, minutes: 12 };
const EARLY: IntervalSummary = { roundsDone: 5, rounds: 8, workSec: 312, totalSec: 437, minutes: 7 };
const SHORT: IntervalSummary = { roundsDone: 3, rounds: 3, workSec: 45, totalSec: 75, minutes: 1 };
const PLAN: IntervalSetup = { workSec: 120, restSec: 90, rounds: 4 };
const YOUTH: IntervalSetup = clampSetup({ workSec: 240, restSec: 60, rounds: 12 }, 16);
const nothing = () => undefined;

export default function IntervalsPreview() {
  const params = useLocalSearchParams<{ view?: PreviewView }>();
  const view: PreviewView = params.view ?? "setup";
  const c = useColours();
  const headerHeight = useHeaderHeight();
  if (!__DEV__) return <Redirect href="/" />;
  const live = (sec: number, extra: { paused?: boolean; notice?: string | null } = {}) => (
    <IntervalsLive moment={at(sec)} paused={extra.paused ?? false} notice={extra.notice ?? null} cue={null} onPause={nothing} onSkip={nothing} onFinish={nothing} />
  );
  const setup = (s: IntervalSetup, age: number, more: { planTitle?: string; planNote?: string | null; hint?: boolean; note?: string | null } = {}) => (
    <IntervalsSetup key={view} setup={s} age={age} planTitle={more.planTitle ?? null} planNote={more.planNote ?? null} note={more.note ?? null} hint={more.hint ?? false} onHintSeen={nothing} onChange={nothing} onStart={nothing} />
  );
  const youthDropped = nudgeSetup(YOUTH, "work", 1, 16);
  const body = (() => {
    switch (view) {
      case "plan":
        return setup(PLAN, 30, { planTitle: t("intervals:setup.title"), planNote: planTimeLine({ estMinutes: 29 }, PLAN) });
      case "today":
        return setup(PLAN, 30, { planTitle: t("intervals:setup.title"), planNote: planTimeLine({ estMinutes: 29 }, PLAN), hint: true });
      case "youth":
        return setup(YOUTH, 16);
      case "youthdrop":
        return setup(youthDropped, 16, { note: roundsDropLine(YOUTH, youthDropped) });
      case "ready":
        return <IntervalsCountdown left={3} firstLine={firstPartLine(S)} cue={null} />;
      case "work":
        return live(3 * 90 + 18);
      case "soon":
        return live(3 * 90 + 58);
      case "rest":
        return live(3 * 90 + 71);
      case "away":
        return live(4 * 90 + 20, { notice: awayLine(4, at(4 * 90 + 20)) });
      case "paused":
        return live(2 * 90 + 41, { paused: true });
      case "last":
        return live(7 * 90 + 12);
      case "finished":
        return <IntervalsFinish summary={FULL} zones={null} onSave={nothing} onClose={nothing} />;
      case "plandone":
        return <IntervalsFinish summary={FULL} zones={null} planTitle={t("intervals:setup.title")} planToday onSave={nothing} onClose={nothing} />;
      case "planearly":
        return <IntervalsFinish summary={FULL} zones={null} planTitle={t("intervals:setup.title")} onSave={nothing} onClose={nothing} />;
      case "short":
        return <IntervalsFinish summary={SHORT} zones={null} logsAs={t("intervals:finish.logsAs", { minutes: 5 })} onSave={nothing} onClose={nothing} />;
      case "zones":
        return <IntervalsFinish summary={FULL} zones={zoneRows({ heartRateZones: [2, 3, 2, 4, 1] })} zonesFromAge onSave={nothing} onClose={nothing} />;
      case "nozones":
        return <IntervalsFinish summary={EARLY} zones={zoneRows({ heartRateZones: [] })} onSave={nothing} onClose={nothing} />;
      default:
        return setup(S, 30, { hint: true });
    }
  })();
  const finish = view === "finished" || view === "plandone" || view === "planearly" || view === "short" || view === "zones" || view === "nozones";
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: finish ? t("intervals:finish.title") : t("intervals:setup.title") }} />
      {/* The banner sits under the glass header, so the screen below it starts where it would on its own. */}
      <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: headerHeight }}>
        <Text variant="caption" tone="muted" align="center" style={{ paddingHorizontal: space.lg, paddingVertical: space.xs }}>{t("intervals:preview.inert")}</Text>
        {body}
      </View>
    </>
  );
}
