// A route's shape with no map under it: drawing only (react-native-svg), so development previews can draw it too.
import { routeOutline } from "@4core/core/gps-run";
import { useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, Polyline as SvgLine } from "react-native-svg";
import { mapColours } from "@/ui";

/** The route's shape with no map under it. A loop (`loop`) starts and finishes in one place: only its start dot. */
export function RouteOutline({ route, colour = mapColours.line, padding = 20, loop = false }: { route: ReadonlyArray<[number, number]>; colour?: string; padding?: number; loop?: boolean }) {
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
