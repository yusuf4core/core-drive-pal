import Svg, { Circle, Defs, Path, RadialGradient, Stop } from "react-native-svg";
import { CORE_ICON_PATHS, HEX_FILLED, ICON_BOX } from "@/components/icon-paths";
import { type CoreKey, fixed, useColours } from "@/ui";

const VIEW_BOX = `0 0 ${ICON_BOX.width} ${ICON_BOX.height}`;
const ASPECT = ICON_BOX.width / ICON_BOX.height;

/** A core’s brand icon (hexagon and glyph), in that core’s colour unless another is given. `size` is the height. */
export function CoreIcon({ core, size = 24, colour }: { core: CoreKey; size?: number; colour?: string }) {
  const c = useColours();
  return (
    <Svg width={size * ASPECT} height={size} viewBox={VIEW_BOX} accessible={false}>
      {CORE_ICON_PATHS[core].map((d) => <Path key={d.slice(0, 24)} d={d} fill={colour ?? c.core[core]} />)}
    </Svg>
  );
}

/** Room around the hexagon for its glow or shadow, in points. Both have faded out by here, inside the screen's edge. */
const LIFT_ROOM = 24;

/**
 * The + Log mark: a filled rounded hexagon with a white plus. `size` is the height. `lift` sets it off from what is
 * behind: a purple glow in dark mode, or a soft grey shadow in light. Both are drawn inside the SVG, because a view
 * shadow on a transparent view is costly on iOS. The canvas grows by LIFT_ROOM on each side, with negative margins
 * so the layout does not change.
 */
export function LogHex({ size = 60, colour, lift }: { size?: number; colour: string; lift?: { kind: "glow"; colour: string } | { kind: "shadow" } }) {
  const arm = 46;
  const cx = ICON_BOX.width / 2;
  const cy = ICON_BOX.height / 2;
  const room = lift ? LIFT_ROOM : 0;
  const unit = ICON_BOX.height / size;
  const pad = room * unit;
  const width = ICON_BOX.width + 2 * pad;
  const height = ICON_BOX.height + 2 * pad;
  // The shadow falls a little below.
  const drop = 3 * unit;
  return (
    <Svg width={size * ASPECT + 2 * room} height={size + 2 * room} viewBox={`${-pad} ${-pad} ${width} ${height}`} accessible={false} style={room ? { margin: -room } : undefined}>
      {lift?.kind === "glow" ? (
        <>
          <Defs>
            {/* Out to the canvas's nearest edge, where it is fully clear. */}
            <RadialGradient id="log-glow" gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r={width / 2}>
              <Stop offset="0.4" stopColor={lift.colour} stopOpacity={0.5} />
              <Stop offset="0.6" stopColor={lift.colour} stopOpacity={0.28} />
              <Stop offset="0.8" stopColor={lift.colour} stopOpacity={0.08} />
              <Stop offset="1" stopColor={lift.colour} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={cx} cy={cy} r={width / 2} fill="url(#log-glow)" />
        </>
      ) : null}
      {lift?.kind === "shadow" ? (
        <>
          <Defs>
            {/* A gradient, not a blur filter: on iOS the filter spreads past the canvas and is cut off square. */}
            <RadialGradient id="log-shadow" gradientUnits="userSpaceOnUse" cx={cx} cy={cy + drop} r={width / 2}>
              <Stop offset="0.5" stopColor={fixed.black} stopOpacity={0.17} />
              <Stop offset="0.65" stopColor={fixed.black} stopOpacity={0.09} />
              <Stop offset="0.8" stopColor={fixed.black} stopOpacity={0.035} />
              <Stop offset="0.9" stopColor={fixed.black} stopOpacity={0.01} />
              <Stop offset="1" stopColor={fixed.black} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={cx} cy={cy + drop} r={width / 2} fill="url(#log-shadow)" />
        </>
      ) : null}
      <Path d={HEX_FILLED} fill={colour} />
      <Path d={`M${cx - arm} ${cy}H${cx + arm}M${cx} ${cy - arm}V${cy + arm}`} stroke={fixed.white} strokeWidth={20} strokeLinecap="round" fill="none" />
    </Svg>
  );
}
