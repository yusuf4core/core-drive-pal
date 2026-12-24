// The 4Core Plus mark, drawn from mark.ts. `height` in points: about 40 at the top of the paywall, 18 on a card. Hidden
// from screen readers unless given a label: where it shows, the words beside it already say 4Core Plus.
import { FOUR_PATH } from "@4core/core/launch-mark";
import Svg, { G, Path, Rect, Text as SvgText } from "react-native-svg";
import { useScheme } from "@/ui";
import type { Scheme } from "@/ui/theme";
import { PLUS_MARK_OPTION, plusMark, type PlusMarkOption } from "./mark";

export function PlusMark({ height = 18, option = PLUS_MARK_OPTION, scheme, label }: { height?: number; option?: PlusMarkOption; scheme?: Scheme; label?: string }) {
  const own = useScheme();
  const d = plusMark(option, scheme ?? own);
  const width = (d.width / d.height) * height;
  const a11y = label
    ? { accessible: true, accessibilityRole: "image" as const, accessibilityLabel: label }
    : { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" as const };
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${d.width} ${d.height}`} {...a11y}>
      {/* The 4Core mark, unchanged: its own 800 box from (20, 20), scaled into the first 100 by 100. */}
      <G transform="scale(0.125) translate(-20 -20)">
        <Path d={FOUR_PATH} fill={d.four.fill} />
      </G>
      {d.rects.map((r, i) => (
        <Rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} rx={r.r} ry={r.r} fill={r.fill} />
      ))}
      {d.words.map((w) => (
        <SvgText
          key={w.text}
          x={w.x}
          y={w.y}
          fontSize={w.size}
          fontFamily={w.family}
          fill={w.fill}
          letterSpacing={w.letterSpacing}
          textAnchor={w.anchor}
          // A slant about the word's own baseline, so it leans like the 4 without moving.
          transform={w.skewX ? `translate(${w.x} ${w.y}) skewX(${w.skewX}) translate(${-w.x} ${-w.y})` : undefined}
        >
          {w.text}
        </SvgText>
      ))}
    </Svg>
  );
}
