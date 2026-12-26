import { listParts, t as tx } from "@/lib/i18n";
import { describeComparison } from "@4core/core/share";
import { prOnScreen } from "@4core/core/share-cards";
import {
  exerciseMeta,
  activeSetElapsedSec,
  addSet,
  addWarmupSet,
  adjustRest,
  doneSets,
  isMinutesOnly,
  liveSetsDone,
  elapsedSec,
  liveExerciseTitle,
  focusExercise,
  focusSet,
  focused,
  formatClock,
  formatSetsDone,
  liveExerciseParts,
  pickWeightPrompt,
  needsWeight,
  removeExercise,
  removeSet,
  repStep,
  restElapsedSec,
  restRemainingSec,
  setCountKind,
  type SetCount,
  setInputLabels,
  setNote,
  setText,
  setView,
  setsLeft,
  setsStartedNotTicked,
  finishUntickedLine,
  skipRest,
  pressStartOrDone,
  startSet,
  targetText,
  targetWithAim,
  upNextCounts,
  upNextRunning,
  upNextRunningSpoken,
  tickSet,
  toggleWarmup,
  SET_MAX_KG,
  SET_MAX_REPS,
  findSet,
  updateSet,
  weightStep,
  type LiveExercise,
  type LiveSet,
  type LiveWorkout,
} from "@4core/core/workout-session";
import type { SessionFeeling } from "@4core/core/session-feedback";
import { liveExerciseMenu } from "@4core/core/exercise-library";
import { nameOpensSheet, sheetWords } from "@4core/core/exercise-sheet-view";
import { useExerciseSheetHint } from "@/lib/exercise-sheet-hint";
import { FEATURES } from "@/lib/features";
import { openExercise } from "@/lib/open-exercise";
import { liveSetHeading, liveSetName, upNextLine, upNextSpoken } from "@4core/core/cardio-entry";
import { focusAfterCue, keepPending, restClockLabel, restCue, restDurationWords, restSnapshot, scheduleCue, settleCue, type PendingCue, type RestCue, type RestSnapshot } from "@4core/core/rest-announcements";
import { finishAlertMessage, finishAnywayTitle, finishSaveState, performanceLine, workingSetsDone, workoutCredit } from "@4core/core/workout-credit";
import { addSetButton, allDoneHeading, completeWithoutTimingLabel, restChips, setTimeCaption, setTimerLabel, startButtonLabel, startLabel, tickLabel, tickPress } from "@4core/core/set-row-labels";
import { finishSetsValue } from "@4core/core/train";
import { LoggerTogether } from "@/components/together/TogetherStrip";
import { useFormat } from "@/lib/units";
import { useKeepAwake } from "expo-keep-awake";
import { sessionTypeForWorkout } from "@4core/core/music";
import { EMPTY_DAY_ID } from "@4core/core/workout-templates";
import { MusicButton, MusicPanel } from "@/components/music/MusicPlayer";
import { useMusic } from "@/lib/music";
import { useOffersPostToSquad } from "@/data/squad";
import { router, Stack } from "expo-router";
import { Check, ChevronDown, Minus, MoreHorizontal, Play, Plus, Share2, Trophy } from "lucide-react-native";
import { StatusBar } from "expo-status-bar";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ComponentRef, type Ref, type RefObject } from "react";
import { AccessibilityInfo, Alert, Platform, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PerformanceRing, useCountUp, useSummaryPlays } from "@/components/celebrate/FinishMoments";
import { SpokenCue, type Cue } from "@/ui/spoken-cue";
import { useScreenReader } from "@/ui/system-settings";
import { useDiscardWorkout, useFinishWorkout, useTrainActions } from "@/data/train";
import { useCelebrations } from "@/lib/celebrations";
import { useTrainingView } from "@/lib/advanced-mode";
import { haptic } from "@/lib/haptics";
import { currentPrefs, usePrefs, useUnits } from "@/lib/prefs";
import { belowTheBar, formatTonnage, liftDecimals, liftWeightValue, plateLeftoverText, platesPerSide, weightValue } from "@4core/core/units";
import { afterKey, fieldValue, noteFigure, noteHeld, refusedFigureText, refusedKeeps, refusedLimitText, refusedNoteMs, refusedText, report, stepBy, steppedTo, stepWeightKg, typedWeightKg, typingFrom, type Refused, type Typed, type TypingFrom } from "@4core/core/typed-field";
import { clearFinished, getLive, updateFinished, updateLive, useLiveState, type Finished } from "@/lib/live-workout";
import { Button, Card, checkboxRole, fixed, tabListRole, tabRole, IconButton, immersive, ListItem, ListItems, touch, radius, space, useColours, Text, KeyboardScroll, NumberPadToolbar, useFieldChain, useNumberPadCover, type Chained, type KeyboardScrollRef } from "@/ui";
import { askText, showOptions } from "@/ui/OptionSheet";
import { fitDigitsSize, STEPPER, stepperFieldHeight } from "@/ui/fit-digits";
import { noteArea, notePlace, noteStays, NOTE_GAP, type NoteForm, type NotePlace } from "@4core/core/logger-note";
import { clearOfRestBar, movedOnScroll, openedExerciseScroll, openedExerciseScrollWhen, scrollOffsetOf, viewSwitchScroll } from "@4core/core/logger-scroll";
import { useReduceMotion } from "@/lib/motion";
import { selectOnFocus, sendsPressFocus } from "@4core/core/press-focus";
import { afterKeyboardCloses, keyboardIsUp } from "@/ui/keyboard";
import { DotLine } from "@/ui/DotLine";

const DARK = { bg: immersive.bg, surface: immersive.surface, text: immersive.text, muted: immersive.muted, accent: immersive.accent };

/** The workout logger, and the summary once it is finished. Every change is saved on the phone at once. */
export default function LoggerScreen() {
  const { ready, live, finished } = useLiveState();
  const { up } = useCelebrations();
  // Opened with nothing to show (a stale link): close. Once it has shown a workout, the buttons that end it
  // also close it, so closing here as well would go back twice.
  const shown = useRef(false);
  if (live || finished) shown.current = true;
  useEffect(() => {
    if (ready && !live && !finished && !shown.current && router.canGoBack()) router.back();
  }, [ready, live, finished]);
  return (
    <>
      <StatusBar style="light" />
      {/* A celebration over the summary is in the phone’s own colours, so its status bar is too. */}
      <Stack.Screen options={{ statusBarStyle: up ? "auto" : "light" }} />
      {live ? <Logger w={live} /> : finished ? <FinishSummary f={finished} /> : <View style={{ flex: 1, backgroundColor: DARK.bg }} />}
    </>
  );
}

/** A clock that ticks once a second while the screen is open. */
function useNow(): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

const apply = (change: (w: LiveWorkout) => LiveWorkout) => updateLive(change);

/**
 * What bounds the note on screen: the scrolling area, the row pinned over its top and the rest bar (noteArea in core).
 * `startRow` is the set's Start set row, kept clear of the rest bar when it comes up (clearOfRestBar in core). `shown` is
 * the view last on screen, so a view that opens after a switch knows it (useViewSwitchMove).
 */
type NoteBounds = { scroll: RefObject<KeyboardScrollRef | null>; pinned: RefObject<ComponentRef<typeof View> | null>; restBar: RefObject<ComponentRef<typeof View> | null>; startRow: RefObject<ComponentRef<typeof View> | null>; shown: RefObject<LiveWorkout["view"] | null> };
const LoggerScroll = createContext<NoteBounds | null>(null);

/**
 * A barbell set's plate line, or null for a warm-up or no weight yet. Under the bar's own weight there are no plates,
 * and it is not the bar alone either (belowTheBar in core); what is left over is at the lift rounding, as the field
 * above it (plateLeftoverText in core).
 */
function plateLineFor(s: Pick<LiveSet, "weightKg" | "setType">, unit: "kg" | "lb", barWeight: number): string | null {
  if (s.weightKg <= 0 || s.setType === "warmup") return null;
  const shown = weightValue(s.weightKg, unit, 2);
  const plates = platesPerSide(shown, barWeight, unit);
  const text = plates.plates.length ? tx("screens:logger.index.eachSide", { plates: plates.plates.join(" + "), unit }) : belowTheBar(shown, barWeight) ? tx("screens:logger.index.lessThanBar", { barWeight, unit }) : tx("screens:logger.index.justTheBar", { barWeight, unit });
  const leftover = plateLeftoverText(plates.leftover, unit);
  return leftover ? tx("screens:logger.index.short", { plates: text, leftover, unit }) : text;
}
type InWindow = { measureInWindow: (callback: (x: number, y: number, width: number, height: number) => void) => void };
/** Where a view sits on screen: its top and bottom, in points. */
const inWindow = (node: unknown) =>
  new Promise<{ top: number; bottom: number } | null>((done) => {
    const view = node as Partial<InWindow> | null;
    if (!view?.measureInWindow) return done(null);
    view.measureInWindow((_x, y, _w, h) => done({ top: y, bottom: y + h }));
  });

/** Ticks a set, unless its weight still needs picking. */
function tick(w: LiveWorkout, setId: string) {
  if (needsWeight(w, setId)) {
    haptic.warning();
    Alert.alert(tx("screens:logger.index.pickAWeightFirst"), pickWeightPrompt(w, setId));
    return;
  }
  haptic.success();
  apply((x) => tickSet(x, setId, Date.now(), { autoRest: currentPrefs().autoStartRest }));
}

function Logger({ w }: { w: LiveWorkout }) {
  useKeepAwake();
  const c = useColours();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const finish = useFinishWorkout();
  const discard = useDiscardWorkout();
  const done = doneSets(w);
  // What the header shows: working sets done, as Up next counts them, less any block of minutes (liveSetsDone in core).
  const shown = liveSetsDone(w);
  const left = setsLeft(w);
  // Open from the start for anyone who has picked a music app: it is only a slim bar until tapped.
  const { active: musicApp } = useMusic();
  const [musicOpen, setMusic] = useState<boolean | null>(null);
  const music = musicOpen ?? musicApp !== null;
  // Large text does not fit between the buttons, so the time and sets take their own line under them.
  const stacked = useWindowDimensions().fontScale > 1.3;
  // For the training-together strip: the last weight lifted on the exercise in focus (shown only if the member says so).
  const fmt = useFormat();
  const lastWeight = [...(focused(w).exercise?.sets ?? [])].reverse().find((s) => s.done && s.weightKg > 0)?.weightKg ?? null;
  // Only blocks of minutes (a walk): just the time, never “0 sets”.
  const timeOnly = isMinutesOnly(w);
  const clock = timeOnly ? formatClock(elapsedSec(w, now)) : tx("screens:logger.index.set", { count: shown, clock: formatClock(elapsedSec(w, now)) });
  // The rest bar grows with the text size, so the list leaves room for its real height.
  const [restHeight, setRestHeight] = useState(0);
  // What bounds the note (noteArea in core): the scrolling area, the row pinned over its top, the rest bar over its bottom.
  const scroll = useRef<KeyboardScrollRef | null>(null);
  const pinned = useRef<ComponentRef<typeof View> | null>(null);
  const restBar = useRef<ComponentRef<typeof View> | null>(null);
  const startRow = useRef<ComponentRef<typeof View> | null>(null);
  const shownView = useRef<LiveWorkout["view"] | null>(null);
  const bounds = useRef<NoteBounds>({ scroll, pinned, restBar, startRow, shown: shownView }).current;

  const confirmDiscard = () =>
    Alert.alert(tx("screens:logger.index.discardWorkout"), tx("screens:logger.index.yourUnfinishedSetsAndNotes"), [
      { text: tx("screens:logger.index.keepTraining"), style: "cancel" },
      { text: tx("screens:logger.index.discardWorkout2"), style: "destructive", onPress: () => { discard(); router.back(); } },
    ], { cancelable: true });

  const end = () => {
    if (finish() === "finished") haptic.success();
  };
  const confirmFinish = () => {
    if (done === 0) {
      Alert.alert(tx("screens:logger.index.completeAtLeastOneSet"), tx("screens:logger.index.orDiscardTheWorkoutIf"), [
        { text: tx("screens:logger.index.keepTraining"), style: "cancel" },
        { text: tx("screens:logger.index.discardWorkout2"), style: "destructive", onPress: () => { discard(); router.back(); } },
      ], { cancelable: true });
      return;
    }
    const title = finishAnywayTitle(left);
    if (!title) return end();
    const credit = workoutCredit(w.plannedSets, workingSetsDone(w.exercises));
    // The usual line, then one more only for sets the member started or changed and did not tick (setsStartedNotTicked,
    // finishUntickedLine, finishAlertMessage in core).
    const usual = credit.closes ? tx("screens:logger.index.setsNotDoneAreLeft") : tx("screens:logger.index.performanceClosesAtHalfYour");
    Alert.alert(title, finishAlertMessage([usual, finishUntickedLine(setsStartedNotTicked(w))]), [
      { text: tx("screens:logger.index.keepGoing"), style: "cancel" },
      { text: tx("screens:logger.index.finish"), onPress: end },
    ], { cancelable: true });
  };

  // The phone's own action sheet on iOS, our sheet on Android (ui/OptionSheet.tsx): the iOS one is missing there.
  const options = () =>
    showOptions({
      title: w.title,
      options: [
        { label: w.view === "focus" ? tx("screens:logger.index.listView") : tx("screens:logger.index.focusView"), onPress: () => apply((x) => setView(x, x.view === "focus" ? "list" : "focus")) },
        { label: tx("screens:logger.index.addExercise"), onPress: () => router.push("/logger/add") },
        { label: tx("screens:logger.index.saveAsTemplate"), onPress: () => router.push("/templates/save") },
        { label: tx("screens:logger.index.discardWorkout2"), onPress: confirmDiscard, destructive: true },
      ],
    });

  const time = (
    <Text variant="data" numberOfLines={1} adjustsFontSizeToFit style={{ color: DARK.muted, fontSize: 14 }} accessibilityRole="timer" accessibilityLabel={timeOnly ? tx("screens:logger.index.elapsedOnly", { clock: restDurationWords(elapsedSec(w, now)) }) : tx("screens:logger.index.elapsed", { clock: restDurationWords(elapsedSec(w, now)), setsDone: formatSetsDone(shown) })}>
      {clock}
    </Text>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ backgroundColor: DARK.bg, paddingTop: insets.top + space.xs, paddingBottom: space.md, paddingHorizontal: space.md, gap: space.xs }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <IconButton icon={<ChevronDown size={22} color={DARK.text} />} label={tx("screens:logger.index.minimiseWorkoutItKeepsGoing")} size={40} onPress={() => router.back()} style={{ backgroundColor: DARK.surface }} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="subheading" numberOfLines={1} maxFontSizeMultiplier={1.5} style={{ color: DARK.text }}>{w.title}</Text>
          {stacked ? null : time}
        </View>
        <IconButton icon={<MoreHorizontal size={22} color={DARK.text} />} label={tx("screens:logger.index.workoutOptions")} size={40} onPress={options} style={{ backgroundColor: DARK.surface }} />
        <Pressable onPress={confirmFinish} accessibilityRole="button" accessibilityLabel={tx("screens:logger.index.finishWorkout")} style={({ pressed }) => ({ minHeight: touch, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: c.accent, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
          <Text variant="bodyStrong" numberOfLines={1} maxFontSizeMultiplier={1.5} style={{ color: fixed.white }}>{tx("screens:logger.index.finish")}</Text>
        </Pressable>
      </View>
      {stacked ? <View style={{ paddingHorizontal: space.xs }}>{time}</View> : null}
      </View>

      {/* Pinned over the top of the scrolling area: the note measures its bottom as the top of what can be seen. */}
      <View ref={pinned} collapsable={false}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.md }}>
        {/* A tab row, read as “tab, 1 of 2” (ui/roles.ts). The same layout: it takes the room the two tabs took. */}
        <View accessibilityRole={tabListRole()} style={{ flex: 1, minWidth: 0, flexDirection: "row", gap: space.sm }}>
        {(["focus", "list"] as const).map((v) => (
          <Pressable
            key={v}
            onPress={() => apply((x) => setView(x, v))}
            {...tabRole(w.view === v)}
            style={{ flexGrow: 1, flexShrink: 1, minHeight: 44, paddingHorizontal: space.sm, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: w.view === v ? c.text : c.surface2 }}
          >
            <Text variant="label" style={{ color: w.view === v ? c.bg : c.text }}>{v === "focus" ? tx("screens:logger.index.focusView") : tx("screens:logger.index.listView")}</Text>
          </Pressable>
        ))}
        </View>
        <MusicButton open={music} onPress={() => setMusic(!music)} />
      </View>
      {/* Under the button, so it stays where it was to close it. */}
      {music ? (
        <View style={{ paddingHorizontal: space.lg, paddingTop: space.md }}>
          <MusicPanel sessionType={sessionTypeForWorkout(w)} collapseKey={w.activeSetId ?? null} />
        </View>
      ) : null}
      </View>

      <LoggerScroll.Provider value={bounds}>
      <KeyboardScroll ref={scroll} contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: (w.rest ? restHeight + space.lg : 40) + insets.bottom }}>
        {/* Training together: everyone in the session, in the theme's colours, above the sets. */}
        <LoggerTogether workoutId={w.id} exercise={focused(w).exercise?.name ?? null} sets={workingSetsDone(w.exercises)} weight={lastWeight === null ? null : fmt.weight(lastWeight)} restEndsAt={w.rest?.endsAt ?? null} />
        {w.view === "focus" ? <FocusView w={w} now={now} onFinish={confirmFinish} barRoom={restHeight > 0} /> : <ListView w={w} now={now} barRoom={restHeight > 0} />}
        <Button label={tx("screens:logger.index.addExercise")} variant="secondary" icon={<Plus size={18} color={c.text} />} onPress={() => router.push("/logger/add")} />
      </KeyboardScroll>
      </LoggerScroll.Provider>
      {/* Weights and reps use a number pad, which has no Return key. */}
      <NumberPadToolbar />

      {w.rest ? <RestBar ref={restBar} w={w} now={now} onHeight={setRestHeight} /> : null}
      <RestCues w={w} now={now} />
    </View>
  );
}

// ---------------------------------------------------------------- Focus view

function FocusView({ w, now, onFinish, barRoom }: { w: LiveWorkout; now: number; onFinish: () => void; barRoom: boolean }) {
  const c = useColours();
  const { exercise: ex, set } = focused(w);
  // An exercise opened from Up next (below its card) is brought into view once, at the tap, with no animation, so its
  // set and fields show rather than the list staying scrolled down at Up next (openedExerciseScroll in core). Nothing
  // scrolls after that, so nothing moves once the member starts typing.
  const bounds = useContext(LoggerScroll);
  const card = useRef<ComponentRef<typeof View> | null>(null);
  const cardY = useRef(0);
  const opened = useRef<string | null>(null);
  const exKey = ex?.key ?? null;
  // Moving on to the next exercise by ticking the last set (or another way, not from Up next) brings its name into view
  // the same way, in one move (movedOnScroll in core): the rest bar's move shows it when a rest comes with the change
  // (clearOfRestBarShowingName); otherwise the Up next move below. Before the Up next effect, which clears `opened`.
  const shownKey = useRef(exKey);
  const restSeen = useRef(w.rest?.startedAt ?? null);
  const nameWithRest = useRef<NameWithRest | null>(null);
  const movedOn = useRef<string | null>(null);
  const restStart = w.rest?.startedAt ?? null;
  useEffect(() => {
    const before = shownKey.current;
    shownKey.current = exKey;
    const newRest = restStart !== null && restStart !== restSeen.current;
    restSeen.current = restStart;
    const move = movedOnScroll({ before, now: exKey, fromUpNext: exKey !== null && opened.current === exKey, newRest });
    if (move === "withRest" && exKey !== null && restStart !== null) nameWithRest.current = { key: exKey, restStartedAt: restStart };
    if (move === "alone") movedOn.current = exKey;
  }, [exKey, restStart]);
  // With the keypad up (the last exercise's field was focused), the scroll waits until the keyboard has finished
  // closing: as it closes, the keyboard-aware list scrolls itself back to where it stood before the keyboard opened,
  // which undid a scroll made at the tap (openedExerciseScrollWhen in core).
  useEffect(() => {
    if (exKey !== null && movedOn.current === exKey) opened.current = exKey;
    movedOn.current = null;
    if (exKey === null || opened.current !== exKey) return;
    opened.current = null;
    let frame = 0;
    const jump = () => {
      frame = requestAnimationFrame(() => {
        const scroller = bounds?.scroll.current as unknown as { getNativeScrollRef?: () => unknown } | null;
        void Promise.all([inWindow(scroller?.getNativeScrollRef?.() ?? scroller), inWindow(card.current)]).then(([area, top]) => {
          if (!area || !top) return;
          const y = openedExerciseScroll({ cardTop: top.top, visibleTop: area.top, cardY: cardY.current, gap: space.lg });
          if (y !== null) bounds?.scroll.current?.scrollTo({ y, animated: false });
        });
      });
    };
    const stop = openedExerciseScrollWhen(keyboardIsUp()) === "now" ? (jump(), () => {}) : afterKeyboardCloses(jump);
    return () => {
      stop();
      cancelAnimationFrame(frame);
    };
  }, [exKey, bounds]);
  // Opened by a switch from List view: one move brings the exercise's card into view (useViewSwitchMove). When the rest
  // bar comes up over Start set, the list scrolls up just enough, once, as the bar arrives (useRestBarMove); after a
  // switch the switch's move does that, so it is one move, never two.
  const switched = useViewSwitchMove({ w, card, cardY });
  useRestBarMove({ w, barRoom, card, cardY, nameWithRest, switched });
  if (!ex) {
    return (
      <Card style={{ alignItems: "center", gap: space.sm }}>
        {w.dayId === EMPTY_DAY_ID ? (
          <Text variant="heading">{tx("screens:logger.index.noExercisesYet")}</Text>
        ) : (
          <>
            <Text variant="heading">{tx("screens:logger.index.noExercisesLeftInThis")}</Text>
            <Text tone="muted">{tx("screens:logger.index.addOneOrFinishThe")}</Text>
          </>
        )}
      </Card>
    );
  }
  const allDone = w.exercises.every((e) => e.sets.every((s) => s.done));
  const upNext = w.exercises.filter((e) => e.key !== ex.key && e.sets.some((s) => !s.done));
  return (
    <>
      <View ref={card} collapsable={false} onLayout={(e) => { cardY.current = e.nativeEvent.layout.y; }}>
      <Card style={{ gap: space.md }}>
        <ExerciseHeader w={w} e={ex} />
        {allDone ? (
          <View style={{ gap: space.sm }}>
            <Text variant="heading">{allDoneHeading(w)}</Text>
            <Button label={tx("screens:logger.index.finishWorkout")} icon={<Check size={18} color={c.onAccent} />} onPress={onFinish} />
          </View>
        ) : set && !set.done ? (
          // Keyed by the set: moving to another set or exercise starts its fields afresh.
          <SetControls key={set.id} w={w} e={ex} s={set} now={now} />
        ) : null}
        <View style={{ gap: space.xs }}>
          {ex.sets.map((s, i) => <SetRow key={s.id} w={w} e={ex} s={s} index={i} now={now} />)}
        </View>
      </Card>
      </View>
      {upNext.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <Text variant="section" tone="muted" accessibilityRole="header">{tx("screens:logger.index.upNext")}</Text>
          {upNext.map((e) => {
            // Working sets, as the session preview counts them: a warm-up is not one of “3 sets” (upNextCounts in core).
            const { done: d, total } = upNextCounts(e);
            const target = targetWithAim(e.targetReps, e.exerciseId, e.name);
            // A set started there and left running: the row says so, in the words and colour the set's own row uses in
            // List view (upNextRunning in core). A screen reader hears it after the row, as the row's value.
            const running = upNextRunning(e, w.activeSetId);
            return (
              <Pressable key={e.key} onPress={() => { opened.current = e.key; apply((x) => focusExercise(x, e.key)); }} accessibilityRole="button" accessibilityLabel={upNextSpoken(e.exerciseId, e.name, d, total, target)} accessibilityValue={running ? { text: upNextRunningSpoken(restDurationWords(activeSetElapsedSec(w, now))) } : undefined} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderRadius: radius.inner, backgroundColor: c.surface, opacity: pressed ? 0.75 : 1 })}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text variant="bodyStrong">{e.name}</Text>
                  <Text variant="caption" tone="muted">{upNextLine(e.exerciseId, total, target)}</Text>
                  {running ? <Text variant="caption" tone="accent">{tx("screens:logger.index.inProgress", { clock: formatClock(activeSetElapsedSec(w, now)) })}</Text> : null}
                </View>
                <Text variant="caption" tone="muted">{d}/{total}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </>
  );
}

/** A rest that came with moving on to the next exercise: its move also shows that exercise's name. */
type NameWithRest = { key: string; restStartedAt: number };

/**
 * When the rest bar comes up over Start set (a large text size makes the bar tall), the list scrolls up just enough for
 * Start set and the tick to sit clear above it, once, as the bar arrives (clearOfRestBar in core). In Focus view the
 * buttons are under the set's fields; in List view they are the open set's row (its Start and tick). With the keypad up
 * the bar is under the keyboard, so nothing scrolls. Reduce Motion: no animation. `card` is the view whose place in the
 * list gives the scroll offset (`cardY`). When the rest came with moving on to the next exercise (`nameWithRest`), the
 * one move also keeps that exercise's card top, its name, in view (clearOfRestBarShowingName); with the keypad up it
 * waits for the keyboard to close, as the Up next move does.
 */
function useRestBarMove({ w, barRoom, card, cardY, nameWithRest, switched }: { w: LiveWorkout; barRoom: boolean; card: RefObject<ComponentRef<typeof View> | null>; cardY: RefObject<number>; nameWithRest?: RefObject<NameWithRest | null>; switched: boolean }) {
  const bounds = useContext(LoggerScroll);
  // A view opened by a switch: its first run is the switch's move (useViewSwitchMove), which keeps the buttons clear of
  // the bar itself.
  const afterSwitch = useRef(switched);
  // Each rest by its start: a tick during a rest starts a new one, and that one gets its move too. `barRoom`: the bar
  // has been measured, so the list's room for it at the end is there (the first rest of a workout waits for it), and
  // the scroll is never clamped short of it.
  const restKey = w.rest && barRoom ? `${w.rest.afterSetId}:${w.rest.startedAt}` : null;
  const reduceMotion = useReduceMotion();
  const exKey = focused(w).exercise?.key ?? null;
  useEffect(() => {
    const skip = afterSwitch.current;
    afterSwitch.current = false;
    if (!restKey || skip) return;
    const named = nameWithRest?.current ?? null;
    if (nameWithRest) nameWithRest.current = null;
    const showName = named !== null && named.key === exKey && named.restStartedAt === w.rest?.startedAt;
    let frame = 0;
    const move = () => {
      frame = requestAnimationFrame(() => {
        // A second frame: the bar and the next set's row have been laid out by then.
        frame = requestAnimationFrame(() => {
          if (!showName) {
            if (keyboardIsUp()) return;
          }
          const scroller = bounds?.scroll.current as unknown as { getNativeScrollRef?: () => unknown } | null;
          void Promise.all([inWindow(scroller?.getNativeScrollRef?.() ?? scroller), inWindow(bounds?.pinned.current ?? null), inWindow(bounds?.restBar.current ?? null), inWindow(bounds?.startRow.current ?? null), inWindow(card.current)]).then(([area, pinnedArea, bar, row, top]) => {
            if (!area || !bar || !row || !top) return;
            const y = clearOfRestBar({
              buttonsTop: row.top,
              buttonsBottom: row.bottom,
              restTop: bar.top,
              visibleTop: Math.max(area.top, pinnedArea?.bottom ?? area.top),
              offset: scrollOffsetOf({ y: cardY.current, top: top.top, listTop: area.top }),
              gap: space.md,
              // Moving on with this rest: the same move keeps the new exercise's name in view.
              nameTop: showName ? top.top : undefined,
            });
            if (y !== null) bounds?.scroll.current?.scrollTo({ y, animated: !reduceMotion });
          });
        });
      });
    };
    const stop = showName && keyboardIsUp() ? afterKeyboardCloses(move) : (move(), () => {});
    return () => {
      stop();
      cancelAnimationFrame(frame);
    };
    // Only as a rest's bar arrives: never again while it shows, so nothing moves under the member's finger after that.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restKey, bounds]);
}

/**
 * Switching between Focus view and List view: the list kept its offset, so the exercise the member is on could be out of
 * sight (above, after Up next, or below). The view that opens after a switch scrolls once, with no animation, so the
 * open exercise's card shows with Start set and the tick clear of the rest bar, or of the screen's foot
 * (viewSwitchScroll in core). With the keypad up it waits for the keyboard to close, as the Up next move does. Returns
 * whether this view opened after a switch (never the logger's first view).
 */
function useViewSwitchMove({ w, card, cardY }: { w: LiveWorkout; card: RefObject<ComponentRef<typeof View> | null>; cardY: RefObject<number> }): boolean {
  const bounds = useContext(LoggerScroll);
  const [switched] = useState(() => {
    const before = bounds?.shown.current ?? null;
    return before !== null && before !== w.view;
  });
  useEffect(() => {
    if (bounds) bounds.shown.current = w.view;
  }, [bounds, w.view]);
  useEffect(() => {
    if (!switched) return;
    let frame = 0;
    const move = () => {
      frame = requestAnimationFrame(() => {
        // A second frame: the new view and its rows have been laid out by then.
        frame = requestAnimationFrame(() => {
          const scroller = bounds?.scroll.current as unknown as { getNativeScrollRef?: () => unknown } | null;
          const resting = Boolean(getLive()?.rest);
          void Promise.all([inWindow(scroller?.getNativeScrollRef?.() ?? scroller), inWindow(bounds?.pinned.current ?? null), inWindow(resting ? (bounds?.restBar.current ?? null) : null), inWindow(bounds?.startRow.current ?? null), inWindow(card.current)]).then(([area, pinnedArea, bar, row, top]) => {
            if (!area || !top) return;
            const y = viewSwitchScroll({
              cardTop: top.top,
              buttons: row,
              bottom: bar?.top ?? area.bottom,
              visibleTop: Math.max(area.top, pinnedArea?.bottom ?? area.top),
              offset: scrollOffsetOf({ y: cardY.current, top: top.top, listTop: area.top }),
              gap: space.md,
            });
            if (y !== null) bounds?.scroll.current?.scrollTo({ y, animated: false });
          });
        });
      });
    };
    const stop = keyboardIsUp() ? afterKeyboardCloses(move) : (move(), () => {});
    return () => {
      stop();
      cancelAnimationFrame(frame);
    };
    // Once, as the view opens after a switch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return switched;
}

/**
 * List view: every exercise's card. The card with the open set is measured, and that set's row holds Start and the
 * tick, so the rest bar's move keeps them clear of the bar as in Focus view (useRestBarMove).
 */
function ListView({ w, now, barRoom }: { w: LiveWorkout; now: number; barRoom: boolean }) {
  const card = useRef<ComponentRef<typeof View> | null>(null);
  const cardY = useRef(0);
  const openKey = focused(w).exercise?.key ?? null;
  // Each card's place in the list, so the open one's is known as soon as the open set moves to another card.
  const places = useRef(new Map<string, number>());
  const switched = useViewSwitchMove({ w, card, cardY });
  useRestBarMove({ w, barRoom, card, cardY, switched });
  useEffect(() => {
    cardY.current = places.current.get(openKey ?? "") ?? 0;
  }, [openKey]);
  return (
    <>
      {w.exercises.map((e) => (
        <View
          key={e.key}
          ref={e.key === openKey ? card : undefined}
          collapsable={false}
          onLayout={(ev) => {
            places.current.set(e.key, ev.nativeEvent.layout.y);
            if (e.key === openKey) cardY.current = ev.nativeEvent.layout.y;
          }}
        >
          <ExerciseBlock w={w} e={e} now={now} />
        </View>
      ))}
    </>
  );
}

function ExerciseHeader({ w, e }: { w: LiveWorkout; e: LiveExercise }) {
  const c = useColours();
  const view = useTrainingView();
  // The exercise sheet (FEATURES.exerciseSheet): the name opens it, and the first time one line says so.
  const opensSheet = nameOpensSheet(e.exerciseId, e.name, FEATURES.exerciseSheet);
  const [hint, hintSeen] = useExerciseSheetHint(opensSheet && focused(w).exercise?.key === e.key);
  return (
    <View style={{ gap: space.xs }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space.sm }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          {opensSheet ? <ExerciseName e={e} onOpen={hintSeen} /> : <Text variant="heading">{liveExerciseTitle(e)}</Text>}
          {/* Each part wraps whole, with its dot in the gap before it: a dot never starts or ends a line. */}
          {liveExerciseParts(e, view).length ? <DotLine parts={liveExerciseParts(e, view)} /> : null}
        </View>
        <IconButton icon={<MoreHorizontal size={20} color={c.text} />} label={tx("screens:logger.index.optionsFor", { name: e.name })} size={36} onPress={() => exerciseOptions(w, e)} />
      </View>
      {hint ? <SheetHint onDismiss={hintSeen} /> : null}
      {e.suggestion ? <Text variant="caption" tone="accent">{e.suggestion}</Text> : null}
      {e.note ? (
        <Pressable onPress={() => editNote(e)} accessibilityRole="button" accessibilityHint={tx("screens:logger.index.editsTheNote")}>
          <Text variant="caption" tone="muted">{tx("screens:logger.index.note", { note: e.note })}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * The exercise's name as a button that opens its sheet over the workout (FEATURES.exerciseSheet). At least 44 pt tall,
 * and above the sets, so it is never hit when aiming at a weight, the reps or the tick.
 */
function ExerciseName({ e, onOpen }: { e: LiveExercise; onOpen: () => void }) {
  return (
    <Pressable
      onPress={() => {
        onOpen();
        openExercise(e.exerciseId, e.name, { key: e.key });
      }}
      accessibilityRole="button"
      accessibilityLabel={liveExerciseTitle(e)}
      accessibilityHint={sheetWords().openHint}
      style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
    >
      <Text variant="heading">{liveExerciseTitle(e)}</Text>
    </Pressable>
  );
}

/** The exercise sheet's first-use hint in a workout: one line, once, with Got it. */
function SheetHint({ onDismiss }: { onDismiss: () => void }) {
  const c = useColours();
  const words = sheetWords();
  return (
    <View accessibilityRole="summary" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space.md, backgroundColor: c.accentSoft, borderRadius: radius.inner, paddingStart: space.md, paddingEnd: space.xs }}>
      <Text variant="caption" style={{ flexShrink: 1, paddingVertical: space.sm }}>{words.firstUseHint}</Text>
      <Button label={words.firstUseDismiss} variant="ghost" onPress={onDismiss} />
    </View>
  );
}

function exerciseOptions(w: LiveWorkout, e: LiveExercise) {
  // The menu's order and its "How to do it" row (only for a move with a page) come from core.
  const menu = liveExerciseMenu(e.exerciseId, e.name, !!e.note);
  const run = (pick: (typeof menu)[number]) => {
    // The exercise page (or, with FEATURES.exerciseSheet, the same sheet as a tap on the name) opens over the logger:
    // the workout and its rest clock keep running underneath. Where it goes is exerciseOpenTarget in core.
    if (pick.action === "how-to" && pick.pageId) openExercise(pick.pageId, e.name, { key: e.key });
    if (pick.action === "swap") router.push({ pathname: "/logger/swap", params: { key: e.key } });
    if (pick.action === "add-set") apply((x) => addSet(x, e.key));
    if (pick.action === "add-warm-up") apply((x) => addWarmupSet(x, e.key));
    if (pick.action === "note") editNote(e);
    if (pick.action === "remove") {
      const done = e.sets.some((s) => s.done);
      if (!done) return void apply((x) => removeExercise(x, e.key));
      Alert.alert(tx("screens:logger.index.remove", { name: e.name }), tx("screens:logger.index.itsDoneSetsGoWith"), [
        { text: tx("screens:logger.index.cancel"), style: "cancel" },
        { text: tx("screens:logger.index.remove2"), style: "destructive", onPress: () => apply((x) => removeExercise(x, e.key)) },
      ], { cancelable: true });
    }
  };
  showOptions({ title: e.name, options: menu.map((pick) => ({ label: pick.label, onPress: () => run(pick), destructive: pick.action === "remove" })) });
  void w;
}

// iOS's text prompt, or our sheet with a field on Android, where the iOS prompt does nothing (ui/OptionSheet.tsx).
function editNote(e: LiveExercise) {
  askText({ title: e.name, message: tx("screens:logger.index.aNoteForThisExercise"), value: e.note ?? "", saveLabel: tx("screens:logger.index.save"), onSave: (text) => apply((x) => setNote(x, e.key, text)) });
}

function setOptions(e: LiveExercise, s: LiveSet) {
  showOptions({
    title: e.name,
    options: [
      { label: s.setType === "warmup" ? tx("screens:logger.index.makeItAWorkingSet") : tx("screens:logger.index.markAsWarmUp"), onPress: () => apply((x) => toggleWarmup(x, s.id)) },
      { label: tx("screens:logger.index.removeSet"), onPress: () => apply((x) => removeSet(x, s.id)), destructive: true },
    ],
  });
}

/** "W" for warm-ups; working sets count from 1 without them. */
function setLabel(e: LiveExercise, index: number): string {
  const s = e.sets[index]!;
  if (s.setType === "warmup") return "W";
  return String(e.sets.slice(0, index + 1).filter((x) => x.setType !== "warmup").length);
}

function SetControls({ w, e, s, now }: { w: LiveWorkout; e: LiveExercise; s: LiveSet; now: number }) {
  const c = useColours();
  const prefs = usePrefs();
  const unit = prefs.units.weight;
  const labels = setInputLabels(e.exerciseId, e.name, unit);
  // Return goes from weight to reps; Done on reps closes the pad.
  const field = useFieldChain(labels.weight ? 2 : 1, () => undefined, "done");
  const kgStep = weightStep(e.exerciseId, e.name);
  // Pounds go up in 5s (2.5 for small steps); kilos keep the exercise's own step.
  const wStep = unit === "lb" ? (kgStep >= 2.5 ? 5 : 2.5) : kgStep;
  const barbell = exerciseMeta(e.exerciseId, e.name)?.equipment === "barbell";
  const shownWeight = weightValue(s.weightKg, unit, 2);
  const plateLine = barbell ? plateLineFor(s, unit, prefs.barWeight) : null;
  // The longest plate line among this exercise's sets: every set's slot is laid out at its height, so Start set and the
  // tick stay put from the warm-up to the last set at any text size.
  const tallestPlates = barbell ? e.sets.reduce<string | null>((most, x) => {
    const line = plateLineFor(x, unit, prefs.barWeight);
    return line && line.length > (most?.length ?? 0) ? line : most;
  }, null) : null;
  const rStep = repStep(e.exerciseId, e.name);
  const active = w.activeSetId === s.id;
  const index = e.sets.findIndex((x) => x.id === s.id);
  const working = e.sets.filter((x) => x.setType !== "warmup").length;
  // The rest line belongs to the exercise whose set it follows: another exercise never shows it.
  const resting = !w.rest && w.restFrom && e.sets.some((x) => x.id === w.restFrom?.setId) ? restElapsedSec(w, now) : null;
  // The kilos this set held when it opened: typing back the figure it showed gives them back exactly (typedWeightKg).
  const [heldKg] = useState(s.weightKg);
  // Each change reads the set's kilos from the live workout itself (never a render's copy).
  const kgNow = (x: LiveWorkout) => findSet(x, s.id)?.set.weightKg ?? 0;
  // The kilos the set held when the weight field was last tapped (or after the member's last + or −): text that saves
  // nothing puts exactly these back (report in core), never a typed prefix.
  const focusKg = useRef(s.weightKg);
  const holdWeight = () => {
    const live = getLive();
    focusKg.current = live ? kgNow(live) : s.weightKg;
  };
  // What each field's set holds now, read from the live workout at the moment it is asked (never a render's copy).
  const weightNow = () => {
    const live = getLive();
    return liftWeightValue(live ? kgNow(live) : s.weightKg, unit);
  };
  const repsNow = () => {
    const live = getLive();
    return (live ? findSet(live, s.id)?.set.reps : undefined) ?? s.reps;
  };
  const restoreWeight = () => apply((x) => updateSet(x, s.id, { weightKg: focusKg.current }));
  const typeWeight = (v: number) => apply((x) => updateSet(x, s.id, { weightKg: typedWeightKg(v, unit, kgNow(x), heldKg, focusKg.current) }));
  // + and −: a step from the figure the set shows (stepWeightKg); gives back what the set now shows, for the field.
  const stepWeight = (dir: -1 | 1) => {
    const next = apply((x) => updateSet(x, s.id, { weightKg: stepWeightKg(kgNow(x), unit, dir, wStep, SET_MAX_KG, heldKg) }));
    return liftWeightValue(next ? kgNow(next) : s.weightKg, unit);
  };
  // Reps are never drawn larger than the weight beside them: if the weight has to shrink, they shrink together.
  const [weightSize, setWeightSize] = useState<number | undefined>(undefined);
  // Text that is not saved as typed (extra decimals, over the most a set holds, not a number) says why, once, in the
  // note under the buttons for a few seconds (one timer, replaced by a new note, cleared on unmount); a burst of such
  // keys says it once, and a screen reader hears it once.
  const [note, setNote] = useState<string | null>(null);
  const [noteShort, setNoteShort] = useState<string | null>(null);
  const [noteLimit, setNoteLimit] = useState<string | null>(null);
  const noteLimitNow = useRef<string | null>(null);
  const [noteCue, setNoteCue] = useState<Cue | null>(null);
  const noteShown = useRef<string | null>(null);
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // When its time is up, the note stays while the field it is about still shows text the set does not hold (noteStays
  // in core): `noteOff` asks that field. Held over, it goes at the field's next key that is not refused, when the
  // member leaves the field, or on + or −. Nothing is said again.
  const noteOff = useRef<(() => boolean) | null>(null);
  const heldOver = useRef(false);
  // At a large text size the note wraps, so it stays longer (refusedNoteMs in core).
  const { fontScale } = useWindowDimensions();
  const count = setCountKind(e.exerciseId, e.name);
  useEffect(() => () => {
    if (noteTimer.current) clearTimeout(noteTimer.current);
  }, []);
  // The note's place, above the fields or under the buttons (notePlace in core); null until it is measured, and drawn
  // unseen till then (one frame).
  const bounds = useContext(LoggerScroll);
  const box = useRef<ComponentRef<typeof View> | null>(null);
  const fieldsRow = useRef<ComponentRef<typeof View> | null>(null);
  // The set's label's height: the note above may cover the label, but not the line above it (the coach's line), when a
  // shorter form fits on the label alone (notePlace in core). The label sits this box's gap (space.md) above the
  // fields, and that line ends the card's gap (space.md) above the label.
  const labelHeight = useRef(0);
  const [place, setPlace] = useState<NotePlace | null>(null);
  const [boxHeight, setBoxHeight] = useState(0);
  const [fieldsY, setFieldsY] = useState(0);
  const cover = useNumberPadCover();
  const coverNow = useRef(cover);
  coverNow.current = cover;
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // The heights of the whole note's text, its middle form's (the figure and a short limit, over the ceiling only) and
  // its figure sentence's, each laid out unseen at the note's width. It is placed again whenever the layout, the
  // keyboard or the rest bar changes while it shows (a text size change reflows everything under it).
  const noteSizes = useRef({ whole: 0, limit: 0, figure: 0 });
  const [form, setForm] = useState<NoteForm>("whole");
  const placeNote = async () => {
    const { whole, limit, figure } = noteSizes.current;
    if (whole <= 0) return;
    const view = bounds?.scroll.current as unknown as { getNativeScrollRef?: () => unknown } | null;
    const [scrollArea, pinnedArea, restArea, fields, all] = await Promise.all([
      inWindow(view?.getNativeScrollRef?.() ?? view),
      inWindow(bounds?.pinned.current ?? null),
      inWindow(bounds?.restBar.current ?? null),
      inWindow(fieldsRow.current),
      inWindow(box.current),
    ]);
    if (!fields || !all) return setPlace("below");
    const { keyboard, band } = coverNow.current;
    const area = noteArea({ scrollTop: scrollArea?.top ?? insets.top, pinnedBottom: pinnedArea?.bottom ?? null, windowHeight, keyboardHeight: keyboard, returnBand: band, bottomInset: insets.bottom, restTop: restArea?.top ?? null });
    // The box around the text: its padding and hairline outline (the shorter forms' padding is slimmer, so one line of
    // the largest text fits over the set's label). Nothing moves: only the note's place and form change.
    const frame = (pad: number) => 2 * pad + 2 * StyleSheet.hairlineWidth;
    const fit = notePlace({
      height: whole + frame(space.sm),
      limitHeight: noteLimitNow.current && limit > 0 ? limit + frame(space.xs) : null,
      shortHeight: (figure > 0 ? figure : whole) + frame(space.xs),
      fieldsTop: fields.top,
      buttonsBottom: all.bottom,
      area,
      lineAboveBottom: labelHeight.current > 0 ? fields.top - space.md - labelHeight.current - space.md : null,
    });
    setForm(fit.form);
    setPlace(fit.place);
  };
  // The note about a figure goes as soon as the figure changes another way (+ or −): it would name the old one.
  const dropNote = () => {
    if (noteTimer.current) clearTimeout(noteTimer.current);
    noteTimer.current = null;
    noteOff.current = null;
    heldOver.current = false;
    noteShown.current = null;
    noteSizes.current = { whole: 0, limit: 0, figure: 0 };
    noteLimitNow.current = null;
    setNote(null);
    setNoteLimit(null);
    setNoteShort(null);
    setForm("whole");
    setPlace(null);
  };
  const restRunning = Boolean(w.rest);
  useEffect(() => {
    if (note && noteSizes.current.whole > 0) void placeNote();
    // Placed again when the keyboard, the window, the rest bar or the set's own layout changes while the note shows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note, noteLimit, noteShort, cover.keyboard, cover.band, windowHeight, fontScale, restRunning, boxHeight, fieldsY]);
  // The ceiling in the field's own unit, so a note over it can name it (refusedText in core).
  const noteTimeUp = () => {
    noteTimer.current = null;
    if (noteOff.current?.()) heldOver.current = true;
    else dropNote();
  };
  // The field's own change that is not refused (a key, or leaving it): a note held over past its time goes now.
  const fieldEdited = () => {
    if (heldOver.current) dropNote();
  };
  const refuse = (why: Refused, field: "lb" | "kg" | SetCount, figure: number | null, held: number, max: number, off: () => boolean) => {
    const text = refusedText(why, field, figure, held, max);
    if (noteTimer.current) clearTimeout(noteTimer.current);
    noteOff.current = off;
    heldOver.current = false;
    noteTimer.current = setTimeout(noteTimeUp, refusedNoteMs(fontScale));
    if (noteShown.current === text) return;
    noteShown.current = text;
    setNote(text);
    // Shorter forms, for when the whole note has no room: the figure and a short limit (over the ceiling only:
    // refusedLimitText in core), and the figure sentence alone (refusedFigureText).
    const limitText = refusedLimitText(why, field, figure, held, max);
    noteLimitNow.current = limitText;
    setNoteLimit(limitText);
    setNoteShort(refusedFigureText(field, figure, held));
    setNoteCue((last) => ({ text, id: (last?.id ?? 0) + 1 }));
  };
  return (
    // Drawn above the set list that follows, so the note over its top is seen (zIndex moves nothing).
    <View ref={box} collapsable={false} onLayout={(e) => setBoxHeight(e.nativeEvent.layout.height)} style={{ gap: space.md, zIndex: 1 }}>
      {/* While the note sits above, over this line, the line is all but invisible (no edge of it shows beside the
          note); it keeps its place and its words, and shows again when the note goes. 0.01, not 0: at 0 iOS drops it
          from what VoiceOver can reach. */}
      <Text variant="label" tone="accent" onLayout={(e) => { labelHeight.current = e.nativeEvent.layout.height; }} style={{ opacity: note && place === "above" ? 0.01 : 1 }}>
        {listParts([
          liveSetHeading(e.exerciseId, s.setType, Number(setLabel(e, index)) || 1, working),
          // After a Skip, how long the rest was; once it has run out, just that, standing still (no clock counting on).
          // The key `restingFor` keeps its old name but now holds only “Rest over”, with no clock.
          resting !== null && (w.restFrom?.endedAt !== undefined ? tx("screens:logger.index.restedFor", { clock: formatClock(resting) }) : tx("screens:logger.index.restingFor")),
        ])}
      </Text>
      <View ref={fieldsRow} collapsable={false} onLayout={(e) => setFieldsY(e.nativeEvent.layout.y)} style={{ flexDirection: "row", gap: STEPPER.rowGap }}>
        {labels.weight ? (
          <Stepper share={STEPPER.weightShare} onSize={setWeightSize} owner={`${s.id}:weight`} label={labels.weight} value={shownWeight} saved={liftWeightValue(s.weightKg, unit)} step={wStep} decimals={liftDecimals(unit)} max={liftWeightValue(SET_MAX_KG, unit)} placeholder={e.pickWeight && s.weightKg <= 0 ? tx("screens:logger.index.pick") : undefined} onChange={typeWeight} onStep={stepWeight} onHold={holdWeight} current={weightNow} onRestore={restoreWeight} onRefuse={(why, figure, held, off) => refuse(why, unit, figure, held, liftWeightValue(SET_MAX_KG, unit), off)} onEdited={fieldEdited} onMoved={dropNote} chain={field(0)} />
        ) : labels.bodyweight ? (
          <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: c.surface2, borderRadius: radius.inner, padding: space.md }}>
            <Text variant="caption" tone="muted">{tx("screens:logger.index.load")}</Text>
            <Text variant="bodyStrong">{labels.bodyweight}</Text>
          </View>
        ) : null}
        <Stepper share={labels.weight ? STEPPER.repsShare : 1} maxSize={labels.weight ? weightSize : undefined} owner={`${s.id}:reps`} label={labels.reps} value={s.reps} saved={s.reps} step={rStep} decimals={0} max={SET_MAX_REPS} current={repsNow} onChange={(v) => apply((x) => updateSet(x, s.id, { reps: Math.round(v) }))} onRefuse={(why, figure, held, off) => refuse(why, count, figure, held, SET_MAX_REPS, off)} onEdited={fieldEdited} onMoved={dropNote} chain={field(labels.weight ? 1 : 0)} />
      </View>
      {/* A barbell lift keeps the plate line's place on every set, the warm-up and an unpicked weight included, at the
          height of its longest plate line (hidden from screen readers), so Start set and the tick sit at the same height
          from set to set at any text size. With no plate line on any set yet, one empty line. Other exercises have no
          line at all, so they are no taller. */}
      {barbell && tallestPlates ? (
        // The slot is as tall as the longest plate line among this exercise's sets at the member's text size: that line
        // is laid out unseen (and unheard) in the flow, and this set's own line, if it has one, is drawn over it.
        <View>
          <Text variant="caption" align="center" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ opacity: 0 }}>{tallestPlates}</Text>
          {plateLine ? (
            <Text variant="caption" tone="muted" align="center" style={{ position: "absolute", top: 0, start: 0, end: 0 }}>{plateLine}</Text>
          ) : null}
        </View>
      ) : barbell ? (
        <Text variant="caption" align="center" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{" "}</Text>
      ) : null}
      <SpokenCue cue={noteCue} />
      {/* Start set and Done are one button in one place: Done takes Start set's place, and the set's clock
          takes the tick's place beside it, so nothing under the finger moves between the two taps, and the set rows
          below stay where they were. The press reads the set
          as it is now (pressStartOrDone in core), so a tap on Done that lands before the screen redraws is still Done,
          never the set row that used to sit where Done appears. For half a second after Start set the same button
          ignores presses (DONE_GUARD_MS), so a double tap never finishes the set; it looks the same throughout. */}
      <View ref={bounds?.startRow} collapsable={false} style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Button
            label={active ? tx("screens:logger.index.done") : startButtonLabel(e.exerciseId)}
            icon={active ? <Check size={18} color={c.onAccent} /> : <Play size={18} color={c.onAccent} />}
            onPress={() => {
              const live = getLive();
              if (!live) return;
              const press = pressStartOrDone(live, s.id, Date.now());
              // A press swallowed by the half-second guard after Start set: the lightest tick, so it does not feel
              // dead, and nothing else (the set runs on; nothing on screen changes). Off with the member's haptics.
              if (press === "ignore") return void haptic.selection();
              if (press === "done") return tick(live, s.id);
              haptic.tap();
              apply((x) => startSet(x, s.id, Date.now()));
            }}
          />
        </View>
        {active ? (
          // The set's clock takes the tick's place beside Done, never a line of its own under it: the row keeps its
          // height (the clock never grows past the button: SET_CLOCK_MAX_SCALE), so the set rows below do not move
          // when a set starts. Even digits, so Done's edge does not shift as it counts.
          <Text variant="title" maxFontSizeMultiplier={SET_CLOCK_MAX_SCALE} style={{ minWidth: 56, fontVariant: ["tabular-nums"] }} align="center" accessibilityRole="timer" accessibilityLabel={setTimerLabel(e.exerciseId, restDurationWords(activeSetElapsedSec(w, now)))}>{formatClock(activeSetElapsedSec(w, now))}</Text>
        ) : (
          <Pressable
            onPress={() => tick(w, s.id)}
            accessibilityRole="button"
            accessibilityLabel={completeWithoutTimingLabel(e.exerciseId)}
            style={({ pressed }) => ({ width: 56, minHeight: touch, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: c.surface2, opacity: pressed ? 0.75 : 1 })}
          >
            <Check size={22} color={c.text} />
          </Pressable>
        )}
      </View>
      {/* The note takes no layout space and lets every tap through: nothing in the flow changes height or moves when it
          comes or goes, on any set at any text size, so the tick is never pushed. It never covers the fields, the plate
          line, Start set, the tick or the clock. Where it goes is measured when it shows (notePlace in core): above the
          fields, over the set's label and the exercise heading, so it covers no set row and never the row being typed
          in; under the buttons, over the top of the set list, when above would not show it whole (what can be seen
          starts under the Focus view and List view row, and ends at the keyboard and its floating Return key, or at
          the rest bar). When the whole note fits in neither, it shows its first sentence alone, the one with the
          figure (“Kept 1,000 reps.”). Nothing scrolls or moves for it. It is placed again when the layout, the
          keyboard or the rest bar changes while it shows. Under the fields the gap is shorter than one line, so a
          note there would hide Start set. It wraps at the member's own text size; it is spoken once, whole, by
          SpokenCue, and read whole by a screen reader. It has its own shape, the set rows' corners and outline, so it
          reads as a message laid over the screen. */}
      {note ? (
        <View
          pointerEvents="none"
          style={[
            { position: "absolute", paddingVertical: form === "whole" ? space.sm : space.xs, paddingHorizontal: space.sm, borderRadius: radius.inner, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border, backgroundColor: c.surface, opacity: place ? 1 : 0 },
            // Above, it spans the set's label line edge to edge, so no letter of the label shows beside it.
            place === "above" ? { start: 0, end: 0, bottom: boxHeight - fieldsY + NOTE_GAP } : { start: space.xs, end: space.xs, top: "100%", marginTop: NOTE_GAP },
          ]}
        >
          <Text variant="caption" tone="muted" align="center" accessibilityLabel={note}>{form === "limit" && noteLimit ? noteLimit : form === "figure" && noteShort ? noteShort : note}</Text>
          {/* The whole note and its shorter forms laid out unseen and unheard at one width (the narrower, below), to
              measure each one's height (notePlace in core). */}
          {([["whole", note], ["limit", noteLimit], ["figure", noteShort ?? note]] as const).map(([key, text]) => text === null ? null : (
            <Text
              key={key}
              variant="caption"
              align="center"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              onLayout={(e) => {
                noteSizes.current = { ...noteSizes.current, [key]: e.nativeEvent.layout.height };
                void placeNote();
              }}
              style={{ position: "absolute", opacity: 0, top: 0, start: place === "above" ? space.sm + space.xs : space.sm, end: place === "above" ? space.sm + space.xs : space.sm }}
            >
              {text}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/**
 * One number of a set. `saved` is the value as the set rows show it (liftWeightValue in core for a weight); + and −
 * step from the exact `value`. `owner` names the set and field the typed text belongs to; `max` is the most a set holds.
 * The rules (typed-field.ts in core): while focused, every render gives the field exactly the text it last reported
 * (held in a ref, so a render the live workout forces never carries an older text), and the
 * app never reads or sets the cursor (selectTextOnFocus is the platform's own). Each report saves what its text saves
 * (savedFrom), at once, so the tick, Start set, + and −, Finish, Back or the app going away always find the latest
 * typing; an empty field puts back the figure held when the field was last tapped (`onRestore` for the exact stored
 * value, `onHold` to note it), read through `current` from the live workout, and refused text keeps a figure typed
 * over it that stood for a second, or else that held figure (refusedKeeps). The app sets the text itself only for the saved value, after + or −, and on blur.
 */
function Stepper({ owner, label, value, saved, step, decimals, max, placeholder, onChange, onStep, onHold, current, onRestore, onRefuse, onEdited, onMoved, chain, share = 1, maxSize, onSize }: { owner: string; label: string; value: number; saved: number; step: number; decimals: number; max: number; placeholder?: string | undefined; onChange: (v: number) => void; current: () => number; onStep?: (dir: -1 | 1) => number; onHold?: () => void; onRestore?: () => void; onRefuse?: (why: Refused, figure: number | null, held: number, off: () => boolean) => void; onEdited?: () => void; onMoved?: () => void; chain?: Chained; share?: number; maxSize?: number | undefined; onSize?: (size: number) => void }) {
  const c = useColours();
  // The text the field last reported, while it is being typed into (null: it shows the saved value). A ref, written
  // before anything else in the handler, so any render at any moment (the live workout's own, a parent's, a timer's)
  // hands the field the latest text and never an older one. The counter only asks for a render.
  const typed = useRef<Typed | null>(null);
  const [, rendered] = useState(0);
  const editing = useRef(false);
  const keep = (next: Typed | null) => {
    typed.current = next;
    rendered((n) => n + 1);
  };
  // The figure the set held when the field was last tapped: taken from the live workout (`current`) on every focus and
  // every touch, and moved by + and −. Text that saves nothing goes back to it (report in core).
  const held = useRef(saved);
  // An empty weight shows the placeholder, never a made-up number.
  const savedText = placeholder ? "" : String(saved);
  const shown = fieldValue(typed.current, owner, savedText);
  // Quick taps from one field to another (iOS): a tap's late request for focus is dropped, so it never pulls the
  // keyboard back to a field the member has left (guardPressFocus, press-focus.ts in core). `requestSent`: a request
  // of this field's own went out, which selects its figure; otherwise onFocus selects it.
  const input = useRef<NumberFieldRef | null>(null);
  const pending = useRef<PendingPress | null>(null);
  const requestSent = useRef(false);
  // How the typing since that tap began: over the figure, or beside it (typingFrom, afterKey in core).
  const from = useRef<TypingFrom>(typingFrom(savedText));
  const hold = (figure: number, text: string) => {
    held.current = figure;
    from.current = typingFrom(text);
    onHold?.();
  };
  const type = (raw: string) => {
    typed.current = { owner, text: raw };
    // The key's time goes to core with the text: a figure typed over the old one counts once it has stood (afterKey).
    // A monotonic clock, so a change to the phone's time between two keys never makes a passed figure look settled.
    from.current = afterKey(from.current, raw, performance.now(), decimals, max);
    // Refused text keeps a figure typed over the old one that stood, or else the held figure (refusedKeeps in core).
    const next = report(owner, raw, decimals, max, held.current, refusedKeeps(from.current, held.current));
    keep(next.typed);
    if (next.restored && onRestore) onRestore();
    else onChange(next.commit);
    // The note ends with what the set now holds, and whether it was kept or saved (noteFigure, noteHeld, refusedText
    // in core). `stillOff` lets it stay past its time while this field still shows text the set does not hold
    // (noteStays). It only reads the field's text and the set; it never sets either.
    if (next.why) onRefuse?.(next.why, noteFigure(next, held.current, !!placeholder), noteHeld(next, held.current), stillOff);
    else onEdited?.();
  };
  const stillOff = () => noteStays({ text: editing.current && typed.current?.owner === owner ? typed.current.text : null, decimals, max, holds: current() });
  // An iOS field does not grow with its text. The row gives the weight room for 5 characters at 24 pt (STEPPER in
  // fit-digits.ts); only a longer number gets a smaller size, so it still shows in full.
  const [room, setRoom] = useState(0);
  const { fontScale } = useWindowDimensions();
  const fitted = fitDigitsSize(shown || placeholder || "", room, 24, fontScale, 1.5);
  const fontSize = maxSize === undefined ? fitted : Math.min(fitted, maxSize);
  useEffect(() => { onSize?.(fontSize); }, [fontSize, onSize]);
  const btn = (dir: -1 | 1) => (
    <Pressable
      onPress={() => {
        haptic.selection();
        // A weight steps the figure it shows and gives back what the set now shows (stepWeightKg); reps step here.
        const next = onStep ? steppedTo(owner, onStep(dir), decimals) : stepBy(owner, value, dir, step, max, decimals);
        // While typing, the field shows the new number, at its precision; otherwise the set.
        keep(editing.current ? next.typed : null);
        if (!onStep) onChange(next.commit);
        // The member's own change: text that saves nothing now goes back to this.
        hold(next.commit, next.typed.text);
        // A note about the figure before this one would now be out of date.
        onMoved?.();
      }}
      accessibilityRole="button"
      accessibilityLabel={(dir < 0 ? tx("screens:logger.index.byDecrease", { label, step }) : tx("screens:logger.index.byIncrease", { label, step }))}
      // 32 pt drawn, 44 pt to touch.
      hitSlop={STEPPER.hitSlop}
      style={({ pressed }) => ({ width: STEPPER.button, height: STEPPER.button, borderRadius: STEPPER.button / 2, alignItems: "center", justifyContent: "center", backgroundColor: c.surface, opacity: pressed ? 0.7 : 1 })}
    >
      {dir < 0 ? <Minus size={18} color={c.text} /> : <Plus size={18} color={c.text} />}
    </Pressable>
  );
  return (
    <View style={{ flex: share, backgroundColor: c.surface2, borderRadius: radius.inner, paddingVertical: STEPPER.padY, gap: space.xs, alignItems: "center" }}>
      {/* Grows with the text size as far as the number below it does (1.5x), so it is never the larger of the two. */}
      <Text variant="caption" tone="muted" maxFontSizeMultiplier={1.5} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{label}</Text>
      {/* Android drops touches outside a parent: the row holds the buttons' whole 44 pt touch area (and its side padding most of it across). */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: STEPPER.gap, alignSelf: "stretch", justifyContent: "center", minHeight: STEPPER.rowMinHeight, paddingHorizontal: STEPPER.padX }}>
        {btn(-1)}
        <TextInput
          value={shown}
          onChangeText={type}
          // Selecting the number on focus is the platform's own (selectTextOnFocus), sent with the tap's request for focus.
          // A focus with no request of its own (a tap the app never saw, or a late request dropped) is selected by the
          // app against the text it last heard, which the phone ignores once the member has typed (press-focus.ts in core).
          onFocus={() => { editing.current = true; hold(current(), shown); if (Platform.OS === "ios" && selectOnFocus(requestSent.current)) input.current?.setSelection(0, shown.length); requestSent.current = false; }}
          onBlur={() => { requestSent.current = false; }}
          // A touch on the field takes the held figure again: a platform may move the cursor in a field it never reported
          // losing (Android), and the member means the figure the set had when they tapped. When the tap ended decides
          // whether its request for focus is sent (sendsPressFocus in core): React Native calls onPress just before it.
          onPressIn={() => hold(current(), shown)}
          onPress={(e) => { pending.current = { releasedAt: e.nativeEvent.timestamp }; }}
          // Already saved key by key: leaving the field shows the saved figure (“110.” shows as 110, 110.25 lb as 110.2).
          onEndEditing={() => { editing.current = false; keep(null); onEdited?.(); }}
          keyboardType={decimals > 0 ? "decimal-pad" : "number-pad"}
          returnKeyType="done"
          {...chain}
          ref={(node: NumberFieldRef | null) => {
            chain?.ref(node);
            input.current = node;
            if (node) guardPressFocus(node, pending, requestSent);
          }}
          selectTextOnFocus
          placeholder={placeholder}
          placeholderTextColor={c.textMuted}
          accessibilityLabel={placeholder ? tx("screens:logger.index.notPickedYet", { label }) : label}
          maxFontSizeMultiplier={1.5}
          onLayout={(e) => setRoom(e.nativeEvent.layout.width)}
          // The room between − and +, whatever the number: the buttons stay where they are.
          // One height whatever the font size fitted to the figure (stepperFieldHeight), so the row never changes height.
          style={{ flex: 1, minWidth: 0, height: stepperFieldHeight(fontScale), textAlign: "center", textAlignVertical: "center", fontFamily: "Geist_700Bold", fontSize, color: c.text, paddingVertical: STEPPER.inputPadY, paddingHorizontal: 0 }}
        />
        {btn(1)}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- Quick taps between number fields

type NumberFieldRef = ComponentRef<typeof TextInput>;
/** A tap on a field whose request for focus is on its way: when the phone says the tap ended. */
type PendingPress = { releasedAt: number };
const guarded = new WeakSet<object>();

/**
 * On iOS a tapped field takes the keyboard at once, and React Native's TextInput then asks for focus from JavaScript as
 * the tap ends, the request that selects the figure. Handled late (JavaScript busy as the keyboard comes up), that
 * request pulled the keyboard back from the field the member had tapped next, and the next digit landed in the first.
 * This wraps the field's own focus request once: a tap's request is sent only when it is handled within a moment of the
 * tap, and a late one is dropped (sendsPressFocus in core). The tap has focused the field natively already, and the
 * field selects its figure as it gains focus (selectOnFocus). Return (the field chain) and any other request go
 * straight through. Android focuses a field only on request, so it is left as it is.
 */
function guardPressFocus(node: NumberFieldRef, pending: RefObject<PendingPress | null>, sent: RefObject<boolean>) {
  if (Platform.OS !== "ios" || guarded.has(node)) return;
  guarded.add(node);
  const request = node.focus.bind(node);
  node.focus = () => {
    const press = pending.current;
    pending.current = null;
    if (!sendsPressFocus(press, performance.now())) return;
    sent.current = true;
    request();
  };
}

/**
 * The most the set's clock beside Done grows with the text size: its 36 pt line at 1.4 times is 50 pt, inside the
 * button's 52 pt (which only grows), so the row is the button's height whether the set is running or not.
 */
const SET_CLOCK_MAX_SCALE = 1.4;

/** A set row's height: the 36 pt tick with space.sm above and below. Never under the 48 pt touch target. */
const SET_ROW_MIN = 36 + 2 * space.sm;

function SetRow({ w, e, s, index, now }: { w: LiveWorkout; e: LiveExercise; s: LiveSet; index: number; now: number }) {
  const unit = useUnits().weight;
  const c = useColours();
  const isFocus = focused(w).set?.id === s.id;
  const active = w.activeSetId === s.id;
  const warm = s.setType === "warmup";
  const secs = s.startedAt !== undefined && s.completedAt !== undefined ? Math.round((s.completedAt - s.startedAt) / 1000) : null;
  const label = setLabel(e, index);
  // In List view the open set's row holds Start and the tick: it is what the rest bar's move keeps clear (useRestBarMove).
  const bounds = useContext(LoggerScroll);
  const startRow = w.view === "list" && isFocus && !s.done ? bounds?.startRow : undefined;
  // Only the text opens the set. Start and the tick are its siblings, not inside it: an accessible element hides its
  // children from VoiceOver, Switch Control and Full Keyboard Access, so nested buttons could not be reached (A-022).
  // The text button carries the row's height, SET_ROW_MIN (the 36 pt tick with 8 pt above and below, as before): it is
  // the button, so it gets the full 52 pt itself, and the row stretches to it (plus its 1 pt border).
  return (
    <View ref={startRow} collapsable={false} style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingEnd: space.md, borderRadius: radius.inner, backgroundColor: isFocus ? c.accentSoft : s.done ? c.surface2 : "transparent", borderWidth: isFocus ? 0 : 1, borderColor: c.border }}>
      <Pressable
        ref={(node) => {
          if (node) setRows.set(s.id, node);
          else setRows.delete(s.id);
        }}
        onPress={() => apply((x) => setView(focusSet(x, s.id), "focus"))}
        onLongPress={() => setOptions(e, s)}
        accessibilityRole="button"
        accessibilityLabel={tx(s.done ? "screens:logger.index.setSpokenDone" : "screens:logger.index.setSpoken", { set: liveSetName(e.exerciseId, s.setType, Number(label) || 1, e.sets.filter((x) => x.setType !== "warmup").length), detail: setText(s, e.exerciseId, e.name, unit) })}
        accessibilityHint={tx("screens:logger.index.opensTheSetLongPress")}
        style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: SET_ROW_MIN, alignSelf: "stretch", flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.sm, paddingStart: space.md, opacity: pressed ? 0.75 : 1 })}
      >
        <Text variant="label" style={{ width: 22, textAlign: "center", color: warm ? c.warn : c.textMuted }}>{label}</Text>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="bodyStrong" style={{ opacity: s.done ? 0.75 : 1 }}>{e.pickWeight && s.weightKg <= 0 && !s.done ? tx("screens:logger.index.pickAWeight", { targetText: targetText(String(s.reps), e.exerciseId, e.name) }) : setText(s, e.exerciseId, e.name, unit)}</Text>
          {warm ? <Text variant="caption" tone="muted">{tx("screens:logger.index.warmUpNotCounted")}</Text> : null}
          {secs !== null ? <Text variant="caption" tone="muted">{setTimeCaption(e.exerciseId, formatClock(secs), s.restSeconds !== undefined ? formatClock(s.restSeconds) : undefined)}</Text> : null}
          {/* Where the set's own clock already shows beside Done (Focus view, this set open), the row adds no line of
              its own, so the rows below do not move down when the set starts. In List view it is the only clock. */}
          {active && !(w.view === "focus" && isFocus) ? <Text variant="caption" tone="accent">{tx("screens:logger.index.inProgress", { clock: formatClock(activeSetElapsedSec(w, now)) })}</Text> : null}
        </View>
      </Pressable>
      {w.view === "list" && isFocus && !s.done && !active ? (
        <Pressable onPress={() => { haptic.tap(); apply((x) => startSet(x, s.id, Date.now())); }} accessibilityRole="button" accessibilityLabel={startLabel(e, index)} hitSlop={6} style={({ pressed }) => ({ paddingHorizontal: space.md, minHeight: 36, borderRadius: radius.pill, backgroundColor: c.accent, justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
          <Text variant="label" style={{ color: fixed.white }}>{tx("screens:logger.index.start")}</Text>
        </Pressable>
      ) : null}
      <Pressable
        onPress={() => (tickPress(s.done) === "complete" ? tick(w, s.id) : apply((x) => tickSet(x, s.id, Date.now())))}
        {...checkboxRole(s.done)}
        accessibilityLabel={tickLabel(e, index, s.done)}
        hitSlop={8}
        style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: s.done ? c.accent : "transparent", borderWidth: s.done ? 0 : 2, borderColor: c.borderStrong }}
      >
        {s.done ? <Check size={18} color={fixed.white} /> : null}
      </Pressable>
    </View>
  );
}

// ---------------------------------------------------------------- List view

function ExerciseBlock({ w, e, now }: { w: LiveWorkout; e: LiveExercise; now: number }) {
  const c = useColours();
  return (
    <Card style={{ gap: space.sm }}>
      <ExerciseHeader w={w} e={e} />
      <ListItems>
        {e.sets.map((s, i) => (
          <ListItem key={s.id}>
            <SetRow w={w} e={e} s={s} index={i} now={now} />
          </ListItem>
        ))}
      </ListItems>
      <Pressable onPress={() => apply((x) => addSet(x, e.key))} accessibilityRole="button" accessibilityLabel={addSetButton(e.exerciseId, e.name).spoken} style={{ flexDirection: "row", alignItems: "center", gap: space.xs, alignSelf: "flex-start", minHeight: 44, paddingEnd: space.md }}>
        <Plus size={16} color={c.accentText} />
        <Text variant="label" tone="accent">{addSetButton(e.exerciseId, e.name).label}</Text>
      </Pressable>
    </Card>
  );
}

// ---------------------------------------------------------------- Rest

function RestBar({ w, now, onHeight, ref }: { w: LiveWorkout; now: number; onHeight: (h: number) => void; ref?: Ref<ComponentRef<typeof View>> }) {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const left = restRemainingSec(w, now);
  const total = w.rest?.totalSec ?? 1;
  const pct = Math.max(0, Math.min(1, left / total));
  const chip = (label: string, a11y: string, onPress: () => void) => (
    <Pressable key={a11y} onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y} style={({ pressed }) => ({ minHeight: touch, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: DARK.surface, justifyContent: "center", opacity: pressed ? 0.75 : 1 })}>
      <Text variant="label" style={{ color: DARK.text }}>{label}</Text>
    </Pressable>
  );
  return (
    <View ref={ref} collapsable={false} onLayout={(e) => onHeight(e.nativeEvent.layout.height + space.md)} style={{ position: "absolute", left: space.md, right: space.md, bottom: Math.max(insets.bottom, space.md), backgroundColor: DARK.bg, borderRadius: radius.card, padding: space.md, gap: space.sm }}>
      <View style={{ height: 4, borderRadius: 2, backgroundColor: DARK.surface, overflow: "hidden" }}>
        <View style={{ width: `${pct * 100}%`, height: 4, backgroundColor: c.core.performance }} />
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, flexWrap: "wrap" }}>
        <View style={{ flex: 1, minWidth: 90 }}>
          <Text variant="caption" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ color: DARK.muted }}>{tx("screens:logger.index.rest2")}</Text>
          <Text variant="title" style={{ color: DARK.text, fontVariant: ["tabular-nums"] }} accessibilityRole="timer" accessibilityLabel={restClockLabel(left)}>{formatClock(left)}</Text>
        </View>
        {restChips().map((r) => chip(r.label, r.spoken, () => apply((x) => adjustRest(x, r.deltaSec, Date.now()))))}
        {chip(tx("screens:logger.index.skip"), tx("screens:logger.index.skipRest"), () => apply((x) => skipRest(x, Date.now())))}
      </View>
    </View>
  );
}

/**
 * Speaks the rest timer's moments for screen readers: start, -15 s / +15 s, Skip, 10 seconds and the end (the rules are
 * in core, rest-announcements.ts). Kept mounted for the whole workout, so the end is heard after the bar has gone.
 * Only while the logger is open: a rest that ends with the app in the background has the rest notification.
 */
function RestCues({ w, now }: { w: LiveWorkout; now: number }) {
  const prev = useRef<RestSnapshot | null>(null);
  const pending = useRef<PendingCue | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const screenReader = useScreenReader();
  const reader = useRef(screenReader);
  reader.current = screenReader;
  const [cue, setCue] = useState<Cue | null>(null);

  const say = useCallback((c: RestCue) => {
    // The rest bar has just gone: move focus to the next set first, so the member is not dropped at the top of the
    // screen, then speak (queued after the row is read).
    const target = focusAfterCue(c, { screenReader: reader.current, typing: TextInput.State.currentlyFocusedInput() != null });
    const node = target ? setRows.get(target) : undefined;
    if (node) AccessibilityInfo.sendAccessibilityEvent(node, "focus");
    setCue((old) => ({ text: c.text, id: (old?.id ?? 0) + 1 }));
  }, []);

  useEffect(() => {
    const cur = restSnapshot(w, Date.now());
    const next = restCue(prev.current, cur);
    prev.current = cur;
    // The rest has gone with no cue of its own (Start set, an untick): a waiting “left” line goes with it.
    pending.current = keepPending(pending.current, cur);
    if (!pending.current && timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (!next) return;
    const step = scheduleCue(pending.current, next, Date.now());
    pending.current = step.pending;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (step.say) say(step.say);
    if (step.pending) {
      timer.current = setTimeout(() => {
        const due = settleCue(pending.current, Date.now());
        pending.current = due.pending;
        if (due.say) say(due.say);
      }, Math.max(0, step.pending.dueAt - Date.now()));
    }
  }, [w, now, say]);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  return <SpokenCue cue={cue} />;
}

/** Each set row's view, by set id, so focus can move to the next set when the rest ends. */
const setRows = new Map<string, ComponentRef<typeof View>>();

// ---------------------------------------------------------------- Finish

const FEELINGS: Array<{ value: SessionFeeling; label: string }> = [
  { value: "easy", get label() { return tx("screens:logger.index.easy"); } },
  { value: "right", get label() { return tx("screens:logger.index.aboutRight"); } },
  { value: "hard", get label() { return tx("screens:logger.index.hard"); } },
];

function FinishSummary({ f }: { f: Finished }) {
  const offersPost = useOffersPostToSquad();
  const units = useUnits();
  const c = useColours();
  const insets = useSafeAreaInsets();
  const { feel } = useTrainActions();
  const { entry, summary } = f;
  // Summaries saved before credit existed work it out from the entry.
  const credit = summary.credit ?? workoutCredit(entry.plannedSets, workingSetsDone(entry.exercises));
  const saveState = finishSaveState(f);
  const line = performanceLine(credit, saveState);
  // Sets as History counts them (a block of minutes is not a set). Wording only: credit is untouched.
  const setsValue = finishSetsValue(entry, { done: summary.sets, planned: credit.planned, plannedBlocks: summary.plannedBlocks });
  const xp = useCountUp(f.xpEarned);
  useSummaryPlays(f.xpEarned !== null);
  const leave = (to: "/" | "/train") => {
    router.dismissAll();
    router.navigate(to);
    // Cleared once the summary has gone, so it never flashes empty on the way out.
    setTimeout(clearFinished, 400);
  };
  const share = () => router.push({ pathname: "/share/[id]", params: { id: entry.id } });
  const stat = (label: string, value: string, accent = false, spoken?: string) => (
    // One element each, so a stat is read as a pair and not across the row (“Duration, Sets, 3 min, 1”).
    <View accessible accessibilityLabel={spoken ?? tx("screens:logger.index.statSpoken", { label, value })} style={{ flexGrow: 1, flexBasis: "40%", backgroundColor: DARK.surface, borderRadius: radius.inner, padding: space.md, gap: 2 }}>
      <Text variant="caption" style={{ color: DARK.muted }}>{label}</Text>
      {/* One line that shrinks to fit, so a tile keeps its height as “Saving” becomes “+60 XP”, at every text size. */}
      <Text variant="title" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: accent ? DARK.accent : DARK.text }}>{value}</Text>
    </View>
  );
  return (
    <ScrollView style={{ flex: 1, backgroundColor: DARK.bg }} contentContainerStyle={{ padding: space.xl, paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl, gap: space.xl }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <PerformanceRing closes={credit.closes} share={credit.share} label={line.title} />
        <View style={{ flex: 1 }}>
          {/* The ring says this already. */}
          <Text variant="label" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ color: credit.closes ? DARK.accent : DARK.text }}>{line.title}</Text>
          <Text variant="caption" style={{ color: DARK.muted }}>{credit.closes ? (summary.autoFinished ? tx("screens:logger.index.finishedAtYourLastSet") : line.detail) : line.detail}</Text>
        </View>
      </View>
      <Text variant="display" accessibilityRole="header" style={{ color: DARK.text }}>{tx("screens:logger.index.done2", { title: entry.title })}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>
        {stat(tx("screens:logger.index.duration"), tx("screens:logger.index.min", { durationMin: summary.durationMin }))}
        {setsValue !== null ? stat(tx("screens:logger.index.sets"), setsValue) : null}
        {summary.volumeKg > 0 && stat(tx("screens:logger.index.volume"), formatTonnage(summary.volumeKg, units.weight))}
        {stat(tx("screens:logger.index.xpEarned"), saveState === "notSaved" ? tx("screens:logger.index.notSaved") : saveState === "saving" ? tx("screens:logger.index.saving") : xp === null ? tx("screens:logger.index.syncing") : tx("screens:logger.index.xp", { xp }), true, f.xpEarned === null ? undefined : tx("screens:logger.index.xpEarned2", { xpEarned: f.xpEarned }))}
      </View>
      {summary.warmups > 0 ? <Text variant="caption" style={{ color: DARK.muted }}>{tx("screens:logger.index.warmUpsNotCounted", { count: summary.warmups })}</Text> : null}

      {summary.prs.length > 0 ? (
        <View style={{ backgroundColor: immersive.accentGround, borderRadius: radius.card, padding: space.lg, gap: space.xs }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <Trophy size={18} color={immersive.accentSoft} />
            <Text variant="label" accessibilityRole="header" style={{ color: immersive.accentSoft }}>{tx("screens:logger.index.newPersonalBest")}</Text>
          </View>
          {summary.prs.map((p) => prOnScreen(p, units.weight)).map((p) => <Text key={p} variant="bodyStrong" style={{ color: DARK.text }}>{p}</Text>)}
        </View>
      ) : null}

      <View style={{ backgroundColor: DARK.surface, borderRadius: radius.card, padding: space.lg, gap: space.md }}>
        <Text variant="heading" style={{ color: DARK.text }}>{tx("screens:logger.index.howDidThatFeel")}</Text>
        {f.feeling ? (
          <Text style={{ color: DARK.muted }}>{tx("screens:logger.index.thanksYourNextSessionWill")}</Text>
        ) : (
          <View style={{ flexDirection: "row", gap: space.sm, flexWrap: "wrap" }}>
            {FEELINGS.map((o) => (
              <Pressable
                key={o.value}
                onPress={() => { haptic.tap(); feel(entry, o.value); updateFinished((x) => ({ ...x, feeling: o.value })); }}
                accessibilityRole="button"
                style={({ pressed }) => ({ flexGrow: 1, minHeight: touch, paddingHorizontal: space.md, borderRadius: radius.pill, borderWidth: 1, borderColor: immersive.hairlineStrong, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.75 : 1 })}
              >
                <Text variant="bodyStrong" style={{ color: DARK.text }}>{o.label}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      <View style={{ gap: space.md }}>
        {summary.volumeKg > 0 || entry.cardio ? <Text style={{ color: DARK.muted }}>{describeComparison(entry, units).text}</Text> : null}
        <Button label={tx("screens:logger.index.shareWorkout")} icon={<Share2 size={18} color={c.onAccent} />} onPress={share} />
        {offersPost ? (
          <Pressable onPress={() => router.push({ pathname: "/squad/new-post", params: { workoutId: entry.id } })} accessibilityRole="button" style={({ pressed }) => ({ minHeight: touch, borderRadius: radius.pill, borderWidth: 1, borderColor: immersive.hairlineStrong, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
            <Text variant="bodyStrong" style={{ color: DARK.text }}>{tx("screens:logger.index.postToSquad")}</Text>
          </Pressable>
        ) : null}
        <Pressable onPress={() => router.push({ pathname: "/templates/save", params: { workoutId: entry.id } })} accessibilityRole="button" style={({ pressed }) => ({ minHeight: touch, borderRadius: radius.pill, borderWidth: 1, borderColor: immersive.hairlineStrong, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
          <Text variant="bodyStrong" style={{ color: DARK.text }}>{tx("screens:logger.index.saveAsTemplate")}</Text>
        </Pressable>
        <Pressable onPress={() => leave("/")} accessibilityRole="button" style={({ pressed }) => ({ minHeight: touch, borderRadius: radius.pill, backgroundColor: fixed.white, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
          <Text variant="bodyStrong" style={{ color: fixed.black }}>{tx("screens:logger.index.backToToday")}</Text>
        </Pressable>
        <Pressable onPress={() => leave("/train")} accessibilityRole="button" style={({ pressed }) => ({ minHeight: touch, borderRadius: radius.pill, borderWidth: 1, borderColor: immersive.hairlineStrong, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
          <Text variant="bodyStrong" style={{ color: DARK.text }}>{tx("screens:logger.index.viewTraining")}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
