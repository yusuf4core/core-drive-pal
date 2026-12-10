import Svg, { Defs, FeDropShadow, Filter, G, Path } from "react-native-svg";
import { CORE_ICON_PATHS, HEX_FILLED, ICON_BOX } from "@/components/icon-paths";
import { useColours, type CoreKey } from "@/ui";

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

/**
 * The + Log mark: a filled rounded hexagon with a white plus. `size` is the height. `shadow` draws a soft shadow in
 * that colour inside the SVG, which follows the hexagon's shape. A view shadow on a transparent view is costly on
 * iOS. The canvas grows by the shadow's room on each side, with negative margins so the layout does not change.
 */
export function LogHex({ size = 60, colour, shadow }: { size?: number; colour: string; shadow?: string }) {
  const arm = 46;
  const cx = ICON_BOX.width / 2;
  const cy = ICON_BOX.height / 2;
  const room = shadow ? 18 : 0;
  const unit = ICON_BOX.height / size;
  const pad = room * unit;
  const box = shadow ? `${-pad} ${-pad} ${ICON_BOX.width + 2 * pad} ${ICON_BOX.height + 2 * pad}` : VIEW_BOX;
  return (
    <Svg width={size * ASPECT + 2 * room} height={size + 2 * room} viewBox={box} accessible={false} style={room ? { margin: -room } : undefined}>
      {shadow ? (
        <Defs>
          <Filter id="log-shadow" x="-30%" y="-30%" width="160%" height="170%">
            <FeDropShadow dx={0} dy={5 * unit} stdDeviation={5 * unit} floodColor={shadow} floodOpacity={0.35} />
          </Filter>
        </Defs>
      ) : null}
      <G filter={shadow ? "url(#log-shadow)" : undefined}>
        <Path d={HEX_FILLED} fill={colour} />
      </G>
      <Path d={`M${cx - arm} ${cy}H${cx + arm}M${cx} ${cy - arm}V${cy + arm}`} stroke="#ffffff" strokeWidth={20} strokeLinecap="round" fill="none" />
    </Svg>
  );
}
