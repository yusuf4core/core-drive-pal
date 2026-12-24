import { t as tx } from "@/lib/i18n";
import { localDateKey } from "@4core/core/data";
import { cardioLogExercise, EFFORTS, plannedEffort, isOwnDay, matchOwnSession, matchText, OWN_KINDS, OWN_MINUTES, ownSessionEntry, sessionPrefill, timedSessionMinutes, type Effort, type OwnKind } from "@4core/core/own-sessions";
import { planWeek } from "@4core/core/train";
import { randomUUID } from "expo-crypto";
import { router, useLocalSearchParams } from "expo-router";
import { Minus, Plus } from "lucide-react-native";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { FEATURES } from "@/lib/features";
import { useActivePlan, useWeekWorkouts } from "@/data/queries";
import { useTrainActions } from "@/data/train";
import { useLoggedWorkoutToast } from "@/data/undo-workout";
import { haptic } from "@/lib/haptics";
import { Button, Chip, IconButton, space, Text, TextField, useColours } from "@/ui";
import { useWeekSetting } from "@/lib/prefs";

const WITH_DISTANCE = new Set<string>(["run", "ride", "swim"]);

/** Logs a session done away from the logger: a class, a club run, or a planned run. It counts like any workout. */
export default function LogSessionSheet() {
  const c = useColours();
  const logged = useLoggedWorkoutToast();
  // From the session timer, the minutes it counted. The intervals timer also fills in what it was (sessionPrefill in
  // core, a title by key only), read only with FEATURES.cardioIntervals on; off, the sheet starts as it always has.
  const { dayId, minutes: timed, kind: askedKind, effort: askedEffort, title: askedTitle, from: askedFrom } = useLocalSearchParams<{ dayId?: string; minutes?: string; kind?: string; effort?: string; title?: string; from?: string }>();
  const prefill = sessionPrefill(FEATURES.cardioIntervals ? { kind: askedKind, effort: askedEffort, title: askedTitle, from: askedFrom } : {});
  // From the intervals timer: the minutes as they will be saved (never under the shortest session), said if raised.
  const timedAs = prefill.fromIntervals ? timedSessionMinutes(timed) : null;
  const plan = useActivePlan();
  const week = useWeekWorkouts();
  const weekSetting = useWeekSetting();
  const { finish } = useTrainActions();
  const programme = plan.data?.programme ?? null;
  const planned = programme?.days.find((d) => d.id === dayId) ?? null;
  const [kind, setKind] = useState<OwnKind>(prefill.kind ?? (plan.data?.plan.goal_type === "boxing-camp" ? "boxing" : "run"));
  const [minutes, setMinutes] = useState(timedAs?.minutes ?? (Number(timed) > 0 ? Math.round(Number(timed)) : (planned?.estMinutes ?? 60)));
  // Starts at the plan's effort for a planned session (the plan may load after the sheet opens), Steady otherwise.
  // With intervals on, the timer's effort comes first.
  const [picked, setEffort] = useState<Effort | null>(prefill.effort);
  const effort: Effort = picked ?? plannedEffort(planned);
  const [km, setKm] = useState("");
  const [yesterday, setYesterday] = useState(false);

  const date = useMemo(() => {
    const d = new Date();
    if (yesterday) d.setDate(d.getDate() - 1);
    return d;
  }, [yesterday]);
  const day = useMemo(() => planned ?? (programme ? matchOwnSession(programme, week.data ?? [], kind, date, plan.data?.plan.created_at, weekSetting) : null), [planned, programme, plan.data, week.data, kind, date, weekSetting]);
  const exerciseId = planned ? cardioLogExercise(planned) : OWN_KINDS.find((k) => k.id === kind)!.exerciseId;
  const distance = planned ? !isOwnDay(planned) && exerciseId === "run-minutes" : WITH_DISTANCE.has(kind);

  const step = (d: number) => {
    haptic.selection();
    setMinutes((m) => Math.max(OWN_MINUTES[0], Math.min(OWN_MINUTES[1], m + d)));
  };
  const save = () => {
    const entry = ownSessionEntry({
      id: randomUUID(),
      exerciseId,
      title: (kind === prefill.kind ? prefill.title : null) ?? OWN_KINDS.find((k) => k.id === kind)!.label,
      // The workout page names the exercise as the sheet named the session (“Intervals”), not “Other sport”.
      exerciseName: planned ? null : kind === prefill.kind ? prefill.title : null,
      minutes,
      effort,
      distanceKm: distance ? Number(km.replace(",", ".")) || null : null,
      date: localDateKey(date),
      now: Date.now(),
      programme,
      day,
      week: plan.data ? planWeek(plan.data.plan.created_at) : 1,
    });
    finish(entry, { planId: programme ? (plan.data?.plan.id ?? null) : null, planSessionId: null });
    haptic.success();
    if (prefill.fromIntervals) logged(tx("intervals:log.logged", { title: entry.title, minutes: entry.durationMin }), [entry]);
    else logged(tx("screens:log.session.logged", { title: entry.title }), [entry]);
    router.back();
  };

  return (
    <SheetScreen numberPad title={planned ? planned.title : tx("screens:log.session.logASession")} subtitle={planned ? tx("screens:log.session.doneItLogIt") : tx("screens:log.session.aClassAClubRun")} footer={<Button label={tx("screens:log.session.logSession")} onPress={save} />}>
      {planned ? null : (
        <View style={{ gap: space.sm }}>
          <Text variant="label">{tx("screens:log.session.whatWasIt")}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {OWN_KINDS.map((k) => <Chip key={k.id} label={k.label} selected={kind === k.id} onPress={() => { haptic.selection(); setKind(k.id); }} />)}
          </View>
        </View>
      )}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.xl }}>
        <IconButton icon={<Minus size={22} color={c.text} />} label={tx("screens:log.session.n5MinutesLess")} onPress={() => step(-5)} />
        <Text variant="display" accessibilityLiveRegion="polite" align="center" style={{ minWidth: 140, flexShrink: 1 }}>{tx("screens:log.session.min", { minutes })}</Text>
        <IconButton icon={<Plus size={22} color={c.text} />} label={tx("screens:log.session.n5MinutesMore")} onPress={() => step(5)} />
      </View>
      {timedAs?.raised && minutes === timedAs.minutes ? <Text variant="caption" tone="muted" align="center">{tx("intervals:log.raised", { timed: timedAs.timed, minutes: timedAs.minutes })}</Text> : null}
      <View style={{ gap: space.sm }}>
        <Text variant="label">{tx("screens:log.session.howHardWasIt")}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {EFFORTS.map((e) => <Chip key={e.id} label={e.label} selected={effort === e.id} onPress={() => { haptic.selection(); setEffort(e.id); }} />)}
        </View>
      </View>
      {distance ? <TextField label={tx("screens:log.session.distanceInKm")} hint={tx("screens:log.session.optional")} value={km} onChangeText={(t) => setKm(t.replace(/[^\d.,]/g, ""))} keyboardType="decimal-pad" returnKeyType="done" maxLength={6} /> : null}
      <View style={{ gap: space.sm }}>
        <Text variant="label">{tx("screens:log.session.when")}</Text>
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <Chip label={tx("screens:log.session.today")} selected={!yesterday} onPress={() => { haptic.selection(); setYesterday(false); }} />
          <Chip label={tx("screens:log.session.yesterday")} selected={yesterday} onPress={() => { haptic.selection(); setYesterday(true); }} />
        </View>
      </View>
      <Text variant="caption" tone="muted">{matchText(programme, day)}</Text>
    </SheetScreen>
  );
}
