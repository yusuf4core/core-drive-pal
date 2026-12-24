import { t as tx } from "@/lib/i18n";
import { averagePace, currentPace, distanceUnitFor, formatGpsDistance, formatGpsPace, GPS_KINDS, GPS_STATUS_TEXT, gpsKind, gpsMusicSession, movingSec, paceUnit, runStats, runSummaryTitle, splitRows, type GpsKind, type GpsRun } from "@4core/core/gps-run";
import { runLinkAction } from "@4core/core/outside-app";
import { runLinkToken } from "@/lib/outside-app";
import { sessionTypeFor } from "@4core/core/music";
import { cuesForKind } from "@4core/core/run-cues";
import { runFigureSizes, runFiguresRoom, runNotesHeight, runStatusLine, RUN_FIXED, RUN_START, RUN_NOTE, RUN_PANEL_GAP, spokenRunDistance, spokenRunPace, spokenRunTime, type RunGiveWay } from "@4core/core/run-figures";
import { formatDuration } from "@4core/core/tracking";
import { entryCredit, finishSaveState, performanceLine } from "@4core/core/workout-credit";
import { randomUUID } from "expo-crypto";
import * as Linking from "expo-linking";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { MapPin, Pause, Play, Share2, Square, Trophy, Volume2, VolumeX } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Alert, Pressable, ScrollView, Switch, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PerformanceRing, useCountUp, useSummaryPlays } from "@/components/celebrate/FinishMoments";
import { MusicButton, MusicPanel } from "@/components/music/MusicPlayer";
import { RouteMap } from "@/components/run/RouteMap";
import { RouteGuide, SuggestRouteEntry, type GuideShape } from "@/components/routes/SuggestRoute";
import { runGiveWayWithGuide } from "@4core/core/run-figures";
import { useActivePlan, useProfile } from "@/data/queries";
import { useFinishRun } from "@/data/run";
import { useOffersPostToSquad } from "@/data/squad";
import { useAuth } from "@/lib/auth";
import { askLocation, beginGpsSession, clearRunFinished, locationAccess, pauseGpsSession, repostRun, resumeGpsSession, tickRun, useGpsSession, type LocationAccess, type RunFinished } from "@/lib/gps-recorder";
import { offerOutsideAlerts } from "@/lib/outside-alerts";
import { haptic } from "@/lib/haptics";
import { useMusic } from "@/lib/music";
import { useUnits } from "@/lib/prefs";
import { setRunCues, useRunCues } from "@/lib/run-cues";
import { TogetherStrip } from "@/components/together/TogetherStrip";
import { RUN_KIND_TEXT, runKindsFitOneRow } from "@/lib/label-rows";
import { useBoldText } from "@/ui/system-settings";
import { fixed, immersive, KeyboardScroll, switchColours, touch, radius, space, textGap, useColours, Text, type KeyboardScrollRef } from "@/ui";

const DARK = { bg: immersive.bg, surface: immersive.surface, text: immersive.text, muted: immersive.muted, accent: immersive.accent, line: immersive.hairlineStrong };

/** Record a run, walk or ride with GPS: the start, the live screen and the finish summary. */
export default function RunScreen() {
  const { ready, run, finished } = useGpsSession();
  // Set once the session is ending (Finish, or the summary): the start screen must not flash while this one closes.
  // A start that fails leaves it unset, so Start comes back with its message.
  const leaving = useRef(false);
  if (finished) leaving.current = true;
  // Closed by a swipe instead of the buttons: the summary goes too, so the next session starts fresh.
  useEffect(() => () => clearRunFinished(), []);
  return (
    <>
      <StatusBar style="light" />
      <Stack.Screen options={{ statusBarStyle: "light" }} />
      <View style={{ flex: 1, backgroundColor: DARK.bg }}>
        {!ready ? null : run ? <Live run={run} onLeave={() => { leaving.current = true; }} /> : finished ? <Summary f={finished} /> : leaving.current ? null : <Start />}
      </View>
    </>
  );
}

function useNow(): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function Pill({ label, onPress, solid = false, icon, wide = false }: { label: string; onPress: () => void; solid?: boolean; icon?: React.ReactNode; wide?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({ minHeight: touch + 8, flexGrow: wide ? 1 : 0, paddingHorizontal: space.xl, borderRadius: radius.pill, flexDirection: "row", gap: space.sm, alignItems: "center", justifyContent: "center", backgroundColor: solid ? fixed.white : "transparent", borderWidth: solid ? 0 : 1, borderColor: DARK.line, opacity: pressed ? 0.8 : 1 })}
    >
      {icon}
      {/* Capped, so Finish and Resume side by side keep the screen's side padding at the largest text size. */}
      <Text variant="bodyStrong" maxFontSizeMultiplier={1.5} numberOfLines={1} style={{ color: solid ? fixed.black : DARK.text, flexShrink: 1 }}>{label}</Text>
    </Pressable>
  );
}

// ---------------------------------------------------------------- Start

function Start() {
  const units = useUnits();
  const c = useColours();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const bold = useBoldText();
  const uid = useAuth().session?.user.id ?? null;
  const params = useLocalSearchParams<{ dayId?: string; kind?: GpsKind }>();
  const plan = useActivePlan();
  const profile = useProfile();
  const day = plan.data?.programme.days.find((d) => d.id === params.dayId) ?? null;
  const [kind, setKind] = useState<GpsKind>(params.kind && GPS_KINDS.some((k) => k.id === params.kind) ? params.kind : /ride|bike|cycle/i.test(day?.title ?? "") ? "ride" : "run");
  const [access, setAccess] = useState<LocationAccess | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void locationAccess().then(setAccess);
  }, []);

  // A change of text size or Bold Text while the screen is open re-lays it out, and the old scroll position could leave
  // Close above the fold: back to the top, at once (no motion).
  const scroller = useRef<KeyboardScrollRef>(null);
  const laidOut = useRef(false);
  useEffect(() => {
    if (!laidOut.current) {
      laidOut.current = true;
      return;
    }
    scroller.current?.scrollTo({ y: 0, animated: false });
  }, [fontScale, bold]);

  const start = async () => {
    if (!uid) return;
    setError(null);
    setBusy(true);
    try {
      // Asked here, when the first session starts, after the reason on screen.
      const granted = access === "granted" || (access === "ask" && (await askLocation()));
      if (!granted) {
        setAccess(await locationAccess());
        return;
      }
      haptic.success();
      await beginGpsSession({ uid, id: randomUUID(), kind, unit: units.distance, dayId: day?.id ?? null, title: day?.title ?? null });
      // Android shows the session in the shade only with notifications allowed: asked now, at the first session, once.
      // Recording has already started and carries on whatever the answer.
      void offerOutsideAlerts("run", { title: tx("train:outsideApp.askRunTitle"), body: tx("train:outsideApp.askRunBody", { what: gpsKind(kind).label.toLowerCase() }) }, repostRun);
    } catch {
      setError(tx("errors:run.couldntStart"));
    } finally {
      setBusy(false);
    }
  };

  const blocked = access === "denied" || access === "off";
  const oneRow = runKindsFitOneRow(GPS_KINDS.map((k) => k.label), windowWidth - 2 * space.xl, space.sm, fontScale, bold);
  // The content scrolls and Start is pinned under it (RUN_START), so Start stays on screen at every text size, for
  // every activity. At the default size the content fits and the screen looks as it always has.
  return (
    <View style={{ flex: 1 }}>
      <KeyboardScroll ref={scroller} style={{ flex: 1 }} indicatorStyle="white" contentContainerStyle={{ flexGrow: 1, padding: space.xl, paddingTop: insets.top + space.lg, paddingBottom: 0, gap: space.xl }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: space.md }}>
          <Text variant="label" style={{ color: DARK.muted, flexShrink: 1 }}>{day ? day.title : tx("screens:run.index.recordASession")}</Text>
          <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={12}>
            <Text variant="bodyStrong" style={{ color: DARK.accent }}>{tx("screens:run.index.close")}</Text>
          </Pressable>
        </View>
        <Text variant="display" style={{ color: DARK.text }}>{gpsKind(kind).label}</Text>
        {/* One row of equal columns while every word fits whole (as always at the default size); past that, each
            choice as wide as its name, wrapping onto more rows from the start edge, so no name is ever broken into
            letters. A wrapped choice never grows: a name alone on a row (Hike at the largest size) keeps its own width
            rather than stretching into a bar that looks like a different kind of button. The row is a new view when
            the layout changes (key): switched in place, from wrapped back to one row after a text size change while
            the screen was open, the choices kept wrapping at the default size (seen on the SE). */}
        <View key={oneRow ? "one-row" : "wrapped"} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {GPS_KINDS.map((k) => (
            <Pressable
              key={k.id}
              onPress={() => { haptic.selection(); setKind(k.id); }}
              accessibilityRole="button"
              accessibilityState={{ selected: kind === k.id }}
              style={[oneRow ? { flex: 1 } : { paddingHorizontal: space.md, paddingVertical: space.xs }, { minHeight: touch, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: kind === k.id ? fixed.white : DARK.surface }]}
            >
              <Text variant={RUN_KIND_TEXT} align="center" style={{ color: kind === k.id ? fixed.black : DARK.text }}>{k.label}</Text>
            </Pressable>
          ))}
        </View>
        <SuggestRouteEntry kind={kind} />
        <View style={{ flex: 1 }} />
        <View style={{ backgroundColor: DARK.surface, borderRadius: radius.card, padding: space.lg, gap: space.sm }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <MapPin size={18} color={DARK.accent} />
            <Text variant="label" style={{ color: DARK.text, flexShrink: 1 }}>{blocked ? (access === "off" ? tx("screens:run.index.locationServicesAreOff") : tx("screens:run.index.locationIsOffFor4core")) : tx("screens:run.index.yourLocationOnlyWhileYou")}</Text>
          </View>
          <Text style={{ color: DARK.muted }}>
            {blocked
              ? tx("screens:run.index.turnItOnInSettings")
              : tx("screens:run.index.n4coreUsesItToMeasure")}
          </Text>
        </View>
        {cuesForKind(kind) ? <CuesRow /> : null}
        {error ? <Text style={{ color: immersive.error }} accessibilityRole="alert">{error}</Text> : null}
      </KeyboardScroll>
      {/* Behind the status bar, so scrolled content never runs under the clock. */}
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: "absolute", top: 0, start: 0, end: 0, height: insets.top, backgroundColor: immersive.bg }} />
      <View style={{ paddingHorizontal: space.xl, paddingTop: RUN_START.gap, paddingBottom: insets.bottom + space.xl }}>
        {blocked ? (
          <Pill label={tx("screens:run.index.openSettings")} solid onPress={() => void Linking.openSettings()} />
        ) : (
          <Pressable
            onPress={() => void start()}
            disabled={busy || access === null}
            accessibilityRole="button"
            accessibilityLabel={tx("screens:run.index.start", { label: gpsKind(kind).label.toLowerCase() })}
            style={({ pressed }) => ({ alignSelf: "center", width: RUN_START.button, height: RUN_START.button, borderRadius: RUN_START.button / 2, backgroundColor: c.accent, alignItems: "center", justifyContent: "center", opacity: pressed || busy ? 0.8 : 1 })}
          >
            <Text variant="heading" maxFontSizeMultiplier={RUN_START.labelMaxScale} numberOfLines={1} style={{ color: fixed.white }}>{tx("screens:run.index.start2")}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

/** Spoken splits, before the start: the same switch as in Appearance, kept on this phone. */
function CuesRow() {
  const on = useRunCues();
  const miles = useUnits().distance === "mi";
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, backgroundColor: DARK.surface, borderRadius: radius.card, paddingHorizontal: space.lg, paddingVertical: space.md }}>
      <Volume2 size={18} color={DARK.accent} accessibilityElementsHidden importantForAccessibility="no" />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="label" style={{ color: DARK.text }}>{tx("train:runCues.setting")}</Text>
        <Text variant="caption" style={{ color: DARK.muted }}>{tx(miles ? "train:runCues.settingHintMiles" : "train:runCues.settingHint")}</Text>
      </View>
      <Switch value={on} onValueChange={(v) => { haptic.selection(); setRunCues(v); }} {...switchColours(immersive.accentMark, on)} accessibilityLabel={tx("train:runCues.setting")} />
    </View>
  );
}

/** Spoken splits on or off mid-session, beside the music button. */
function CuesButton() {
  const on = useRunCues();
  const Icon = on ? Volume2 : VolumeX;
  return (
    <Pressable
      onPress={() => { haptic.selection(); setRunCues(!on); }}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={tx("train:runCues.setting")}
      hitSlop={8}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: DARK.surface, borderWidth: 1, borderColor: immersive.hairline, opacity: pressed ? 0.7 : 1 })}
    >
      <Icon size={20} color={on ? DARK.text : DARK.muted} />
    </Pressable>
  );
}

// ---------------------------------------------------------------- Live

function Live({ run, onLeave }: { run: GpsRun; onLeave: () => void }) {
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  // The height of the area that holds the music panel, the together strip, the figures and the notes. It does not
  // change when any of them do; the figures' room is worked out from it (runFiguresRoom in core).
  const [area, setArea] = useState<number | null>(null);
  const [strip, setStrip] = useState(0);
  // The music panel as last laid out, its height when it was last full, and what has given way so the figures fit
  // (runGiveWay in core, with the route guide: runGiveWayWithGuide).
  const [panel, setPanel] = useState<{ full: boolean; height: number } | null>(null);
  const [fullHeight, setFullHeight] = useState<number | null>(null);
  const [giveWay, setGiveWay] = useState<RunGiveWay & { guideHeld: boolean }>({ barHeld: false, notesHidden: false, guideHeld: false });
  // The route guide as laid out, and its height when it was last open (route suggestions: it gives way first).
  const [guide, setGuide] = useState<GuideShape | null>(null);
  const [guideOpenHeight, setGuideOpenHeight] = useState<number | null>(null);
  const now = useNow();
  const finishRun = useFinishRun();
  const plan = useActivePlan();
  const { recovered } = useGpsSession();
  const { active: musicApp } = useMusic();
  const [musicOpen, setMusic] = useState<boolean | null>(null);
  const music = musicOpen ?? musicApp !== null;
  const day = plan.data?.programme.days.find((d) => d.id === run.dayId) ?? null;

  // Closed, the panel has no height; opened again, it is measured afresh.
  useEffect(() => {
    if (!music) setPanel(null);
  }, [music]);

  // The clock notices a stop when the phone sends no fixes (it sends none while still).
  useEffect(() => {
    tickRun();
  }, [now]);

  const paused = run.status === "paused";
  const pace = currentPace(run);
  const avg = averagePace(run, now);
  const sec = movingSec(run, now);
  const status = runStatusLine({ status: run.status, words: GPS_STATUS_TEXT[run.status], recovered });

  // One Finish? at a time, and one save: Finish from the notification while the question is open does nothing more.
  const asking = useRef(false);
  const saving = useRef(false);
  const finish = () => {
    if (asking.current || saving.current) return;
    asking.current = true;
    const answered = () => {
      asking.current = false;
    };
    Alert.alert(tx("screens:run.index.finish", { label: gpsKind(run.kind).label.toLowerCase() }), undefined, [
      { text: tx("screens:run.index.keepGoing"), style: "cancel", onPress: answered },
      {
        text: tx("screens:run.index.finish2"),
        onPress: () => {
          answered();
          if (saving.current) return;
          saving.current = true;
          onLeave();
          void finishRun(run).then((r) => {
            if (r === "discarded") {
              haptic.warning();
              Alert.alert(tx("screens:run.index.tooShortToSave"), tx("screens:run.index.sessionsUnderAMinuteOr"));
              router.back();
            } else haptic.success();
          });
        },
      },
    ], { cancelable: true, onDismiss: answered });
  };

  // Pause, Resume or Finish from the Android notification (fourcore://run?action=…&token=…): exactly the buttons
  // below, Finish with its question, so a finish from there saves as one from here (runActions in core). Only with
  // this launch's token: any other link just opens this screen (runLinkAction in core).
  const { action, token } = useLocalSearchParams<{ action?: string; token?: string }>();
  const fromNotification = runLinkAction({ action, token }, runLinkToken());
  useEffect(() => {
    if (action === undefined && token === undefined) return;
    router.setParams({ action: undefined, token: undefined });
    if (fromNotification === "pause" && run.status !== "paused") void pauseGpsSession();
    if (fromNotification === "resume" && run.status === "paused") void resumeGpsSession();
    if (fromNotification === "finish") finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action, token]);

  // The figures are fitted to the room they have, and never larger with the text size (they are already past the
  // largest), so Pause and Finish are never covered. The live screen never scrolls. Labels follow the text size, never
  // past the pace. The notes area under the figures is always laid out at the height the notes can take, empty or not,
  // so a stop (which brings the auto-pause note) changes nothing on screen. If the figures still do not fit, the music
  // panel gives way to its bar, then the notes (runGiveWay in core).
  const notes = [run.status === "auto-paused" ? tx("screens:run.index.pausedWhileYouReStill") : null, recovered ? tx("screens:run.index.n4coreWasClosedDuringThis") : null].filter((n): n is string => n !== null);
  const possibleNotes = recovered ? 2 : 1;
  const notesReserve = runNotesHeight(possibleNotes, fontScale);
  const panelHeight = music ? (panel?.height ?? null) : null;
  // Nothing gives way until the panel (when open) has been measured, so it never acts on a room without it.
  const settled = area !== null && (!music || panel !== null);
  const room = runFiguresRoom({ area: area ?? 0, panelHeight, strip, possibleNotes, notesHidden: giveWay.notesHidden, fontScale });
  const sizes = runFigureSizes(room, fontScale);
  const panelNow = music && panel ? { ...panel, fullHeight: panel.full ? panel.height : fullHeight } : null;
  useEffect(() => {
    if (panel?.full) setFullHeight(panel.height);
  }, [panel]);
  useEffect(() => {
    if (guide?.open) setGuideOpenHeight(guide.height);
  }, [guide]);
  useEffect(() => {
    if (!settled) return;
    const guideNow = guide ? { ...guide, openHeight: guide.open ? guide.height : guideOpenHeight } : null;
    setGiveWay((state) => runGiveWayWithGuide({ budget: room, fontScale, state, notesReserve, panel: panelNow, guideHeld: state.guideHeld, guide: guideNow }));
  }, [settled, room, fontScale, notesReserve, panelNow?.full, panelNow?.height, panelNow?.fullHeight, guide?.wanted, guide?.open, guide?.height, guideOpenHeight]); // eslint-disable-line react-hooks/exhaustive-deps
  // Read when focused, in words (“Time: 12 minutes 34 seconds”). A timer, never a live region: it changes every second.
  const big = (value: string, label: string, size: number, spoken: string, timer: boolean) => (
    <View style={{ alignItems: "center" }} accessible accessibilityRole={timer ? "timer" : "text"} accessibilityLabel={spoken}>
      <Text style={{ color: DARK.text, fontFamily: "Saira_700Bold", fontSize: size, lineHeight: size * 1.05, fontVariant: ["tabular-nums"] }} maxFontSizeMultiplier={1} adjustsFontSizeToFit numberOfLines={1}>{value}</Text>
      {/* Sized in core with the text size already in it (never larger than a share of the pace), so not scaled again. */}
      <Text variant="label" maxFontSizeMultiplier={1} numberOfLines={1} adjustsFontSizeToFit style={{ color: DARK.muted, fontSize: sizes.label, lineHeight: sizes.labelLine }}>{label}</Text>
    </View>
  );

  return (
    <View style={{ flex: 1, paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.lg, paddingHorizontal: space.xl, gap: space.lg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Text variant="label" style={{ color: DARK.muted }} numberOfLines={1}>{run.title}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs, minWidth: 0 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: run.status === "recording" ? immersive.live : immersive.paused }} />
            {/* One line whatever it says (RUN_FIXED), so a stop never changes the header's height. Short, with the session's
                own word first, so a line cut short still reads; a screen reader hears the whole of it (runStatusLine). */}
            <Text variant="bodyStrong" numberOfLines={RUN_FIXED.statusLines} adjustsFontSizeToFit minimumFontScale={RUN_FIXED.statusMinScale} style={{ color: DARK.text, flexShrink: 1 }} accessibilityLabel={status.spoken} accessibilityLiveRegion="polite">{status.shown}</Text>
          </View>
        </View>
        {cuesForKind(run.kind) ? <CuesButton /> : null}
        <MusicButton open={music} onPress={() => setMusic(!music)} />
      </View>
      {/* Measured once as a whole; nothing inside changes its height, so the figures' room follows the panel in the same step. */}
      <View onLayout={(e) => setArea(e.nativeEvent.layout.height)} style={{ flex: 1, minHeight: 0, opacity: area === null ? 0 : 1 }}>
        {music ? (
          <View style={{ marginBottom: RUN_PANEL_GAP }}>
            <MusicPanel sessionType={day ? sessionTypeFor(day) : gpsMusicSession(run.kind)} textCap={1.3} held={giveWay.barHeld} onShape={setPanel} />
          </View>
        ) : null}
        <View onLayout={(e) => setStrip(e.nativeEvent.layout.height)} style={{ marginBottom: strip > 0 ? RUN_PANEL_GAP : 0 }}>
          <TogetherStrip onDark workoutId={run.id} line={{ elapsedSec: sec, distanceM: run.distanceM }} />
          <RouteGuide held={giveWay.guideHeld} onShape={setGuide} />
        </View>

        <View style={{ flex: 1, minHeight: 0, overflow: "hidden", justifyContent: "center", gap: sizes.gap }}>
          {big(formatDuration(sec), tx("screens:run.index.time"), sizes.time, spokenRunTime(sec), true)}
          {big(formatGpsDistance(run.distanceM, run.unit), run.unit === "mi" ? tx("screens:run.index.miles") : tx("screens:run.index.kilometres"), sizes.distance, spokenRunDistance(run.distanceM, run.unit), false)}
          <View style={{ flexDirection: "row" }}>
            <View style={{ flex: 1 }}>{big(formatGpsPace(pace), tx("screens:run.index.pace", { paceUnit: paceUnit(run.unit) }), sizes.pace, spokenRunPace(pace, run.unit), true)}</View>
            <View style={{ flex: 1 }}>{big(formatGpsPace(avg), tx("screens:run.index.average", { paceUnit: paceUnit(run.unit) }), sizes.pace, spokenRunPace(avg, run.unit, true), true)}</View>
          </View>
        </View>
        {/* Always this height until the notes give way, empty or not (runNotesHeight). Capped, never over 2 lines each. */}
        {giveWay.notesHidden ? null : (
          <View style={{ marginTop: RUN_NOTE.gap, height: notesReserve - RUN_NOTE.gap, overflow: "hidden", gap: RUN_NOTE.between }}>
            {notes.map((n) => (
              <Text key={n} align="center" maxFontSizeMultiplier={RUN_NOTE.maxScale} numberOfLines={RUN_NOTE.lines} style={{ color: DARK.muted }}>{n}</Text>
            ))}
          </View>
        )}
      </View>

      {/* As tall as Pause whether Pause or Finish and Resume show, so a pause never changes the figures' area. */}
      <View style={{ height: RUN_FIXED.controls, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.lg }}>
        {paused ? (
          <>
            <Pill label={tx("screens:run.index.finish2")} icon={<Square size={18} color={DARK.text} fill={DARK.text} />} onPress={finish} wide />
            <Pill label={tx("screens:run.index.resume")} solid icon={<Play size={18} color={fixed.black} fill={fixed.black} />} onPress={() => { haptic.tap(); void resumeGpsSession(); }} wide />
          </>
        ) : (
          <Pressable
            onPress={() => { haptic.tap(); void pauseGpsSession(); }}
            accessibilityRole="button"
            accessibilityLabel={tx("screens:run.index.pause")}
            style={({ pressed }) => ({ width: RUN_FIXED.controls, height: RUN_FIXED.controls, borderRadius: RUN_FIXED.controls / 2, backgroundColor: fixed.white, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}
          >
            <Pause size={36} color={fixed.black} fill={fixed.black} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- Summary

function Summary({ f }: { f: RunFinished }) {
  const units = useUnits();
  const c = useColours();
  const { fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const profile = useProfile();
  const offersPost = useOffersPostToSquad();
  const { entry } = f;
  const cardio = entry.cardio!;
  const unit = units.distance;
  const stats = runStats(cardio, unit);
  const credit = entryCredit(entry);
  const saveState = finishSaveState(f);
  const line = performanceLine(credit, saveState);
  const xp = useCountUp(f.xpEarned);
  useSummaryPlays(f.xpEarned !== null);
  const splits = splitRows(cardio);
  const leave = (to: "/" | "/train") => {
    router.dismissAll();
    router.navigate(to);
    setTimeout(clearRunFinished, 400);
  };
  const stat = (label: string, value: string, accent = false) => (
    <View style={{ flexGrow: 1, flexBasis: "40%", backgroundColor: DARK.surface, borderRadius: radius.inner, padding: space.md, gap: 2 }}>
      <Text variant="caption" style={{ color: DARK.muted }}>{label}</Text>
      {/* One line that shrinks to fit, so a tile keeps its height as “Saving” becomes “+60 XP”, at every text size. */}
      <Text variant="title" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ color: accent ? DARK.accent : DARK.text }}>{value}</Text>
    </View>
  );
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: space.xl, paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl, gap: space.xl }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <PerformanceRing closes={credit.closes} share={credit.share} label={line.title} />
        <View style={{ flex: 1 }}>
          <Text variant="label" style={{ color: credit.closes ? DARK.accent : DARK.text }}>{line.title}</Text>
          <Text variant="caption" style={{ color: DARK.muted }}>{line.detail}</Text>
        </View>
      </View>
      <Text variant="display" style={{ color: DARK.text }}>{runSummaryTitle(entry, unit)}</Text>
      <RouteMap route={cardio.route} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>
        {stat(tx("screens:run.index.distance"), `${stats.distance} ${unit}`)}
        {stat(tx("screens:run.index.time"), formatDuration(cardio.durationSec))}
        {stat(tx("screens:run.index.averagePace"), stats.pace)}
        {f.elevation ? stat(tx("screens:run.index.climb"), tx("screens:run.index.climbValue", { metres: f.elevation.gainM })) : null}
        {stat(tx("screens:run.index.xpEarned"), saveState === "notSaved" ? tx("screens:run.index.notSaved") : saveState === "saving" ? tx("screens:run.index.saving") : xp === null ? tx("screens:run.index.syncing") : tx("screens:run.index.xp", { xp }), true)}
      </View>
      {entry.prs.length > 0 ? (
        <View style={{ backgroundColor: immersive.accentGround, borderRadius: radius.card, padding: space.lg, gap: space.xs }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <Trophy size={18} color={immersive.accentSoft} />
            <Text variant="label" style={{ color: immersive.accentSoft }}>{tx("screens:run.index.newPersonalBest")}</Text>
          </View>
          {entry.prs.map((p) => <Text key={p} variant="bodyStrong" style={{ color: DARK.text }}>{p}</Text>)}
        </View>
      ) : null}
      {splits.length ? (
        <View style={{ backgroundColor: DARK.surface, borderRadius: radius.card, padding: space.lg, gap: space.sm }}>
          <Text variant="heading" style={{ color: DARK.text }}>{tx("screens:run.index.splits")}</Text>
          {splits.map((s) => (
            <View key={s.label} style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ color: DARK.muted }}>{s.label}</Text>
              {s.fastest ? (
                // The gap is the layout's, not spaces in the words; read as one: “5:02 Fastest”.
                <View accessible accessibilityLabel={tx("screens:run.index.timeFastest", { time: s.time })} style={{ flexDirection: "row", gap: textGap(space.sm, fontScale) }}>
                  <Text variant="bodyStrong" style={{ color: DARK.accent, fontVariant: ["tabular-nums"] }}>{s.time}</Text>
                  <Text variant="bodyStrong" style={{ color: DARK.accent }}>{tx("screens:run.index.fastest")}</Text>
                </View>
              ) : (
                <Text variant="bodyStrong" style={{ color: DARK.text, fontVariant: ["tabular-nums"] }}>{s.time}</Text>
              )}
            </View>
          ))}
        </View>
      ) : null}
      <Text variant="caption" style={{ color: DARK.muted }}>{tx("screens:run.index.yourRouteIsPrivateShared")}</Text>
      <View style={{ gap: space.md }}>
        <Pressable onPress={() => router.push({ pathname: "/share/[id]", params: { id: entry.id } })} accessibilityRole="button" style={({ pressed }) => ({ minHeight: 52, borderRadius: radius.pill, backgroundColor: c.accent, flexDirection: "row", gap: space.sm, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
          <Share2 size={18} color={c.onAccent} />
          <Text variant="bodyStrong" style={{ color: c.onAccent }}>{tx("screens:run.index.share", { label: gpsKind((cardio.activity as GpsKind | undefined) ?? "run").label.toLowerCase() })}</Text>
        </Pressable>
        {offersPost ? <Pill label={tx("screens:run.index.postToSquad")} onPress={() => router.push({ pathname: "/squad/new-post", params: { workoutId: entry.id } })} /> : null}
        <Pill label={tx("screens:run.index.backToToday")} solid onPress={() => leave("/")} />
        <Pill label={tx("screens:run.index.viewTraining")} onPress={() => leave("/train")} />
      </View>
    </ScrollView>
  );
}
