// Motion tokens. Most transitions take 150 to 350 ms. Every animation reads Reduce Motion (lib/motion.ts) and falls
// back to a cross-fade or no movement. Values from the animate-expo skill: strong ease-out for UI, never ease-in.
import { cubicBezier, Easing } from "react-native-reanimated";

export const ease = {
  /** Entering, exiting, and the default. */
  out: Easing.bezier(0.23, 1, 0.32, 1),
  /** Something moving on screen. */
  inOut: Easing.bezier(0.77, 0, 0.175, 1),
} as const;

/** ease.out for Reanimated CSS transitions, which take their own cubicBezier, not a CSS string. */
export const EASE_OUT_CSS = cubicBezier(0.23, 1, 0.32, 1);

export const duration = {
  /** Press feedback. */
  press: 120,
  /** A chip, toggle or small state change. */
  small: 180,
  /** A list item arriving or leaving, a cross-fade. */
  item: 250,
  /** A card or panel. */
  panel: 320,
} as const;

/** Spring configs in Apple's two parameters. Bounce only after a gesture or a celebration. */
export const spring = {
  settle: { duration: 400, dampingRatio: 1 },
  sheet: { duration: 300, dampingRatio: 0.8 },
  pop: { duration: 350, dampingRatio: 0.7 },
} as const;

/** Stagger between items arriving together. */
export const STAGGER_MS = 40;
