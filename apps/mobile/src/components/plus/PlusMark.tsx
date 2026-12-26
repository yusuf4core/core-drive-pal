// The 4Core Plus mark, drawn from mark.ts. `height` in points: about 40 at the top of the paywall, 14 to 18 on a card
// or a row (where the wide options draw their compact form). Until the owner picks an option (PLUS_MARK_PICK is null)
// it draws nothing: where a `label` is given, the label is shown as a plain heading in its place, so a card that used
// the mark as its title keeps a title. With a mark, the label is what a screen reader says; without one the mark is
// hidden from screen readers, because the words beside it already say 4Core Plus.
import { FOUR_PATH } from "@4core/core/launch-mark";
import Svg, { G, Image as SvgImage, Path } from "react-native-svg";
import { Text } from "@/ui/Text";
import { useScheme, type Scheme } from "@/ui/theme";
import { compactAt, PLUS_MARK_PICK, plusMark, type PlusMarkOption } from "./mark";

/** The 4Core wordmark artwork, unchanged: the same files as the site and the share cards. */
const LOGOS = { black: require("../../../assets/images/logo-black.png"), white: require("../../../assets/images/logo-white.png") };

type Props = { height?: number; option?: PlusMarkOption | null; scheme?: Scheme; label?: string };

export function PlusMark({ height = 18, option = PLUS_MARK_PICK, scheme, label }: Props) {
  const own = useScheme();
  if (!option) return label ? <Text variant="heading">{label}</Text> : null;
  const d = plusMark(option, scheme ?? own, compactAt(height));
  const width = (d.width / d.height) * height;
  const a11y = label
    ? { accessible: true, accessibilityRole: "image" as const, accessibilityLabel: label }
    : { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" as const };
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${d.width} ${d.height}`} {...a11y}>
      {d.parts.map((p, i) =>
        p.kind === "logo" ? (
          <SvgImage key={i} href={LOGOS[p.ink]} x={p.x} y={p.y} width={p.width} height={p.height} />
        ) : p.kind === "four" ? (
          <G key={i} transform={p.transform}>
            <Path d={FOUR_PATH} fill={p.fill} />
          </G>
        ) : (
          <Path key={i} d={p.d} fill={p.fill} transform={p.transform} />
        ),
      )}
    </Svg>
  );
}
