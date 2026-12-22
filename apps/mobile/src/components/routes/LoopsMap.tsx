import { t } from "@/lib/i18n";
import type { RoutePoint } from "@4core/core/route-suggest";
import { Platform, View } from "react-native";
import MapView, { Marker, Polyline, PROVIDER_DEFAULT, PROVIDER_GOOGLE } from "react-native-maps";
import { RouteOutline } from "@/components/run/RouteMap";
import { services } from "@/lib/env";
import { mapColours, radius, space, Text } from "@/ui";

/**
 * Suggested loops on a map: the chosen one in the route colour on top, the others thinner and quieter beneath it.
 * Apple Maps on iPhone; on Android a Google map once a Maps key is set, otherwise the chosen loop as an outline.
 * The OpenStreetMap credit sits under it wherever a suggestion is shown.
 */
export function LoopsMap({ loops, selected = 0, height = 220, dark, label, showsMe = false, quiet }: { loops: ReadonlyArray<ReadonlyArray<RoutePoint>>; selected?: number; height?: number; dark: boolean; label: string; showsMe?: boolean; quiet: string }) {
  const useMap = Platform.OS === "ios" || services.androidMapsKey !== "";
  const chosen = loops[selected] ?? loops[0];
  if (!chosen || chosen.length < 2) return null;
  return (
    <View style={{ gap: space.xs }}>
      <View style={{ height, borderRadius: radius.inner, borderCurve: "continuous", overflow: "hidden", backgroundColor: mapColours.ground[dark ? "dark" : "light"] }} accessible accessibilityRole="image" accessibilityLabel={label}>
        {useMap ? <NativeLoops loops={loops} selected={selected} dark={dark} showsMe={showsMe} quiet={quiet} /> : <RouteOutline route={chosen} />}
      </View>
      <Text variant="caption" style={{ color: quiet }} accessibilityLabel={t("routes:attribution")}>{t("routes:attribution")}</Text>
    </View>
  );
}

function NativeLoops({ loops, selected, dark, showsMe, quiet }: { loops: ReadonlyArray<ReadonlyArray<RoutePoint>>; selected: number; dark: boolean; showsMe: boolean; quiet: string }) {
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
  const chosen = coords(loops[selected] ?? loops[0]!);
  return (
    <MapView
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
      {loops.map((route, i) => (i === selected ? null : <Polyline key={i} coordinates={coords(route)} strokeColor={quiet} strokeWidth={3} lineCap="round" lineJoin="round" />))}
      <Polyline coordinates={chosen} strokeColor={mapColours.line} strokeWidth={5} lineCap="round" lineJoin="round" />
      <Marker coordinate={chosen[0]!} pinColor={mapColours.start} title={t("screens:run.routeMap.start")} tracksViewChanges={false} />
    </MapView>
  );
}
