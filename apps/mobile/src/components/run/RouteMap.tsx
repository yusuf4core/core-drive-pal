import { t } from "@/lib/i18n";
import { Platform, View } from "react-native";
import MapView, { Marker, Polyline, PROVIDER_DEFAULT, PROVIDER_GOOGLE } from "react-native-maps";
import { RouteOutline } from "./RouteOutline";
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

export { RouteOutline };
