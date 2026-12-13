import Svg, { Path } from "react-native-svg";

// The 4Core mark. Its outline lives in core (launch-mark.ts), as in apps/site/public/favicon.svg.
import { FOUR_PATH } from "@4core/core/launch-mark";

export { FOUR_PATH };

export function FourMark({ size = 24, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="20 20 800 802" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path fill={color} d={FOUR_PATH} />
    </Svg>
  );
}
