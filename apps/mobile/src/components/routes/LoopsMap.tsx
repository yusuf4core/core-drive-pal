import { t } from "@/lib/i18n";
import type { RoutePoint } from "@4core/core/route-suggest";
import { createContext, useContext, type ComponentType } from "react";
import { View } from "react-native";
import { RouteOutline } from "@/components/run/RouteOutline";
import { fixed, immersive, mapColours, palette, radius, routeLines, space, Text } from "@/ui";

/**
 * The route colours on a map, from the tokens (routeLines). In both themes the chosen route is the mark purple on a
 * halo (white in light, black in dark), so it reads on any tile, parks included; the other routes are thinner and
 * quieter under it. Badges carry each route's number.
 */
export const lines = {
  light: { ...routeLines.light, badge: palette.light.surface, badgeText: palette.light.text, onChosen: palette.light.onAccent },
  dark: { ...routeLines.dark, badge: immersive.surface, badgeText: immersive.text, onChosen: fixed.black },
} as const;

export const WIDTH = { other: 3, halo: 9, chosen: 5 } as const;

export type NativeLoopsProps = { loops: ReadonlyArray<ReadonlyArray<RoutePoint>>; selected: number; dark: boolean; showsMe: boolean; numbered: boolean };

/**
 * The real map under the routes (NativeLoops.tsx, react-native-maps), given by RouteMapProvider on the real screens.
 * Without one, as in the development preview, the chosen route is drawn as an outline, as on Android with no Maps key.
 */
export const NativeMapContext = createContext<ComponentType<NativeLoopsProps> | null>(null);

/**
 * Suggested routes on a map: the chosen one on top in the route colour, the others thinner and quieter beneath it,
 * each with its number from the list at its far point (so Route 2 is told from Route 3 without colour). Apple Maps on
 * iPhone; on Android a Google map once a Maps key is set, otherwise (or with no RouteMapProvider) the chosen route as an
 * outline. The OpenStreetMap credit sits under it wherever a suggestion is shown. `textCap` caps the credit's text size (the live screen: 1.3).
 */
export function LoopsMap({ loops, selected = 0, height = 180, dark, label, showsMe = false, quiet, numbered = false, textCap }: { loops: ReadonlyArray<ReadonlyArray<RoutePoint>>; selected?: number; height?: number; dark: boolean; label: string; showsMe?: boolean; quiet: string; numbered?: boolean; textCap?: number }) {
  const NativeLoops = useContext(NativeMapContext);
  const chosen = loops[selected] ?? loops[0];
  const colours = lines[dark ? "dark" : "light"];
  if (!chosen || chosen.length < 2) return null;
  return (
    <View style={{ gap: space.xs }}>
      <View style={{ height, borderRadius: radius.inner, borderCurve: "continuous", overflow: "hidden", backgroundColor: mapColours.ground[dark ? "dark" : "light"] }} accessible accessibilityRole="image" accessibilityLabel={label}>
        {NativeLoops ? <NativeLoops loops={loops} selected={selected} dark={dark} showsMe={showsMe} numbered={numbered} /> : <RouteOutline route={chosen} colour={colours.chosen} loop />}
      </View>
      <Text variant="caption" maxFontSizeMultiplier={textCap} style={{ color: quiet }} accessibilityLabel={t("routes:attribution")}>{t("routes:attribution")}</Text>
    </View>
  );
}
