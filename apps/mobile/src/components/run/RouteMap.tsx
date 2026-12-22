import { t } from "@/lib/i18n";
import { routeOutline } from "@4core/core/gps-run";
import { useState } from "react";
import { Platform, View, type LayoutChangeEvent } from "react-native";
import MapView, { Marker, Polyline, PROVIDER_DEFAULT, PROVIDER_GOOGLE } from "react-native-maps";
import Svg, { Circle, Polyline as SvgLine } from "react-native-svg";
import { services } from "@/lib/env";
import { mapColours, radius } from "@/ui";

const LINE = mapColours.line;

/**
 * The member's own route, whole: only they see it here. Apple Maps on iPhone. On Android a Google map once a Maps key
 * is set (app.config.ts); without one, the route is drawn as an outline.
 */
export function RouteMap({ route, height = 260, dark = true }: { route: ReadonlyArray<[number, number]>; height?: number; dark?: boolean }) {
  const useMap = Platform.OS === "ios" || services.androidMapsKey !== "";
  if (route.length < 2) return null;
  return (
    <View style={{ height, borderRadius: radius.inner, overflow: "hidden", backgroundColor: mapColours.ground[dark ? "dark" : "light"] }} accessible accessibilityLabel={t("screens:run.routeMap.mapOfYourRoute")}>
      {useMap ? <NativeMap route={route} dark={dark} /> : <RouteOutline route={route} />}
    </View>
  );
}

function NativeMap({ route, dark }: { route: ReadonlyArray<[number, number]>; dark: boolean }) {
  const coords = route.map(([latitude, longitude]) => ({ latitude, longitude }));
  const lats = route.map((p) => p[0]);
  const lngs = route.map((p) => p[1]);
  const region = {
    latitude: (Math.min(...lats) + Math.max(...lats)) / 2,
    longitude: (Math.min(...lngs) + Math.max(...lngs)) / 2,
    latitudeDelta: Math.max(0.004, (Math.max(...lats) - Math.min(...lats)) * 1.5),
    longitudeDelta: Math.max(0.004, (Math.max(...lngs) - Math.min(...lngs)) * 1.5),
  };
  return (
    <MapView
      style={{ flex: 1 }}
      provider={Platform.OS === "android" ? PROVIDER_GOOGLE : PROVIDER_DEFAULT}
      initialRegion={region}
      userInterfaceStyle={dark ? "dark" : "light"}
      showsPointsOfInterests={false}
      pitchEnabled={false}
      rotateEnabled={false}
      toolbarEnabled={false}
    >
      <Polyline coordinates={coords} strokeColor={LINE} strokeWidth={5} lineCap="round" lineJoin="round" />
      <Marker coordinate={coords[0]!} pinColor={mapColours.start} title={t("screens:run.routeMap.start")} tracksViewChanges={false} />
      <Marker coordinate={coords[coords.length - 1]!} pinColor={mapColours.finish} title={t("screens:run.routeMap.finish")} tracksViewChanges={false} />
    </MapView>
  );
}

/** The route's shape with no map under it. A loop (`loop`) starts and finishes in one place: only its start dot. */
export function RouteOutline({ route, colour = LINE, padding = 20, loop = false }: { route: ReadonlyArray<[number, number]>; colour?: string; padding?: number; loop?: boolean }) {
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const onLayout = (e: LayoutChangeEvent) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const pts = box ? routeOutline(route, { w: box.w - padding * 2, h: box.h - padding * 2 }).map(([x, y]): [number, number] => [x + padding, y + padding]) : [];
  return (
    <View style={{ flex: 1 }} onLayout={onLayout}>
      {box && pts.length > 1 ? (
        <Svg width={box.w} height={box.h}>
          <SvgLine points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke={colour} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx={pts[0]![0]} cy={pts[0]![1]} r={7} fill={mapColours.start} />
          {loop ? null : <Circle cx={pts[pts.length - 1]![0]} cy={pts[pts.length - 1]![1]} r={7} fill={mapColours.finish} />}
        </Svg>
      ) : null}
    </View>
  );
}
