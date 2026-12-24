// The real map under suggested routes: react-native-maps (Apple Maps on iPhone, Google on Android with a Maps key).
// Kept apart from LoopsMap.tsx so the drawing parts can be drawn without it (development previews).
import { t } from "@/lib/i18n";
import { loopLabelPoint, routeMapLines, type RoutePoint } from "@4core/core/route-suggest";
import type { ReactNode } from "react";
import { Platform, View } from "react-native";
import MapView, { Marker, Polyline, PROVIDER_DEFAULT, PROVIDER_GOOGLE } from "react-native-maps";
import { services } from "@/lib/env";
import { mapColours, Text } from "@/ui";
import { lines, NativeMapContext, WIDTH, type NativeLoopsProps } from "./LoopsMap";

/** Gives LoopsMap the real map wherever one can be drawn: always on iPhone, on Android once a Maps key is set. */
export function RouteMapProvider({ children }: { children: ReactNode }) {
  const useMap = Platform.OS === "ios" || services.androidMapsKey !== "";
  return <NativeMapContext.Provider value={useMap ? NativeLoops : null}>{children}</NativeMapContext.Provider>;
}

function NativeLoops({ loops, selected, dark, showsMe, numbered }: NativeLoopsProps) {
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
