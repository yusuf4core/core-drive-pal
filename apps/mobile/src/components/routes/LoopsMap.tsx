import { t } from "@/lib/i18n";
import { loopLabelPoint, routeMapLines, type RoutePoint } from "@4core/core/route-suggest";
import { Platform, View } from "react-native";
import MapView, { Marker, Polyline, PROVIDER_DEFAULT, PROVIDER_GOOGLE } from "react-native-maps";
import { RouteOutline } from "@/components/run/RouteMap";
import { services } from "@/lib/env";
import { fixed, immersive, mapColours, palette, radius, routeLines, space, Text } from "@/ui";

/**
 * The route colours on a map, from the tokens (routeLines). In both themes the chosen route is the mark purple on a
 * halo (white in light, black in dark), so it reads on any tile, parks included; the other routes are thinner and
 * quieter under it. Badges carry each route's number.
 */
const lines = {
  light: { ...routeLines.light, badge: palette.light.surface, badgeText: palette.light.text, onChosen: palette.light.onAccent },
  dark: { ...routeLines.dark, badge: immersive.surface, badgeText: immersive.text, onChosen: fixed.black },
} as const;

const WIDTH = { other: 3, halo: 9, chosen: 5 } as const;

/**
 * Suggested routes on a map: the chosen one on top in the route colour, the others thinner and quieter beneath it,
 * each with its number from the list at its far point (so Route 2 is told from Route 3 without colour). Apple Maps on
 * iPhone; on Android a Google map once a Maps key is set, otherwise the chosen route as an outline. The OpenStreetMap
 * credit sits under it wherever a suggestion is shown. `textCap` caps the credit's text size (the live screen: 1.3).
 */
export function LoopsMap({ loops, selected = 0, height = 180, dark, label, showsMe = false, quiet, numbered = false, textCap }: { loops: ReadonlyArray<ReadonlyArray<RoutePoint>>; selected?: number; height?: number; dark: boolean; label: string; showsMe?: boolean; quiet: string; numbered?: boolean; textCap?: number }) {
  const useMap = Platform.OS === "ios" || services.androidMapsKey !== "";
  const chosen = loops[selected] ?? loops[0];
  const colours = lines[dark ? "dark" : "light"];
  if (!chosen || chosen.length < 2) return null;
  return (
    <View style={{ gap: space.xs }}>
      <View style={{ height, borderRadius: radius.inner, borderCurve: "continuous", overflow: "hidden", backgroundColor: mapColours.ground[dark ? "dark" : "light"] }} accessible accessibilityRole="image" accessibilityLabel={label}>
        {useMap ? <NativeLoops loops={loops} selected={selected} dark={dark} showsMe={showsMe} numbered={numbered} /> : <RouteOutline route={chosen} colour={colours.chosen} loop />}
      </View>
      <Text variant="caption" maxFontSizeMultiplier={textCap} style={{ color: quiet }} accessibilityLabel={t("routes:attribution")}>{t("routes:attribution")}</Text>
    </View>
  );
}

function NativeLoops({ loops, selected, dark, showsMe, numbered }: { loops: ReadonlyArray<ReadonlyArray<RoutePoint>>; selected: number; dark: boolean; showsMe: boolean; numbered: boolean }) {
  const colours = lines[dark ? "dark" : "light"];
  const all = loops.flat();
  const lats = all.map((p) => p[0]);
  const lngs = all.map((p) => p[1]);
  const region = {
    latitude: (Math.min(...lats) + Math.max(...lats)) / 2,
    longitude: (Math.min(...lngs) + Math.max(...lngs)) / 2,
    latitudeDelta: Math.max(0.004, (Math.max(...lats) - Math.min(...lats)) * 1.3),
    longitudeDelta: Math.max(0.004, (Math.max(...lngs) - Math.min(...lngs)) * 1.3),
  };
  const coords = (route: ReadonlyArray<RoutePoint>) => route.map(([latitude, longitude]) => ({ latitude, longitude }));
  // Every line, its order, key and points come from routeMapLines in core, a pure function of the selection: nothing
  // here is kept from an earlier one. The map itself is keyed on the selection too: on Apple Maps (react-native-maps
  // 1.29 under the new architecture) new polylines with new keys were not enough, as the first switch after the map
  // opened left the first route drawn as chosen (seen in the simulator). A fresh map per choice always draws right.
  const drawn = routeMapLines(loops, selected);
  const start = drawn.at(-1)!.points[0]!;
  return (
    <MapView
      key={`map-${selected}`}
      style={{ flex: 1 }}
      provider={Platform.OS === "android" ? PROVIDER_GOOGLE : PROVIDER_DEFAULT}
      initialRegion={region}
      userInterfaceStyle={dark ? "dark" : "light"}
      showsUserLocation={showsMe}
      showsPointsOfInterests={false}
      pitchEnabled={false}
      rotateEnabled={false}
      toolbarEnabled={false}
    >
      {drawn.map((line) => (
        <Polyline key={line.key} coordinates={coords(line.points)} strokeColor={colours[line.role]} strokeWidth={WIDTH[line.role]} lineCap="round" lineJoin="round" />
      ))}
      <Marker key={`start-${selected}`} coordinate={{ latitude: start[0], longitude: start[1] }} pinColor={mapColours.start} title={t("screens:run.routeMap.start")} tracksViewChanges={false} />
      {numbered
        ? loops.map((route, i) => {
            const at = loopLabelPoint(route);
            if (!at) return null;
            const on = i === selected;
            return (
              <Marker key={`n-${i}-${selected}`} coordinate={{ latitude: at[0], longitude: at[1] }} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false} zIndex={on ? 2 : 1}>
                <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: on ? colours.chosen : colours.badge, borderWidth: 2, borderColor: on ? colours.badge : colours.chosen }}>
                  <Text variant="caption" maxFontSizeMultiplier={1} style={{ color: on ? colours.onChosen : colours.badgeText, fontVariant: ["tabular-nums"] }}>{String(i + 1)}</Text>
                </View>
              </Marker>
            );
          })
        : null}
    </MapView>
  );
}
