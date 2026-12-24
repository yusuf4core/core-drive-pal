// Suggest a route, behind FEATURES.routeSuggestions. The entry on the run start screen opens a sheet: pick a distance,
// see up to three routes on the map, follow one or not. The chosen route is a guide on the run screens, held in
// memory only (lib/route-guide.ts). Privacy: the start is read once, rounded on the phone before it is sent
// (packages/api routes.ts), and the precise point is used only here to turn the route to begin nearest the member.
// Neither the point nor the route is saved.
// Location is never asked for here: the run start screen asks when the first session starts. Until then the entry
// does not show (routeEntryShows), so it never leads to a dead end.
import { t } from "@/lib/i18n";
import { choiceMetres, loopFromNearest, ROUTE_DISTANCE_CHOICES, routeActivityFor, type RouteActivity, type RouteLoop } from "@4core/core/route-suggest";
import { chosenLine, routeDistance, routeEntryShows, type RouteLocationAccess, type RouteProblem } from "@4core/core/route-suggest-text";
import { runGuideOpen } from "@4core/core/run-figures";
import type { GpsKind } from "@4core/core/gps-run";
import { RoutesRefused, suggestRoutes } from "@4core/api";
import { onlineManager } from "@tanstack/react-query";
import * as Linking from "expo-linking";
import * as Location from "expo-location";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { db } from "@/lib/supabase";
import { FEATURES } from "@/lib/features";
import { locationAccess } from "@/lib/gps-recorder";
import { haptic } from "@/lib/haptics";
import { useUnits } from "@/lib/prefs";
import { clearRouteGuide, holdRouteGuide, releaseRouteGuide, routeGuideNow, setRouteGuide, useRouteGuide } from "@/lib/route-guide";
import { Sheet, space } from "@/ui";
import { RouteMapProvider } from "./NativeLoops";
import { ChosenRouteRow, EntryButton, GuideCard } from "./RouteParts";
import { SuggestRouteActions, SuggestRouteContent, type SuggestState } from "./SuggestRouteViews";

/** The entry on the run start screen: one row, the button or the chosen route with Clear. Nothing for swims. */
export function SuggestRouteEntry({ kind }: { kind: GpsKind }) {
  const activity = routeActivityFor(kind);
  const guide = useRouteGuide();
  const [open, setOpen] = useState(false);
  const [access, setAccess] = useState<RouteLocationAccess | null>(null);
  // Read, never asked: the start screen asks when the first session starts.
  useEffect(() => {
    if (FEATURES.routeSuggestions) void locationAccess().then(setAccess);
  }, []);
  // A route chosen for one activity goes when the activity changes (run to ride, or to a swim).
  useEffect(() => {
    const now = routeGuideNow();
    if (now && now.activity !== activity) clearRouteGuide();
  }, [activity]);
  // The start screen closing without a session starting takes the route with it.
  useEffect(() => () => releaseRouteGuide(), []);
  if (!FEATURES.routeSuggestions || !activity || !routeEntryShows(access)) return null;
  return (
    <>
      {guide ? <ChosenRoute onClear={clearRouteGuide} /> : <EntryButton onPress={() => setOpen(true)} />}
      {open ? <SuggestRouteSheet activity={activity} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** The chosen route on the start screen: one row, its distance and how far its start is, with Clear. */
export function ChosenRoute({ onClear }: { onClear: () => void }) {
  const guide = useRouteGuide();
  const unit = useUnits().distance;
  if (!guide) return null;
  return <ChosenRouteRow line={chosenLine(guide, unit)} onClear={onClear} />;
}

/** The guide as laid out on the live screen, for the give-way rule (runGiveWayWithGuide in core). */
export type GuideShape = { wanted: boolean; open: boolean; height: number };

/**
 * The guide during a session: one row, folded at the start; the map opens on a tap. `held` folds it when the figures
 * need its room (runGiveWayWithGuide). Gone when the session ends.
 */
export function RouteGuide({ held = false, onShape }: { held?: boolean; onShape?: (shape: GuideShape | null) => void }) {
  const guide = useRouteGuide();
  const unit = useUnits().distance;
  const [wanted, setWanted] = useState(false);
  // The guide lasts one session: held from the moment the live screen appears (a layout effect, so before the start
  // screen's clean-up runs), and cleared when it goes (finish or close).
  useLayoutEffect(() => holdRouteGuide(), []);
  const showing = !!guide && FEATURES.routeSuggestions;
  useEffect(() => {
    if (!showing) onShape?.(null);
  }, [showing]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!showing) return null;
  const open = runGuideOpen({ wanted, held });
  return (
    <View onLayout={(e) => onShape?.({ wanted, open, height: e.nativeEvent.layout.height })}>
      <RouteMapProvider>
        <GuideCard distance={routeDistance(guide.distanceM, unit)} points={guide.points} shown={open} held={held} onToggle={() => setWanted(!wanted)} showsMe />
      </RouteMapProvider>
    </View>
  );
}

const problemOf = (e: unknown): RouteProblem => (e instanceof RoutesRefused ? e.code : "unavailable");

function SuggestRouteSheet({ activity, onClose }: { activity: RouteActivity; onClose: () => void }) {
  const unit = useUnits().distance;
  const choices = ROUTE_DISTANCE_CHOICES[activity][unit].map((v) => choiceMetres(v, unit));
  const [distanceM, setDistance] = useState(choices[1] ?? choices[0]!);
  const [state, setState] = useState<SuggestState>({ kind: "choose" });
  // Each find replaces the last: an answer for an older request is dropped.
  const request = useRef(0);

  const find = async () => {
    const mine = ++request.current;
    const access = await locationAccess();
    if (access !== "granted") return setState({ kind: "location", access });
    if (!onlineManager.isOnline()) return setState({ kind: "problem", problem: "offline" });
    setState({ kind: "loading" });
    try {
      // Read once, here. A fix up to two minutes old is fine for a start rounded to 500 m.
      const fix = (await Location.getLastKnownPositionAsync({ maxAge: 120_000 })) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      const here = { lat: fix.coords.latitude, lng: fix.coords.longitude };
      const found = await suggestRoutes(db, { activity, distanceM, start: here });
      if (mine !== request.current) return;
      // Each route turned to begin nearest the member, on the phone; then the precise point is gone with this call.
      const loops = found.loops.map((loop) => ({ ...loop, ...loopFromNearest(loop.points, here) }));
      setState({ kind: "loops", loops, selected: 0 });
    } catch (e) {
      if (mine === request.current) setState({ kind: "problem", problem: problemOf(e) });
    }
  };

  const follow = () => {
    if (state.kind !== "loops") return;
    const loop = state.loops[state.selected] as Turned | undefined;
    if (!loop) return;
    // The one success haptic in the flow: the member's commit.
    haptic.success();
    setRouteGuide({ activity, points: loop.points, distanceM: loop.distanceM, toStartM: loop.toStartM });
    onClose();
  };

  const props = {
    state,
    unit,
    choices,
    distanceM,
    onDistance: (m: number) => { haptic.selection(); setDistance(m); },
    onFind: () => void find(),
    onSelect: (i: number) => { haptic.selection(); setState((s) => (s.kind === "loops" ? { ...s, selected: i } : s)); },
    onFollow: follow,
    onDismiss: onClose,
    onBack: () => setState({ kind: "choose" }),
    onSettings: () => void Linking.openSettings(),
  };
  return (
    <Sheet visible onClose={onClose} title={t("routes:sheet.title")}>
      <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingBottom: space.sm }} showsVerticalScrollIndicator={false}>
        <RouteMapProvider>
          <SuggestRouteContent {...props} />
        </RouteMapProvider>
      </ScrollView>
      <SuggestRouteActions {...props} />
    </Sheet>
  );
}

type Turned = RouteLoop & { toStartM: number };
