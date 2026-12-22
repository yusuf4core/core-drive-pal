// Development only: every state of Suggest a route with sample loops, without the flag, a location or the routes
// function. Open fourcore://dev/route-suggest?view=choose (or loading, loops, empty, error, cap, slow, toobig,
// offline, location, settings, servicesoff, entry, chosen, guide, guideopen, guideheld) in a development build. Nothing is fetched, asked or saved.
import { choiceMetres, loopLengthM, ROUTE_DISTANCE_CHOICES, type RouteLoop, type RoutePoint } from "@4core/core/route-suggest";
import { Redirect, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChosenRoute, EntryButton, GuideCard } from "@/components/routes/SuggestRoute";
import { SuggestRouteActions, SuggestRouteContent, type SuggestProps, type SuggestState } from "@/components/routes/SuggestRouteViews";
import { t } from "@/lib/i18n";
import { useUnits } from "@/lib/prefs";
import { setRouteGuide } from "@/lib/route-guide";
import { routeDistance } from "@4core/core/route-suggest-text";
import { immersive, space, Text, useColours } from "@/ui";

// Sample loops round a public park (Hyde Park, London): made-up shapes, not anyone's route.
const CENTRE = { lat: 51.5073, lng: -0.1657 };
function sampleLoop(east: number, north: number, rx: number, ry: number, wobble: number): RoutePoint[] {
  const pts: RoutePoint[] = [];
  const mLng = 111_320 * Math.cos((CENTRE.lat * Math.PI) / 180);
  for (let k = 0; k <= 40; k++) {
    const a = ((k % 40) / 40) * 2 * Math.PI;
    const r = 1 + wobble * Math.sin(3 * a);
    pts.push([CENTRE.lat + (north + ry * r * Math.sin(a)) / 111_320, CENTRE.lng + (east + rx * r * Math.cos(a)) / mLng]);
  }
  return pts;
}
const loop = (id: string, points: RoutePoint[], asked: number, pathShare: number): RouteLoop => {
  const distanceM = Math.round(loopLengthM(points));
  return { id, distanceM, offByM: distanceM - asked, offByShare: Math.round(((distanceM - asked) / asked) * 1000) / 1000, pathShare, points };
};
const SAMPLE = [loop("loop-1", sampleLoop(0, 0, 900, 520, 0.08), 5000, 0.86), loop("loop-2", sampleLoop(250, 150, 760, 640, 0.12), 5000, 0.48), loop("loop-3", sampleLoop(-200, -100, 980, 380, 0.05), 5000, 0.2)];

const STATES: Record<string, SuggestState> = {
  choose: { kind: "choose" },
  loading: { kind: "loading" },
  loops: { kind: "loops", loops: SAMPLE, selected: 0 },
  empty: { kind: "problem", problem: "none" },
  error: { kind: "problem", problem: "unavailable" },
  cap: { kind: "problem", problem: "cap" },
  slow: { kind: "problem", problem: "slow" },
  toobig: { kind: "problem", problem: "too-big" },
  offline: { kind: "problem", problem: "offline" },
  location: { kind: "location", access: "ask" },
  settings: { kind: "location", access: "denied" },
  servicesoff: { kind: "location", access: "off" },
};
const ON_RUN_SCREEN = ["entry", "chosen", "guide", "guideopen", "guideheld"] as const;
type RunView = (typeof ON_RUN_SCREEN)[number];

export default function RouteSuggestPreview() {
  const { view = "choose" } = useLocalSearchParams<{ view?: string }>();
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      {(ON_RUN_SCREEN as readonly string[]).includes(view) ? <OnRunScreen view={view as RunView} /> : <InSheet key={view} initial={STATES[view] ?? STATES["choose"]!} />}
    </>
  );
}

/** The sheet's content as it shows in the sheet: the surface colour, its title, scrolling, the buttons pinned under it. */
function InSheet({ initial }: { initial: SuggestState }) {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const unit = useUnits().distance;
  const choices = ROUTE_DISTANCE_CHOICES.run[unit].map((v) => choiceMetres(v, unit));
  const [state, setState] = useState(initial);
  const [distanceM, setDistance] = useState(choices[1]!);
  const back = () => setState({ kind: "choose" });
  const props: SuggestProps = {
    state,
    unit,
    choices,
    distanceM,
    onDistance: setDistance,
    onFind: () => setState({ kind: "loading" }),
    onSelect: (i) => setState((s) => (s.kind === "loops" ? { ...s, selected: i } : s)),
    onFollow: back,
    onDismiss: back,
    onBack: back,
    onSettings: back,
  };
  return (
    <View style={{ flex: 1, backgroundColor: c.surface, paddingHorizontal: space.xxl, paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.xxl, gap: space.lg }}>
      <Text variant="heading">{t("routes:sheet.title")}</Text>
      <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingBottom: space.sm }}>
        <SuggestRouteContent {...props} />
      </ScrollView>
      <SuggestRouteActions {...props} />
    </View>
  );
}

/** The entry, the chosen route and the live guide, on the run screen's black. */
function OnRunScreen({ view }: { view: RunView }) {
  const insets = useSafeAreaInsets();
  const unit = useUnits().distance;
  const [shown, setShown] = useState(view === "guideopen");
  const sample = SAMPLE[0]!;
  // The chosen route lives in memory only, so the preview puts a sample there.
  useEffect(() => {
    if (view === "chosen") setRouteGuide({ activity: "run", points: sample.points, distanceM: sample.distanceM, toStartM: 320 });
  }, [view, sample]);
  return (
    <View style={{ flex: 1, backgroundColor: immersive.bg, padding: space.xl, paddingTop: insets.top + space.lg, gap: space.xl }}>
      {view === "entry" ? <EntryButton onPress={() => {}} /> : null}
      {view === "chosen" ? <ChosenRoute onClear={() => {}} /> : null}
      {view === "guide" || view === "guideopen" || view === "guideheld" ? <GuideCard distance={routeDistance(sample.distanceM, unit)} points={sample.points} shown={shown && view !== "guideheld"} held={view === "guideheld"} onToggle={() => setShown(!shown)} /> : null}
    </View>
  );
}
