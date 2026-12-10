import Svg, { Path } from "react-native-svg";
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

/** The + Log mark: a filled rounded hexagon with a white plus. `size` is the height. */
export function LogHex({ size = 60, colour }: { size?: number; colour: string }) {
  const arm = 46;
  const cx = ICON_BOX.width / 2;
  const cy = ICON_BOX.height / 2;
  return (
    <Svg width={size * ASPECT} height={size} viewBox={VIEW_BOX} accessible={false}>
      <Path d={HEX_FILLED} fill={colour} />
      <Path d={`M${cx - arm} ${cy}H${cx + arm}M${cx} ${cy - arm}V${cy + arm}`} stroke="#ffffff" strokeWidth={20} strokeLinecap="round" fill="none" />
    </Svg>
  );
}
