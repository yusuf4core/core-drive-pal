import { t } from "@/lib/i18n";
import { isCardioDay } from "@4core/core/cardio-entry";
import { chosenSessionMinutes, isStarterPlan, readEngineSetup, STARTER_LINE } from "@4core/core/onboarding-flow";
import { nextUpSession, nextUpWhenLabel } from "@4core/core/next-up";
import { dayLabelToWeekday } from "@4core/core/programmes";
import { spokenDuration } from "@4core/core/run-cues";
import { loadLabel } from "@4core/core/simple";
import { historyRows, planReasoning, planWeek, trainWeek, weekItemDetail, type WeekItem } from "@4core/core/train";
import { doneSets, formatSetsDone, targetText } from "@4core/core/workout-session";
import type { Split } from "@4core/core/training-plan";
import { exerciseById } from "@4core/core/exercises";
import { isOwnDay } from "@4core/core/own-sessions";
import { router, useLocalSearchParams } from "expo-router";
import { Activity, BookOpen, Check, Dumbbell, Flag, Footprints, History as HistoryIcon, LayoutTemplate, Play, Timer, Trophy, Users } from "lucide-react-native";
import type { ReactNode } from "react";
import { EMPTY_DAY, FREE_PROGRAMME } from "@4core/core/workout-templates";
import { useBeginWorkout } from "@/components/train/useBeginWorkout";
import { EventPlanCard } from "@/components/train/EventPlanCard";
import { useGoalPlan } from "@/data/goal-plan";
import { useMyTogether, useTogetherLabels } from "@/data/together";
import { trainedWithLabel } from "@4core/core/together";
import { useTemplates } from "@/data/library";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { logButtonContentPadding } from "@4core/core/display";
import { useLogButtonRoom } from "@/ui/log-button-room";
import { canLoadMoreHistory, HISTORY_FIRST_PAGE, historyFirstRead, historyFooter, nearEndAsk, showNoWorkouts, type HistoryFooter } from "@4core/core/history-pages";
import { useReduceMotion } from "@/lib/motion";
import { SpokenCue, type Cue } from "@/ui/spoken-cue";
import { linkRowsStack, linkRowTextWidth } from "@/lib/label-rows";
import { useBoldText } from "@/ui/system-settings";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { useActivePlan, useWeekWorkouts } from "@/data/queries";
import { useRefreshHistory, useTrimHistoryOnLeave, useWorkoutHistoryList } from "@/data/train";
import { useLive } from "@/lib/live-workout";
import { Button, Card, ChevronRight, Chip, EmptyState, immersive, radius, Screen, SegmentedControl, space, Text, useColours, useScheme, useToast } from "@/ui";
import { useUnits, useWeekSetting } from "@/lib/prefs";
import { weekdayName } from "@4core/core/i18n";
import { PlanChangeCard } from "@/components/today/BodyCards";

type Segment = "plan" | "history";
type HistoryRowData = ReturnType<typeof historyRows>[number];

export default function TrainScreen() {
  const c = useColours();
  const toast = useToast();
  const [segment, setSegment] = useState<Segment>("plan");
  // /train?segment=history opens History (the development preview of its states uses it).
  const opened = useLocalSearchParams<{ segment?: string }>().segment;
  useEffect(() => {
    if (opened === "history" || opened === "plan") setSegment(opened);
  }, [opened]);
  const [refreshing, setRefreshing] = useState(false);
  const plan = useActivePlan();
  const week = useWeekWorkouts();
  const weekSetting = useWeekSetting();
  const history = useWorkoutHistoryList();
  const refreshHistory = useRefreshHistory();
  const live = useLive();
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const bold = useBoldText();

  const programme = plan.data?.programme ?? null;
  const startedAt = plan.data?.plan.created_at ?? null;
  const thisWeek = useMemo(() => (programme ? trainWeek(programme, week.data ?? [], new Date(), startedAt, weekSetting) : null), [programme, week.data, startedAt, weekSetting]);
  const next = programme ? nextUpSession(programme, week.data ?? [], new Date(), startedAt, weekSetting) : null;
  const weightUnit = useUnits().weight;
  const rows = useMemo(() => historyRows(history.data?.workouts ?? [], new Date(), weightUnit), [history.data, weightUnit]);
  const trainedWith = useTogetherLabels(segment === "history" ? rows.map((r) => r.id) : []).data;
  const weekNo = plan.data ? planWeek(plan.data.plan.created_at) : 1;
  const custom = plan.data?.plan.source !== undefined && plan.data.plan.source !== "generated";
  const goal = useGoalPlan();
  const templates = useTemplates();
  const begin = useBeginWorkout();
  const together = useMyTogether();
  const setup = plan.data ? readEngineSetup(plan.data.plan.preferences) : null;
  // Goal or days skipped in onboarding: a starter plan until both are answered.
  const starter = !custom && setup !== null && isStarterPlan({ goal: setup.answers.goal ?? null, skipped: setup.answers.skipped ?? [] });
  const why = plan.data ? planReasoning(plan.data.programme, { split: plan.data.plan.split as Split | null, details: null, age: 0, chosenMinutes: chosenSessionMinutes(readEngineSetup(plan.data.plan.preferences)?.answers) }) : null;

  const refresh = async () => {
    setRefreshing(true);
    // History reads its first page again and drops the rest, never every loaded page one after another.
    const results = await Promise.allSettled([plan.refetch(), week.refetch(), refreshHistory()]);
    setRefreshing(false);
    if (results.some((r) => r.status === "rejected" || (r.value !== undefined && "isError" in r.value && r.value.isError))) toast(t("errors:tabs.train.couldNotRefreshCheckYour"), "error");
  };

  // The Workouts card's rows. Where any label and its detail do not fit side by side (the iPhone SE at the default
  // size), every detail goes under its label, so a label never breaks inside a word (linkRowsStack).
  const links: { icon: ReactNode; label: string; detail?: string | undefined; onPress: () => void }[] = [
    { icon: <Play size={16} color={c.accentText} />, label: t("screens:tabs.train.startAnEmptyWorkout"), onPress: () => begin(EMPTY_DAY, FREE_PROGRAMME) },
    { icon: <Users size={16} color={c.accentText} />, label: t("screens:tabs.train.trainTogether2"), detail: t("screens:tabs.train.withUpTo7Friends"), onPress: () => router.push("/together") },
    { icon: <Timer size={16} color={c.accentText} />, label: t("screens:tabs.train.logActivity"), detail: t("screens:tabs.train.swimPadelYogaAndMore"), onPress: () => router.push("/log/activity") },
    { icon: <LayoutTemplate size={16} color={c.accentText} />, label: t("screens:tabs.train.templates"), detail: templates.data?.length ? t("screens:tabs.train.saved", { data: templates.data.length }) : undefined, onPress: () => router.push("/templates") },
    { icon: <BookOpen size={16} color={c.accentText} />, label: t("screens:tabs.train.exerciseLibrary"), onPress: () => router.push("/library") },
    { icon: <Activity size={16} color={c.accentText} />, label: t("screens:tabs.train.progress"), detail: t("screens:tabs.train.muscleMapAndPhotos"), onPress: () => router.push("/progress") },
  ];
  const stackLinks = linkRowsStack(links.map((l) => ({ label: l.label, value: l.detail ?? null })), linkRowTextWidth(windowWidth), fontScale, bold);

  const openDay = (item: WeekItem) => {
    if (item.workoutId) router.push({ pathname: "/workout/[id]", params: { id: item.workoutId } });
    else router.push({ pathname: "/session/[dayId]", params: { dayId: item.day.id } });
  };

  // History reads every workout: the most recent 200 first, then 50 at a time as the member scrolls near the end
  // (nearEndAsk in core: one stop near the end reads one page). One page at a time, and after a failed page only on
  // Try again.
  const canLoadMore = canLoadMoreHistory({ open: segment === "history", hasNextPage: history.hasNextPage, isFetching: history.isFetching, isFetchNextPageError: history.isFetchNextPageError });
  const view = useRef({ offsetY: 0, viewHeight: 0 });
  const askedAt = useRef<number | null>(null);
  const look = (contentHeight: number, cause: "scroll" | "content") => {
    const r = nearEndAsk(askedAt.current, { ...view.current, contentHeight }, cause);
    // Not now (a page on its way, or the end reached): ask again at the next look.
    if (r.ask && !canLoadMore) return;
    askedAt.current = r.askedAt;
    if (r.ask) void history.fetchNextPage();
  };
  const { bottom: room } = useLogButtonRoom();
  const tabInsets = useSafeAreaInsets();
  const listed = segment === "history" ? rows : [];
  // Before History has any rows: a quiet loading row, or what failed and Try again (historyFirstRead in core). Try
  // again reads the most recent 200 again, as pull to refresh does, which fills the list; never the list's pages.
  const [retrying, setRetrying] = useState(false);
  const retryFirst = async () => {
    if (retrying || history.isFetching) return;
    setRetrying(true);
    await refreshHistory().catch(() => undefined);
    setRetrying(false);
  };
  const firstRead = historyFirstRead({ count: rows.length, known: history.data?.known ?? false, isFetching: history.isFetching || retrying, isError: history.isError, isPaused: history.isPaused });
  const firstState: HistoryFooter = segment === "history" && (firstRead === "loading" || firstRead === "error") ? firstRead : null;

  const header = (
    <View style={{ gap: space.lg }}>
      <SegmentedControl options={[{ value: "plan", label: t("screens:tabs.train.plan") }, { value: "history", label: t("screens:tabs.train.history") }]} value={segment} onChange={setSegment} />

      {segment === "plan" ? (
        !programme ? (
          plan.isPending ? null : <EmptyState icon={<Dumbbell size={40} color={c.accentText} />} title={t("screens:tabs.train.noPlanYet")} body={t("screens:tabs.train.yourPlanAppearsHereOnce")} />
        ) : (
          <>
            {live ? null : <PlanChangeCard />}
            {live ? (
              <Card onPress={() => router.push("/logger")} accessibilityLabel={t("screens:tabs.train.workoutInProgressResume", { title: live.title })} style={{ backgroundColor: immersive.bg }}>
                <Text variant="label" style={{ color: immersive.label }}>{t("screens:tabs.train.workoutInProgress")}</Text>
                <Text variant="title" style={{ color: immersive.text }}>{live.title}</Text>
                <Text variant="caption" style={{ color: immersive.dim }}>{t("screens:tabs.train.everySetIsSaved", { setsDone: formatSetsDone(doneSets(live)) })}</Text>
                <Button label={t("screens:tabs.train.resumeWorkout")} onPress={() => router.push("/logger")} />
              </Card>
            ) : next ? (
              <TodayCard next={next} />
            ) : null}

            {together.current || together.invites.length ? (
              <Card onPress={() => router.push("/together")} accessibilityLabel={together.current ? t("screens:tabs.train.trainingTogetherOpenTheSession") : t("screens:tabs.train.askedYouToTrainTogether", { hostName: together.invites[0]!.hostName })}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                  <Users size={22} color={c.accentText} />
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text variant="heading">{together.current ? t("screens:tabs.train.trainingTogether") : t("screens:tabs.train.trainTogether")}</Text>
                    <Text tone="muted">{together.current ? t("screens:tabs.train.yourSessionIsOpenTap") : t("screens:tabs.train.askedYouToJoin", { hostName: together.invites[0]!.hostName })}</Text>
                  </View>
                  <ChevronRight size={18} color={c.textMuted} />
                </View>
              </Card>
            ) : null}

            {thisWeek ? (
              <Card style={{ gap: space.sm, padding: space.lg }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.xs }}>
                  <Text variant="heading">{t("screens:tabs.train.thisWeek")}</Text>
                  {thisWeek.label ? <Text variant="label" tone="muted">{thisWeek.label}</Text> : null}
                </View>
                {goal ? <Text variant="bodyStrong" tone="accent" style={{ paddingHorizontal: space.xs }}>{goal.state.line}</Text> : null}
                {thisWeek.items.map((item) => <WeekRow key={item.day.id} item={item} onPress={() => openDay(item)} />)}
                {thisWeek.starts ? (
                  <>
                    <Text variant="bodyStrong" style={{ paddingHorizontal: space.xs }}>{thisWeek.starts.line}</Text>
                    <WeekRow
                      item={{ day: thisWeek.starts.day, plannedWeekday: dayLabelToWeekday(thisWeek.starts.day.dayLabel), weekday: dayLabelToWeekday(thisWeek.starts.day.dayLabel), weekdayName: weekdayName(dayLabelToWeekday(thisWeek.starts.day.dayLabel)), position: 1, status: "upcoming", moved: false, workoutId: null }}
                      onPress={() => router.push({ pathname: "/session/[dayId]", params: { dayId: thisWeek.starts!.day.id } })}
                    />
                  </>
                ) : null}
              </Card>
            ) : null}

            {goal ? <EventPlanCard state={goal.state} /> : null}
            {plan.data && why && !goal ? (
              <Card style={{ gap: space.sm }}>
                <SectionLabel right={<Text variant="caption" tone="muted">{t("screens:tabs.train.week", { weekNo })}</Text>}>{t("screens:tabs.train.yourPlan")}</SectionLabel>
                <Text variant="heading">{custom || starter ? plan.data.programme.name : why.splitName}</Text>
                {starter ? <Text variant="bodyStrong" tone="accent">{STARTER_LINE()}</Text> : null}
                <Text tone="muted">{custom ? t("screens:tabs.train.yourOwnPlanDayA", { count: plan.data.programme.days.length }) : why.days}</Text>
                {custom || !why.lengthNote ? null : <Text variant="caption" tone="muted">{why.lengthNote}</Text>}
                {!custom && plan.data.programme.summary ? <Text variant="caption" tone="muted">{plan.data.programme.summary}</Text> : null}
                {custom ? null : <Button label={t("screens:tabs.train.whyThisPlan")} variant="secondary" onPress={() => router.push("/why-plan")} style={{ marginTop: space.xs }} />}
                {starter ? <Button label={t("screens:tabs.train.finishSettingUp")} onPress={() => router.push("/plan/fine-tune")} /> : null}
                <Button label={t("screens:tabs.train.editOrSwitchPlan")} variant="secondary" onPress={() => router.push("/plan")} />
              </Card>
            ) : null}

            {goal ? null : (
              <Card onPress={() => router.push("/plan/event")} accessibilityLabel={t("screens:tabs.train.trainForAnEventPick")}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                  <Flag size={22} color={c.accentText} />
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text variant="heading">{t("screens:tabs.train.trainForAnEvent")}</Text>
                    <Text tone="muted">{t("screens:tabs.train.pickAGoalAndA")}</Text>
                  </View>
                  <ChevronRight size={18} color={c.textMuted} />
                </View>
              </Card>
            )}

            <Card style={{ gap: space.xs, padding: space.lg }}>
              <Text variant="heading" style={{ paddingHorizontal: space.xs, paddingBottom: space.xs }}>{t("screens:tabs.train.workouts")}</Text>
              {links.map((l) => (
                <LinkRow key={l.label} icon={l.icon} label={l.label} detail={l.detail} stack={stackLinks} onPress={l.onPress} />
              ))}
            </Card>
          </>
        )
      ) : showNoWorkouts({ count: rows.length, known: history.data?.known ?? false }) ? (
        <EmptyState icon={<HistoryIcon size={40} color={c.accentText} />} title={t("screens:tabs.train.noWorkoutsYet")} body={t("screens:tabs.train.finishYourFirstSessionAnd")} action={{ label: t("screens:tabs.train.viewPlan"), onPress: () => setSegment("plan") }} />
      ) : (
        <SectionLabel right={history.data?.known || rows.length ? <Text variant="caption" tone="muted">{t("screens:tabs.train.workoutCount", { count: history.data?.total ?? rows.length })}</Text> : undefined}>{t("screens:tabs.train.pastWorkouts")}</SectionLabel>
      )}
    </View>
  );

  return (
    // The whole tab is one list, so History can read a page at a time as the member scrolls. It looks and scrolls as
    // Screen's own scroll view does: the same padding, gaps, large title, pull to refresh and room under the + button.
    <Screen nativeHeader logButton scroll={false} contentStyle={{ paddingHorizontal: 0, paddingBottom: 0, gap: 0 }}>
      <FlatList
        data={listed}
        keyExtractor={(r) => r.id}
        renderItem={({ item: r }) => <HistoryRow row={r} trainedWith={trainedWith?.get(r.id)} />}
        ItemSeparatorComponent={Gap}
        ListHeaderComponent={header}
        ListHeaderComponentStyle={listed.length ? { marginBottom: space.lg } : undefined}
        ListFooterComponent={
          listed.length ? (
            <HistoryEnd
              key="older"
              state={historyFooter({ hasNextPage: history.hasNextPage, isFetchingNextPage: history.isFetchingNextPage, isFetchNextPageError: history.isFetchNextPageError, count: rows.length, known: history.data?.known ?? false, isFetching: history.isFetching })}
              onRetry={() => (history.isFetching ? undefined : void history.fetchNextPage())}
            />
          ) : firstState ? (
            <HistoryEnd key="first" first state={firstState} onRetry={() => void retryFirst()} />
          ) : undefined
        }
        ListFooterComponentStyle={listed.length || firstState ? { marginTop: space.lg } : undefined}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: logButtonContentPadding(room, tabInsets.bottom, space.xxl) }}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.accentText} />}
        // The first 200 rows are all drawn from the start, as before paging, so VoiceOver reaches each one.
        initialNumToRender={HISTORY_FIRST_PAGE}
        scrollEventThrottle={100}
        onLayout={(e) => {
          view.current = { ...view.current, viewHeight: e.nativeEvent.layout.height };
        }}
        onScroll={({ nativeEvent: e }) => {
          view.current = { offsetY: e.contentOffset.y, viewHeight: e.layoutMeasurement.height };
          look(e.contentSize.height, "scroll");
        }}
        onContentSizeChange={(_w, h) => look(h, "content")}
      />
    </Screen>
  );
}

const Gap = () => <View style={{ height: space.lg }} />;

/** One past workout in the History list. */
function HistoryRow({ row: r, trainedWith }: { row: HistoryRowData; trainedWith: { names: string[]; others: number } | undefined }) {
  const c = useColours();
  return (
    <Card onPress={() => router.push({ pathname: "/workout/[id]", params: { id: r.id } })} accessibilityLabel={`${r.title}, ${r.detail}${r.volume ? `, ${r.volume}` : ""}${r.prs ? `, ${r.prs}` : ""}`} style={{ padding: space.lg, gap: space.xs }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text variant="subheading">{r.title}</Text>
          <Text variant="caption" tone="muted">{r.detail}</Text>
          {trainedWith ? <Text variant="caption" tone="accent">{trainedWithLabel(trainedWith.names, trainedWith.others)}</Text> : null}
        </View>
        <View style={{ alignItems: "flex-end", gap: 2 }}>
          {r.volume ? <Text variant="data">{r.volume}</Text> : null}
          {r.prs ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Trophy size={14} color={c.accentText} />
              <Text variant="caption" tone="accent">{r.prs}</Text>
            </View>
          ) : null}
        </View>
        <ChevronRight size={18} color={c.textMuted} />
      </View>
    </Card>
  );
}

/**
 * The quiet row under the History list: loading older workouts, a retry if a page failed, or the end once the first
 * workout ever logged is in. Said to VoiceOver as it changes. Leaving the list drops the older pages again.
 * `first`: the same row before there are any rows, for the first read (loading your workouts, or a retry).
 */
function HistoryEnd({ state, onRetry, first = false }: { state: HistoryFooter; onRetry: () => void; first?: boolean }) {
  const c = useColours();
  const still = useReduceMotion();
  useTrimHistoryOnLeave();
  const loading = first ? t("train:historyList.loadingFirst") : t("train:historyList.loading");
  const failed = first ? t("train:historyList.couldNotLoadFirst") : t("train:historyList.couldNotLoad");
  const words = state === "loading" ? loading : state === "error" ? failed : state === "end" ? t("train:historyList.end") : null;
  // Spoken only when it changes while the list is open, so landing on a short list does not announce its end. A first
  // read that has already failed is said once as History opens: it is all there is to see.
  const [cue, setCue] = useState<Cue | null>(null);
  const last = useRef<HistoryFooter | undefined>(first && state === "error" ? undefined : state);
  useEffect(() => {
    if (state !== last.current && words) setCue((prev) => ({ text: words, id: (prev?.id ?? 0) + 1 }));
    last.current = state;
  }, [state, words]);
  return (
    <View style={{ minHeight: 44, alignItems: "center", justifyContent: "center", gap: space.sm, paddingVertical: space.sm }}>
      <SpokenCue cue={cue} />
      {state === "loading" ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }} accessible accessibilityLabel={words ?? undefined}>
          {/* The spinner turns; with Reduce Motion the words alone say it is loading. */}
          {still ? null : <ActivityIndicator color={c.textMuted} />}
          <Text variant="caption" tone="muted">{words}</Text>
        </View>
      ) : state === "error" ? (
        <>
          <Text variant="caption" tone="muted" align="center">{words}</Text>
          <Button label={t("train:historyList.tryAgain")} variant="secondary" onPress={onRetry} />
        </>
      ) : state === "end" ? (
        <Text variant="caption" tone="muted" align="center">{words}</Text>
      ) : null}
    </View>
  );
}

/** Today's session: a dark hero like the web app's, or the rest day card. */
function TodayCard({ next }: { next: NonNullable<ReturnType<typeof nextUpSession>> }) {
  const day = next.day;
  const c = useColours();
  const dark = useScheme() === "dark";
  const open = () => router.push({ pathname: "/session/[dayId]", params: { dayId: day.id } });
  if (!next.isToday) {
    const when = next.when === "Catch up" ? t("screens:tabs.train.toCatchUp") : next.when === "Next week" ? t("screens:tabs.train.nextWeek") : next.when === "Tomorrow" ? t("plan:nextUp.when.tomorrowLower") : t("screens:tabs.train.on", { when: nextUpWhenLabel(next.when) });
    return (
      <Card style={{ gap: space.sm }}>
        <Text variant="label" tone="muted">{next.todayDone ? t("screens:tabs.train.todayDone") : t("screens:tabs.train.todayRestDay")}</Text>
        <Text variant="title">{next.todayDone ? t("screens:tabs.train.sessionDone") : t("screens:tabs.train.timeToRecover")}</Text>
        <Text tone="muted">{next.todayDone ? t("screens:tabs.train.eatWellDrinkWaterAnd") : t("screens:tabs.train.keepMealsSteadyDrinkWater")}</Text>
        <Text variant="bodyStrong">{t("screens:tabs.train.next", { title: day.title, when })}</Text>
        <Button label={t("screens:tabs.train.viewSession")} variant="secondary" onPress={open} />
      </Card>
    );
  }
  const cardio = isCardioDay(day);
  return (
    <Card onPress={open} accessibilityLabel={t("screens:tabs.train.todaySSessionSpoken", { title: day.title, duration: spokenDuration(day.estMinutes * 60), load: loadLabel(day.load, true) })} accessibilityHint={t("screens:tabs.train.opensTheSession")} style={{ backgroundColor: immersive.bg, gap: space.md, borderWidth: dark ? 1 : 0, borderColor: c.border }}>
      {/* Wraps at large text sizes, so the length pill never runs off the card. */}
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: space.sm }}>
        <Text variant="label" style={{ color: immersive.label }}>{t("screens:tabs.train.todaySSession")}</Text>
        <View style={{ paddingHorizontal: space.md, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1, borderColor: immersive.hairlineStrong }}>
          <Text variant="caption" style={{ color: immersive.dim }}>{t("screens:tabs.train.min", { estMinutes: day.estMinutes, loadLabel: loadLabel(day.load, true) })}</Text>
        </View>
      </View>
      <Text variant="display" style={{ color: immersive.text }}>{day.title}</Text>
      {cardio ? (
        <Text style={{ color: immersive.body }}>{weekItemDetail(day)}</Text>
      ) : (
        <View style={{ gap: space.xs }}>
          {day.exercises.slice(0, 3).map((e, i) => (
            <View key={i} style={{ flexDirection: "row", justifyContent: "space-between", gap: space.md }}>
              <Text style={{ color: immersive.body, flexShrink: 1 }}>{e.name}</Text>
              <Text variant="data" style={{ color: immersive.dim, fontSize: 14 }}>{e.sets} × {exerciseById(e.id)?.unit ? targetText(e.reps, e.id, e.name) : e.reps}</Text>
            </View>
          ))}
          {day.exercises.length > 3 ? <Text variant="caption" style={{ color: immersive.muted }}>{t("screens:tabs.train.moreCount", { count: day.exercises.length - 3 })}</Text> : null}
        </View>
      )}
      <Button label={t("screens:tabs.train.viewSession")} onPress={open} />
    </Card>
  );
}

function WeekRow({ item, onPress }: { item: WeekItem; onPress: () => void }) {
  const c = useColours();
  // At the largest text sizes the day, the session and its status go one under another.
  const stacked = useWindowDimensions().fontScale >= 1.35;
  const cardio = isCardioDay(item.day);
  const Icon = isOwnDay(item.day) ? Timer : cardio ? Footprints : Dumbbell;
  const today = item.status === "today";
  // "before" sessions are left out of the week (trainWeek), so this is only a fallback.
  const status = { done: t("screens:tabs.train.done"), today: t("screens:tabs.train.statusToday"), upcoming: item.weekdayName, missed: t("screens:tabs.train.statusMissed"), before: item.weekdayName }[item.status];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.weekdayName}: ${item.day.title}, ${weekItemDetail(item.day)}. ${status}`}
      accessibilityHint={item.workoutId ? t("screens:tabs.train.opensTheWorkout") : t("screens:tabs.train.opensTheSession")}
      style={({ pressed }) => [
        { flexDirection: stacked ? "column" : "row", alignItems: stacked ? "flex-start" : "center", gap: stacked ? space.xs : space.md, padding: space.md, borderRadius: radius.inner, backgroundColor: today ? c.accentSoft : c.surface2 },
        pressed && { opacity: 0.75 },
      ]}
    >
      <Text variant="label" style={{ width: stacked ? undefined : 36, color: item.status === "done" || today ? c.accentText : c.textMuted }}>{stacked ? item.weekdayName : weekdayName(item.weekday, "short")}</Text>
      <View style={stacked ? { alignSelf: "stretch", gap: 2 } : { flex: 1, minWidth: 0, gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
          <Icon size={14} color={c.textMuted} />
          <Text variant="bodyStrong" numberOfLines={2} style={{ flexShrink: 1 }}>{item.day.title}</Text>
        </View>
        <Text variant="caption" tone="muted">{weekItemDetail(item.day)}</Text>
        {item.moved ? <Text variant="caption" tone="accent">{t("screens:tabs.train.movedUpFrom", { value: weekdayName(item.plannedWeekday) })}</Text> : null}
      </View>
      {item.status === "done" ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: space.sm, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: c.accent }}>
          <Check size={14} color={c.onAccent} />
          <Text variant="caption" style={{ color: c.onAccent, fontFamily: "Geist_600SemiBold" }}>{t("screens:tabs.train.done")}</Text>
        </View>
      ) : today ? (
        <Chip label={t("screens:tabs.train.today")} selected />
      ) : item.status === "missed" || item.status === "before" ? (
        <Text variant="caption" tone="muted">{status}</Text>
      ) : stacked ? null : (
        <ChevronRight size={18} color={c.textMuted} />
      )}
    </Pressable>
  );
}

function LinkRow({ icon, label, detail, stack, onPress }: { icon: ReactNode; label: string; detail?: string | undefined; stack: boolean; onPress: () => void }) {
  const c = useColours();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderRadius: radius.inner, backgroundColor: c.surface2, opacity: pressed ? 0.75 : 1 })}
    >
      {icon}
      {stack ? (
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text variant="bodyStrong">{label}</Text>
          {detail ? <Text variant="caption" tone="muted">{detail}</Text> : null}
        </View>
      ) : (
        <>
          <Text variant="bodyStrong" style={{ flex: 1 }}>{label}</Text>
          {detail ? <Text variant="caption" tone="muted">{detail}</Text> : null}
        </>
      )}
      <ChevronRight size={18} color={c.textMuted} />
    </Pressable>
  );
}
