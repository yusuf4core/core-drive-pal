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
import { ChevronDown, ChevronRight, ChevronUp, Route as RouteIcon, X } from "lucide-react-native";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { db } from "@/lib/supabase";
import { FEATURES } from "@/lib/features";
import { locationAccess } from "@/lib/gps-recorder";
import { haptic } from "@/lib/haptics";
import { useUnits } from "@/lib/prefs";
import { clearRouteGuide, holdRouteGuide, releaseRouteGuide, routeGuideNow, setRouteGuide, useRouteGuide } from "@/lib/route-guide";
import { immersive, radius, Sheet, space, Text, touch } from "@/ui";
import { LoopsMap } from "./LoopsMap";
import { SuggestRouteActions, SuggestRouteContent, type SuggestState } from "./SuggestRouteViews";

/** Text on the run screens is capped like the music panel's, so the guide never takes the figures' room. */
const TEXT_CAP = 1.3;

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

const rowStyle = { minHeight: touch, flexDirection: "row", alignItems: "center", gap: space.md, paddingStart: space.lg, borderRadius: radius.card, borderCurve: "continuous", backgroundColor: immersive.surface } as const;

export function EntryButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t("routes:entry.suggest")}
      accessibilityHint={t("routes:entry.hint")}
      style={({ pressed }) => ({ ...rowStyle, paddingEnd: space.lg, paddingVertical: space.sm, opacity: pressed ? 0.8 : 1 })}
    >
      <RouteIcon size={18} color={immersive.accent} />
      <Text variant="label" style={{ flex: 1, color: immersive.text }}>{t("routes:entry.suggest")}</Text>
      <ChevronRight size={18} color={immersive.muted} />
    </Pressable>
  );
}

/** The chosen route on the start screen: one row, its distance and how far its start is, with Clear. */
export function ChosenRoute({ onClear }: { onClear: () => void }) {
  const guide = useRouteGuide();
  const unit = useUnits().distance;
  if (!guide) return null;
  return (
    <View style={{ ...rowStyle, paddingVertical: space.xs }}>
      <RouteIcon size={18} color={immersive.accent} />
      <Text variant="label" style={{ flex: 1, minWidth: 0, color: immersive.text }}>{chosenLine(guide, unit)}</Text>
      <Pressable onPress={() => { haptic.selection(); onClear(); }} accessibilityRole="button" accessibilityLabel={t("routes:entry.clearLabel")} style={({ pressed }) => ({ width: touch, height: touch, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
        <X size={18} color={immersive.text} />
      </Pressable>
    </View>
  );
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
      <GuideCard distance={routeDistance(guide.distanceM, unit)} points={guide.points} shown={open} held={held} onToggle={() => setWanted(!wanted)} showsMe />
    </View>
  );
}

export function GuideCard({ distance, points, shown, held = false, onToggle, showsMe = false }: { distance: string; points: RouteLoop["points"]; shown: boolean; held?: boolean; onToggle: () => void; showsMe?: boolean }) {
  const Icon = shown ? ChevronUp : ChevronDown;
  const heading = t("routes:guide.heading", { distance });
  return (
    <View style={{ backgroundColor: immersive.surface, borderRadius: radius.card, borderCurve: "continuous", paddingHorizontal: space.md, paddingBottom: shown ? space.sm : 0, gap: space.xs }}>
      {held ? (
        // No room for the map: still one row, which says why in place of the heading (read with it), and is not a button.
        // Its measured height goes into the give-way rule like any other (runGiveWayWithGuide).
        <View accessible accessibilityLabel={`${heading}. ${t("routes:guide.held")}`} style={{ minHeight: touch, flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <RouteIcon size={18} color={immersive.muted} />
          <Text variant="label" maxFontSizeMultiplier={TEXT_CAP} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={{ flex: 1, color: immersive.muted }}>{t("routes:guide.held")}</Text>
        </View>
      ) : (
        <Pressable onPress={onToggle} accessibilityRole="button" accessibilityLabel={shown ? t("routes:guide.hideLabel") : t("routes:guide.showLabel")} accessibilityState={{ expanded: shown }} style={{ minHeight: touch, flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <RouteIcon size={18} color={immersive.accent} />
          <Text variant="label" maxFontSizeMultiplier={TEXT_CAP} numberOfLines={1} style={{ flex: 1, color: immersive.text }}>{heading}</Text>
          <Text variant="caption" maxFontSizeMultiplier={TEXT_CAP} numberOfLines={1} style={{ color: immersive.muted }}>{shown ? t("routes:guide.hide") : t("routes:guide.show")}</Text>
          <Icon size={18} color={immersive.muted} />
        </Pressable>
      )}
      {shown ? <LoopsMap loops={[points]} height={120} dark showsMe={showsMe} label={t("routes:guide.mapLabel", { distance })} quiet={immersive.muted} textCap={TEXT_CAP} /> : null}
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
        <SuggestRouteContent {...props} />
      </ScrollView>
      <SuggestRouteActions {...props} />
    </Sheet>
  );
}

type Turned = RouteLoop & { toStartM: number };
