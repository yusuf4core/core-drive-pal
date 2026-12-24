// Log activity, from the + button: anything done away from the logger. Pick it from a searchable list, then how
// long, how hard, and optionally how far and a note. Energy, limits and plan matching are in packages/core
// (activities.ts); it is saved as a finished workout, so XP, streaks and the plan count it.
import { t as tx } from "@/lib/i18n";
import {
  ACTIVITY_EFFORTS, ACTIVITY_NOTES_MAX, activityBasis, activityBasisLine, activityById, activityEntry, activityKcal, checkActivity, matchActivity, searchActivities,
  type ActivityEffort,
} from "@4core/core/activities";
import { localDateKey } from "@4core/core/data";
import { OWN_MINUTES } from "@4core/core/own-sessions";
import { planWeek } from "@4core/core/train";
import { randomUUID } from "expo-crypto";
import { router } from "expo-router";
import { Minus, Plus } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { useActivePlan, useProfile, useWeekWorkouts } from "@/data/queries";
import { useTrainActions } from "@/data/train";
import { useLoggedWorkoutToast } from "@/data/undo-workout";
import { haptic } from "@/lib/haptics";
import { useFormat } from "@/lib/units";
import { Button, ChevronRight, Chip, ErrorText, firstError, IconButton, space, Text, TextField, useColours } from "@/ui";
import { useWeekSetting } from "@/lib/prefs";
import { track } from "@/lib/analytics";

export default function LogActivitySheet() {
  const fmt = useFormat();
  const c = useColours();
  const logged = useLoggedWorkoutToast();
  const plan = useActivePlan();
  const week = useWeekWorkouts();
  const weekSetting = useWeekSetting();
  const profile = useProfile();
  const { finish } = useTrainActions();
  const programme = plan.data?.programme ?? null;

  const [query, setQuery] = useState("");
  const [activityId, setActivityId] = useState<string | null>(null);
  const [minutes, setMinutes] = useState(45);
  const [effort, setEffort] = useState<ActivityEffort>("moderate");
  const [km, setKm] = useState("");
  const [notes, setNotes] = useState("");
  const [yesterday, setYesterday] = useState(false);
  // The submit count: 0 until the first try, then raised on each, so the same error is said again.
  const [tried, setTried] = useState(0);

  const act = activityId ? activityById(activityId) : null;
  const list = useMemo(() => searchActivities(query), [query]);
  const date = useMemo(() => {
    const d = new Date();
    if (yesterday) d.setDate(d.getDate() - 1);
    return d;
  }, [yesterday]);
  const distanceKm = act?.maxKmh && km.trim() ? Number(km.replace(",", ".")) : null;
  const errors = act ? checkActivity({ activityId: act.id, minutes, distanceKm }) : {};
  // Distance comes first on screen, then minutes: only the first error is said on Save.
  const first = firstError([errors.distance, errors.minutes]);
  const match = useMemo(
    () => (act ? matchActivity(programme, week.data ?? [], act.id, minutes, date, plan.data?.plan.created_at, undefined, weekSetting) : null),
    [act, programme, week.data, minutes, date, plan.data, weekSetting],
  );
  const weightKg = profile.data?.weight_kg ? Number(profile.data.weight_kg) : null;
  const sex = profile.data?.sex === "female" ? "female" : "male";
  const kcal = act ? activityKcal(act.id, effort, minutes, weightKg, sex) : 0;
  const basis = act ? activityBasis(act.id, effort, weightKg, sex) : null;

  const step = (d: number) => {
    haptic.selection();
    setMinutes((m) => Math.max(OWN_MINUTES[0], Math.min(OWN_MINUTES[1], m + d)));
  };
  const save = () => {
    if (!act || !match) return;
    setTried((n) => n + 1);
    if (errors.minutes || errors.distance) return;
    const entry = activityEntry({
      id: randomUUID(),
      activityId: act.id,
      minutes,
      effort,
      distanceKm,
      notes,
      kcal,
      date: localDateKey(date),
      now: Date.now(),
      programme: match.day ? programme : null,
      day: match.day,
      targetShare: match.targetShare,
      week: plan.data ? planWeek(plan.data.plan.created_at) : 1,
    });
    finish(entry, { planId: match.day && programme ? (plan.data?.plan.id ?? null) : null, planSessionId: null });
    void track("cardio_finished");
    haptic.success();
    logged(tx("screens:log.activity.logged", { label: act.label }), [entry]);
    router.back();
  };

  if (!act) {
    return (
      <SheetScreen title={tx("screens:log.activity.logActivity")} subtitle={tx("screens:log.activity.anythingYouDidAwayFrom")}>
        <TextField label={tx("screens:log.activity.search")} accessibilityLabel={tx("screens:log.activity.searchActivities")} value={query} onChangeText={setQuery} placeholder={tx("screens:log.activity.swimPadelYoga")} autoCorrect={false} returnKeyType="search" />
        <View style={{ gap: space.xs }}>
          {list.map((x) => (
            <Pressable
              key={x.id}
              accessibilityRole="button"
              accessibilityLabel={x.label}
              onPress={() => { haptic.selection(); setActivityId(x.id); }}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: space.md, opacity: pressed ? 0.6 : 1 })}
            >
              <Text variant="body">{x.label}</Text>
              <ChevronRight size={18} color={c.textMuted} />
            </Pressable>
          ))}
        </View>
      </SheetScreen>
    );
  }

  return (
    <SheetScreen numberPad title={act.label} subtitle={tx("screens:log.activity.howLongAndHowHard")} footer={<Button label={tx("screens:log.activity.logActivity")} onPress={save} />}>
      <Chip label={tx("screens:log.activity.changeActivity")} onPress={() => { haptic.selection(); setActivityId(null); setKm(""); setTried(0); }} />
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.xl }}>
        <IconButton icon={<Minus size={22} color={c.text} />} label={tx("screens:log.activity.n5MinutesLess")} onPress={() => step(-5)} />
        <Text variant="display" accessibilityLiveRegion="polite" align="center" style={{ minWidth: 140, flexShrink: 1 }}>{tx("screens:log.activity.min", { minutes })}</Text>
        <IconButton icon={<Plus size={22} color={c.text} />} label={tx("screens:log.activity.n5MinutesMore")} onPress={() => step(5)} />
      </View>
      <View style={{ gap: space.sm }}>
        <Text variant="label">{tx("screens:log.activity.howHardWasIt")}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {ACTIVITY_EFFORTS.map((e) => <Chip key={e.id} label={e.label} selected={effort === e.id} onPress={() => { haptic.selection(); setEffort(e.id); }} />)}
        </View>
        <Text variant="caption" tone="muted">{ACTIVITY_EFFORTS.find((e) => e.id === effort)!.hint}.</Text>
      </View>
      {act.maxKmh ? (
        <TextField label={tx("screens:log.activity.distanceInKm")} hint={tx("screens:log.activity.optional")} value={km} onChangeText={(t) => setKm(t.replace(/[^\d.,]/g, ""))} keyboardType="decimal-pad" returnKeyType="done" maxLength={6} error={tried ? errors.distance : undefined} attempt={tried} quiet={first !== 0} />
      ) : null}
      <TextField label={tx("screens:log.activity.notes")} hint={tx("screens:log.activity.optional")} value={notes} onChangeText={setNotes} maxLength={ACTIVITY_NOTES_MAX} multiline placeholder={tx("screens:log.activity.howItWent")} />
      <View style={{ gap: space.sm }}>
        <Text variant="label">{tx("screens:log.activity.when")}</Text>
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <Chip label={tx("screens:log.activity.today")} selected={!yesterday} onPress={() => { haptic.selection(); setYesterday(false); }} />
          <Chip label={tx("screens:log.activity.yesterday")} selected={yesterday} onPress={() => { haptic.selection(); setYesterday(true); }} />
        </View>
      </View>
      <View style={{ gap: space.xs }}>
        <Text variant="body">{tx("screens:log.activity.about", { energy: fmt.energy(kcal) })}</Text>
        <Text variant="caption" tone="muted">
          {match?.day ? tx("screens:log.activity.yourTrainingDayTargetAlready") : tx("screens:log.activity.addedToThatDayS")} {basis ? tx("screens:log.activity.anEstimateFrom", { activityBasisLine: activityBasisLine(basis, fmt.units.weight) }) : ""}
        </Text>
        {match ? <Text variant="caption" tone="muted">{match.line}</Text> : null}
        <ErrorText attempt={tried} quiet={first !== 1}>{tried ? errors.minutes : null}</ErrorText>
      </View>
    </SheetScreen>
  );
}
