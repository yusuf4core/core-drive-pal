import { useState, type ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, { type CSSStyle } from "react-native-reanimated";
import { useReduceMotion } from "@/lib/motion";
import { duration, EASE_OUT_CSS } from "./motion";
import { touch } from "./tokens";

type Props = Omit<PressableProps, "style" | "children"> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** How far it shrinks while held. 0.97 for buttons, 0.98 for large cards. */
  scale?: number;
  /** The visual size, to grow the hit area to the 48pt floor when it is smaller. */
  visualSize?: number;
};

/**
 * Press feedback for every tappable surface: a slight scale on press-in, back on release, 120 ms. A CSS transition
 * on the UI thread, so it never waits on JavaScript. With Reduce Motion it dims a little instead of moving.
 */
/**
 * Style keys that place the button among its siblings: they go on the touch area, the rest on what scales. Every
 * position key is here, start and end included (tests/pressable-scale.test.ts): one left out lands on the inner view as
 * a nudge, and an absolute button jumps to the leading edge.
 */
const OUTER = new Set([
  "flex",
  "flexGrow",
  "flexShrink",
  "flexBasis",
  "alignSelf",
  "width",
  "minWidth",
  "maxWidth",
  "margin",
  "marginTop",
  "marginBottom",
  "marginStart",
  "marginEnd",
  "marginLeft",
  "marginRight",
  "marginBlock",
  "marginBlockStart",
  "marginBlockEnd",
  "marginInline",
  "marginInlineStart",
  "marginInlineEnd",
  "marginHorizontal",
  "marginVertical",
  "position",
  "top",
  "left",
  "right",
  "bottom",
  "start",
  "end",
  "inset",
  "insetBlock",
  "insetBlockStart",
  "insetBlockEnd",
  "insetInline",
  "insetInlineStart",
  "insetInlineEnd",
  "zIndex",
]);

function split(style: StyleProp<ViewStyle>): { outer: ViewStyle; inner: ViewStyle } {
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>;
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(flat)) (OUTER.has(k) ? outer : inner)[k] = v;
  // A button told to grow fills the space its touch area was given.
  if (outer["flex"] !== undefined || outer["flexGrow"] !== undefined) inner["flexGrow"] = 1;
  return { outer: outer as ViewStyle, inner: inner as ViewStyle };
}

export function PressableScale({
  children,
  style,
  scale = 0.97,
  visualSize,
  disabled,
  ...rest
}: Props) {
  const [pressed, setPressed] = useState(false);
  const still = useReduceMotion();
  const { outer, inner } = split(style);
  const slop = visualSize && visualSize < touch ? Math.ceil((touch - visualSize) / 2) : undefined;
  return (
    <Pressable
      {...rest}
      disabled={disabled}
      style={outer}
      hitSlop={rest.hitSlop ?? slop}
      pressRetentionOffset={16}
      onPressIn={(e) => {
        setPressed(true);
        rest.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setPressed(false);
        rest.onPressOut?.(e);
      }}
    >
      <Animated.View
        style={
          {
            ...inner,
            transform: [{ scale: pressed && !still && !disabled ? scale : 1 }],
            opacity:
              pressed && still && !disabled ? 0.75 : ((inner.opacity as number | undefined) ?? 1),
            transitionProperty: ["transform", "opacity"],
            transitionDuration: duration.press,
            transitionTimingFunction: EASE_OUT_CSS,
          } as CSSStyle<ViewStyle>
        }
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}
