// Suggest a route, behind FEATURES.routeSuggestions. The entry on the run start screen opens a sheet: pick a distance,
// see up to three loops on the map, follow one or not. The chosen loop is a guide on the run screens, held in memory
// only (lib/route-guide.ts). Privacy: the start is read once, rounded on the phone before it is sent (packages/api
// routes.ts), and the precise point is used only here to turn the loop to begin nearest the member. Neither the
// point nor the route is saved.
// Location is never asked for here: the run start screen asks when the first session starts.
import { t } from "@/lib/i18n";
import { choiceMetres, loopFromNearest, ROUTE_DISTANCE_CHOICES, routeActivityFor, type RouteActivity, type RouteLoop } from "@4core/core/route-suggest";
import { routeDistance, type RouteProblem } from "@4core/core/route-suggest-text";
import type { GpsKind } from "@4core/core/gps-run";
import { RoutesRefused, suggestRoutes } from "@4core/api";
import { onlineManager } from "@tanstack/react-query";
import * as Linking from "expo-linking";
import * as Location from "expo-location";
import { ChevronDown, ChevronUp, Route as RouteIcon, X } from "lucide-react-native";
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
import { SuggestRouteBody, type SuggestState } from "./SuggestRouteViews";

/** The entry on the run start screen: the button, or the chosen route with a way to clear it. Nothing for swims. */
export function SuggestRouteEntry({ kind }: { kind: GpsKind }) {
  const activity = routeActivityFor(kind);
  const guide = useRouteGuide();
  const [open, setOpen] = useState(false);
  // A route chosen for one activity goes when the activity changes (run to ride, or to a swim).
  useEffect(() => {
    const now = routeGuideNow();
    if (now && now.activity !== activity) clearRouteGuide();
  }, [activity]);
  // The start screen closing without a session starting takes the route with it.
  useEffect(() => () => releaseRouteGuide(), []);
  if (!FEATURES.routeSuggestions || !activity) return null;
  return (
    <>
      {guide ? <ChosenRoute onClear={clearRouteGuide} /> : <EntryButton onPress={() => setOpen(true)} />}
      {open ? <SuggestRouteSheet activity={activity} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

export function EntryButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t("routes:entry.suggest")}
      accessibilityHint={t("routes:entry.hint")}
      style={({ pressed }) => ({ minHeight: touch, flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, borderRadius: radius.card, borderCurve: "continuous", backgroundColor: immersive.surface, opacity: pressed ? 0.8 : 1 })}
    >
      <RouteIcon size={18} color={immersive.accent} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="label" style={{ color: immersive.text }}>{t("routes:entry.suggest")}</Text>
        <Text variant="caption" style={{ color: immersive.muted }}>{t("routes:entry.hint")}</Text>
      </View>
    </Pressable>
  );
}

/** The chosen route on the start screen, with how far its start is. */
export function ChosenRoute({ onClear }: { onClear: () => void }) {
  const guide = useRouteGuide();
  const unit = useUnits().distance;
  if (!guide) return null;
  return (
    <View style={{ backgroundColor: immersive.surface, borderRadius: radius.card, borderCurve: "continuous", padding: space.lg, gap: space.md }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <RouteIcon size={18} color={immersive.accent} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="label" style={{ color: immersive.text }}>{t("routes:entry.chosen", { distance: routeDistance(guide.distanceM, unit) })}</Text>
          <Text variant="caption" style={{ color: immersive.muted }}>{t("routes:entry.fromYou", { distance: routeDistance(guide.toStartM, unit) })}</Text>
        </View>
        <Pressable onPress={() => { haptic.selection(); onClear(); }} accessibilityRole="button" accessibilityLabel={t("routes:entry.clearLabel")} hitSlop={8} style={({ pressed }) => ({ width: 40, height: 40, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: immersive.raised, opacity: pressed ? 0.7 : 1 })}>
          <X size={18} color={immersive.text} />
        </Pressable>
      </View>
      <LoopsMap loops={[guide.points]} height={140} dark label={t("routes:guide.mapLabel", { distance: routeDistance(guide.distanceM, unit) })} quiet={immersive.muted} />
    </View>
  );
}

/** The guide during a session: the chosen loop with the member's dot, folded away with one tap. Gone when it ends. */
export function RouteGuide() {
  const guide = useRouteGuide();
  const unit = useUnits().distance;
  const [shown, setShown] = useState(true);
  // The guide lasts one session: held from the moment the live screen appears (a layout effect, so before the start
  // screen's clean-up runs), and cleared when it goes (finish or close).
  useLayoutEffect(() => holdRouteGuide(), []);
  if (!FEATURES.routeSuggestions || !guide) return null;
  return <GuideCard distance={routeDistance(guide.distanceM, unit)} points={guide.points} shown={shown} onToggle={() => setShown(!shown)} showsMe />;
}

export function GuideCard({ distance, points, shown, onToggle, showsMe = false }: { distance: string; points: RouteLoop["points"]; shown: boolean; onToggle: () => void; showsMe?: boolean }) {
  const Icon = shown ? ChevronUp : ChevronDown;
  return (
    <View style={{ backgroundColor: immersive.surface, borderRadius: radius.card, borderCurve: "continuous", padding: space.md, gap: space.sm }}>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityLabel={shown ? t("routes:guide.hideLabel") : t("routes:guide.showLabel")} accessibilityState={{ expanded: shown }} style={{ minHeight: touch - space.md, flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <RouteIcon size={18} color={immersive.accent} />
        <Text variant="label" style={{ flex: 1, color: immersive.text }}>{`${t("routes:guide.title")}  ${distance}`}</Text>
        <Text variant="caption" style={{ color: immersive.muted }}>{shown ? t("routes:guide.hide") : t("routes:guide.show")}</Text>
        <Icon size={18} color={immersive.muted} />
      </Pressable>
      {shown ? <LoopsMap loops={[points]} height={160} dark showsMe={showsMe} label={t("routes:guide.mapLabel", { distance })} quiet={immersive.muted} /> : null}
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
      // Each loop turned to begin nearest the member, on the phone; then the precise point is gone with this call.
      const loops = found.loops.map((loop) => ({ ...loop, ...turned(loop, here) }));
      haptic.success();
      setState({ kind: "loops", loops, selected: 0 });
    } catch (e) {
      if (mine === request.current) setState({ kind: "problem", problem: problemOf(e) });
    }
  };

  const follow = () => {
    if (state.kind !== "loops") return;
    const loop = state.loops[state.selected] as Turned | undefined;
    if (!loop) return;
    haptic.success();
    setRouteGuide({ activity, points: loop.points, distanceM: loop.distanceM, toStartM: loop.toStartM });
    onClose();
  };

  return (
    <Sheet visible onClose={onClose} title={t("routes:sheet.title")}>
      <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingBottom: space.sm }} showsVerticalScrollIndicator={false}>
        <SuggestRouteBody
          state={state}
          unit={unit}
          choices={choices}
          distanceM={distanceM}
          onDistance={(m) => { haptic.selection(); setDistance(m); }}
          onFind={() => void find()}
          onSelect={(i) => { haptic.selection(); setState((s) => (s.kind === "loops" ? { ...s, selected: i } : s)); }}
          onFollow={follow}
          onDismiss={onClose}
          onBack={() => setState({ kind: "choose" })}
          onSettings={() => void Linking.openSettings()}
        />
      </ScrollView>
    </Sheet>
  );
}

type Turned = RouteLoop & { toStartM: number };
function turned(loop: RouteLoop, here: { lat: number; lng: number }): { points: RouteLoop["points"]; toStartM: number } {
  return loopFromNearest(loop.points, here);
}
