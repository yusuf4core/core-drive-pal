import { t } from "@/lib/i18n";
import { localDateKey } from "@4core/core/data";
import { ageOn } from "@4core/core/game-replay";
import { eventDateError, eventIn, planWeeks, PHASE_LABELS, shortDate, weeksText } from "@4core/core/goal-phases";
import { cleanConfig, daysRange, defaultKit, EVENT_GOAL_INFO, EVENT_GOALS, goalPlanId, goalPlanRules, goalPlanState, KIT_FOR, KIT_LABELS, readGoalConfig, stationSwaps, type EventGoal, type GoalPlanConfig, type Kit } from "@4core/core/goal-plans";
import { WEEKDAY_SHORT } from "@4core/core/plan-editor";
import { WEEKDAY_NAMES } from "@4core/core/week-schedule";
import { inWeekOrder, weekdaysInOrder } from "@4core/core/week-start";
import type { PlanPreferences } from "@4core/core/training-plan";
import { goalConfigOf } from "@4core/api";
import { router, Stack } from "expo-router";
import { Check } from "lucide-react-native";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DateOfBirthField } from "@/components/DateOfBirthField";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { PhaseBar } from "@/components/train/EventPlanCard";
import { useSaveGoalPlan } from "@/data/goal-plan";
import { useActivePlan, useProfile } from "@/data/queries";
import { useWorkoutHistory } from "@/data/train";
import { useWeekSetting } from "@/lib/prefs";
import { haptic } from "@/lib/haptics";
import { Button, Card, Chip, KeyboardScroll, NumberPadToolbar, space, Text, useColours, useFooterInForm, useToast } from "@/ui";

const WEEKS = [8, 10, 12, 16];
const MAX_OWN_DAYS = 4;

const split = (date: string) => ({ year: date.slice(0, 4), month: date.slice(5, 7), day: date.slice(8, 10) });

/** Train for an event: the goal, the date, the days and the kit, with the plan they make shown underneath. */
export default function EventScreen() {
  const plan = useActivePlan();
  const profile = useProfile();
  if (plan.isPending || profile.isPending) return <Stack.Screen options={{ title: t("screens:plan.event.trainForAnEvent") }} />;
  return <EventForm />;
}

function EventForm() {
  const { weekStart } = useWeekSetting();
  const c = useColours();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const active = useActivePlan();
  const profile = useProfile();
  const history = useWorkoutHistory();
  const save = useSaveGoalPlan();
  const today = localDateKey();
  const current = active.data ? goalConfigOf(active.data.plan) : null;
  const prefs = (active.data?.plan.preferences ?? {}) as Partial<PlanPreferences>;
  const equipment = prefs.equipment ?? profile.data?.equipment ?? "gym";

  const [goal, setGoal] = useState<EventGoal>(current?.goal ?? "hybrid-race");
  const [when, setWhen] = useState(() => split(current && !eventDateError(current.eventDate, today) ? current.eventDate : eventIn(10, today)));
  const [days, setDays] = useState(current?.days ?? 4);
  const [kit, setKit] = useState<Kit[]>(() => current?.kit ?? defaultKit(goal, equipment));
  const [ownDays, setOwnDays] = useState<number[]>(current?.ownDays ?? []);

  const info = EVENT_GOAL_INFO[goal];
  const eventDate = `${when.year.padStart(4, "0")}-${when.month.padStart(2, "0")}-${when.day.padStart(2, "0")}`;
  const typed = when.year.length === 4 && when.month.length > 0 && when.day.length > 0;
  const error = typed ? eventDateError(eventDate, today) : null;
  const own = info.ownSessions ? ownDays : [];
  const [lo, hi] = daysRange(goal, own.length);

  const config = useMemo<GoalPlanConfig | null>(() => {
    if (!typed || error) return null;
    const same = current && goalPlanId(current) === goalPlanId({ goal, eventDate });
    return cleanConfig(
      readGoalConfig({
        goal,
        eventDate,
        startDate: same ? current.startDate : today,
        days,
        kit,
        ownDays: own,
        preferences: { experience: prefs.experience ?? profile.data?.experience ?? "beginner", equipment, minutes: prefs.minutes ?? 60, injuries: prefs.injuries ?? [] },
        age: ageOn(profile.data?.date_of_birth, Date.now()),
      })!,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed, error, goal, eventDate, days, kit, ownDays, today, active.data, profile.data]);
  const preview = useMemo(() => (config ? goalPlanState(config, history.data ?? [], today) : null), [config, history.data, today]);
  const swaps = config ? stationSwaps(config) : [];

  const choose = (next: EventGoal) => {
    haptic.selection();
    setGoal(next);
    setKit(next === current?.goal ? current.kit : defaultKit(next, equipment));
  };
  const toggle = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

  const submit = () => {
    if (!config) return haptic.warning();
    save.mutate(config, {
      onSuccess: () => {
        haptic.success();
        toast(t("screens:plan.event.isNowYourPlan", { name: info.name }));
        router.dismissTo("/train");
      },
      onError: () => toast(t("errors:plan.event.couldNotSaveCheckYour"), "error"),
    });
  };

  const inline = useFooterInForm();
  const action = <Button label={current && config && goalPlanId(current) === goalPlanId(config) ? t("screens:plan.event.saveChanges") : t("screens:plan.event.startThisPlan")} disabled={!config} loading={save.isPending} onPress={submit} />;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: t("screens:plan.event.trainForAnEvent") }} />
      <KeyboardScroll contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.lg }}>
        <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
          <SectionLabel>{t("screens:plan.event.yourGoal")}</SectionLabel>
          {EVENT_GOALS.map((g) => {
            const x = EVENT_GOAL_INFO[g];
            const on = g === goal;
            return (
              <Card key={g} onPress={() => choose(g)} accessibilityLabel={t(on ? "screens:plan.event.goalSpokenChosen" : "screens:plan.event.goalSpoken", { name: x.name, line: x.line })} style={{ padding: space.lg, gap: space.xs, borderWidth: 2, borderColor: on ? c.accent : c.surface }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                  <Text variant="subheading" style={{ flex: 1 }}>{x.name}</Text>
                  {on ? <Check size={20} color={c.accentText} /> : null}
                </View>
                <Text tone="muted">{on ? x.detail : x.line}</Text>
              </Card>
            );
          })}
        </View>

        <Card>
          <DateOfBirthField label={info.eventWord} hint={config ? t("screens:plan.event.countingThisOne", { weeksText: weeksText(preview!.weeksToGo) }) : t("screens:plan.event.between2WeeksAndA")} value={when} onChange={setWhen} error={error} />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {WEEKS.map((n) => <Chip key={n} label={t("screens:plan.event.weeks", { n })} selected={typed && !error && planWeeks(today, eventDate) === n} onPress={() => { haptic.selection(); setWhen(split(eventIn(n, today))); }} />)}
          </View>
        </Card>

        {info.ownSessions ? (
          <Card>
            <Text variant="label">{t("screens:plan.event.yourBoxingDays")}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
              {weekdaysInOrder(weekStart).map((n) => <Chip key={n} label={WEEKDAY_SHORT[n - 1]!} selected={ownDays.includes(n)} onPress={() => { haptic.selection(); if (ownDays.includes(n) || ownDays.length < MAX_OWN_DAYS) setOwnDays(toggle(ownDays, n)); }} />)}
            </View>
            <Text variant="caption" tone="muted">{t("screens:plan.event.weTrainAroundTheseLog")}</Text>
          </Card>
        ) : null}

        <Card>
          <Text variant="label">{info.ownSessions ? t("screens:plan.event.extraTrainingDaysAWeek") : t("screens:plan.event.daysAWeek")}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map((n) => <Chip key={n} label={String(n)} selected={(config?.days ?? Math.min(hi, Math.max(lo, days))) === n} onPress={() => { haptic.selection(); setDays(n); }} />)}
          </View>
        </Card>

        <Card>
          <Text variant="label">{t("screens:plan.event.whatDoesYourGymHave")}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {KIT_FOR[goal].map((k) => <Chip key={k} label={KIT_LABELS[k]} selected={kit.includes(k)} onPress={() => { haptic.selection(); setKit(toggle(kit, k)); }} />)}
          </View>
          {swaps.length ? (
            <View style={{ gap: space.xs }}>
              <Text variant="caption" tone="muted">{t("screens:plan.event.weSwapWhatSMissing")}</Text>
              {swaps.map((s) => <Text key={s.station} variant="caption">{s.station}: {s.swap ?? t("screens:plan.event.leftOut")}</Text>)}
            </View>
          ) : null}
        </Card>

        {config && preview ? (
          <Card>
            <Text variant="heading">{t("screens:plan.event.yourPlan")}</Text>
            <PhaseBar blocks={preview.blocks} current={preview.phase} />
            <View style={{ gap: space.xs }}>
              {preview.blocks.map((b) => (
                <Text key={b.phase} tone="muted">{t("screens:plan.event.to", { value: PHASE_LABELS[b.phase], weeksText: weeksText(b.weeks), shortDate: shortDate(b.from), shortDate2: shortDate(b.to) })}</Text>
              ))}
            </View>
            <View style={{ gap: space.xs }}>
              <Text variant="label">{t("screens:plan.event.thisWeek")}</Text>
              {inWeekOrder(preview.programme.days, (d) => WEEKDAY_SHORT.indexOf(d.dayLabel as (typeof WEEKDAY_SHORT)[number]) + 1, weekStart).map((d) => <Text key={d.id}>{WEEKDAY_NAMES[WEEKDAY_SHORT.indexOf(d.dayLabel as (typeof WEEKDAY_SHORT)[number])]}: {d.title}</Text>)}
            </View>
            <View style={{ gap: space.xs }}>
              {goalPlanRules(config).map((r) => <Text key={r} variant="caption" tone="muted">{r}</Text>)}
              <Text variant="caption" tone="muted">{t("screens:plan.event.guidanceNotMedicalAdvice")}</Text>
            </View>
          </Card>
        ) : null}
        {/* While typing, and at accessibility text sizes, the button joins the end of the form instead of sitting over it. */}
        {inline ? action : null}
      </KeyboardScroll>
      {inline ? null : <View style={{ paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: Math.max(insets.bottom, space.lg), borderTopWidth: 1, borderTopColor: c.border }}>{action}</View>}
      <NumberPadToolbar />
    </View>
  );
}
