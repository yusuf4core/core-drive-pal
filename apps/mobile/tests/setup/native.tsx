// Every stand-in for native code that the component tests need, in one place. Bun loads this file before any test
// (bunfig.toml at the root and in apps/mobile: [test] preload), so a component under test gets these modules instead of
// the real ones. React Native's own JavaScript is Flow and talks to native modules, so it cannot run under `bun test`;
// what stands in here is the smallest version that keeps the contract the app relies on:
//
// - react-native: host components with React Native's host names (View, Text, TextInput, RCTSwitch, Modal), so React
//   Native Testing Library reads roles, labels and states as it does on a phone. Pressable keeps Pressable's own
//   accessibility rules (disabled joins accessibilityState) and Pressability's touch contract: a disabled one refuses
//   the touch, so its onPress never runs. Platform, AccessibilityInfo, I18nManager, the colour scheme and the window
//   size are switches the tests set (below).
// - react-native-reanimated: Animated.View is a plain View, shared values hold their value, and the layout animation
//   builders say what they are ({ kind: "FadeIn", duration: 180 }), so a test can see which motion was chosen.
// - react-native-safe-area-context, react-native-keyboard-controller and react-native-svg: plain Views.
// - react-native-screens: FullWindowOverlay draws its children in place.
// - expo-font: fonts are loaded at once, and a font file is its path. expo-haptics: each haptic is recorded.
// - @/lib/prefs: the member's settings, in memory, starting from the app's own defaults (packages/core/preferences).
// - expo-router: only `router`, which records each navigate, dismissTo and push (routerCalls), and answers canDismiss
//   (setCanDismiss). @/lib/push: only openTogether, which does nothing. Both for lib/inbox-open.ts and
//   lib/squad-section.ts (inbox-squad-section.test.ts).
//
// Nothing here is used by the app. A stand-in is only built when a test imports its module, so tests that read source
// files are unchanged. Add a stand-in here, never in a test file, and only for a module a component really imports.
// Bun applies a mock.module to the whole run, so one in a test file would replace these for every file after it, and
// tests would pass or fail by file order (tests/setup-guard.test.ts fails on one). Switch the platform with
// setPlatform below instead.
// How to write a component test: apps/mobile/tests/README.md.
import { afterEach, beforeEach, expect, mock } from "bun:test";
import { resolve } from "node:path";
import { createElement, useState, useSyncExternalStore, type ReactNode } from "react";
import { defaultPrefs, type Prefs } from "@4core/core/preferences";

// ---------------------------------------------------------------------------------------------------------------
// The switches a test sets. All of them go back to these values before every test.

type NativeState = {
  os: "ios" | "android";
  reduceMotion: boolean;
  boldText: boolean;
  increaseContrast: boolean;
  screenReader: boolean;
  rtl: boolean;
  scheme: "light" | "dark";
  fontScale: number;
};

const initial: NativeState = {
  os: "ios",
  reduceMotion: false,
  boldText: false,
  increaseContrast: false,
  screenReader: false,
  rtl: false,
  scheme: "light",
  fontScale: 1,
};

export const native: NativeState = { ...initial };

/** What the app asked VoiceOver to say (announceForAccessibility), in order. */
export const announcements: string[] = [];
/** Elements the app moved screen reader focus to (sendAccessibilityEvent "focus"), in order. */
export const focusMoves: unknown[] = [];
/** Haptics the app played (expo-haptics), in order: "selection", "impact:light", "notification:success". */
export const haptics: string[] = [];
/** Where the app went with expo-router's router, in order: { navigate: to }, { dismissTo: to } or { push: to }. */
export const routerCalls: unknown[] = [];
type RouteFollower = (call: "navigate" | "dismissTo" | "push", to: unknown) => void;
let followRoute: RouteFollower | null = null;
/** Lets a test keep its own model of the route as the app navigates. Cleared before every test. */
export function setRouteFollower(follow: RouteFollower | null): void {
  followRoute = follow;
}
let canDismissNow = false;
/** What router.canDismiss() answers (something open above the tabs). False until a test says otherwise. */
export function setCanDismiss(value: boolean): void {
  canDismissNow = value;
}

type A11yEvent = "reduceMotionChanged" | "boldTextChanged" | "darkerSystemColorsChanged" | "highTextContrastChanged" | "screenReaderChanged";
const a11yListeners = new Map<A11yEvent, Set<(value: boolean) => void>>();
const emit = (event: A11yEvent, value: boolean) => {
  for (const l of a11yListeners.get(event) ?? []) l(value);
};

/** Turns the phone's Reduce Motion on or off, as the Settings app would, telling every screen that listens. */
export function setReduceMotion(on: boolean): void {
  native.reduceMotion = on;
  emit("reduceMotionChanged", on);
}

/** Turns the phone's Bold Text on or off. */
export function setBoldText(on: boolean): void {
  native.boldText = on;
  emit("boldTextChanged", on);
}

/** Which phone the test runs on. Platform.OS reads it at call time. */
export function setPlatform(os: "ios" | "android"): void {
  native.os = os;
}

// ---------------------------------------------------------------------------------------------------------------
// The member's settings (@/lib/prefs), in memory.

let prefs: Prefs = defaultPrefs("GB");
const prefListeners = new Set<() => void>();

/** Changes the member's settings, as Settings > Appearance would. */
export function setTestPrefs(change: Partial<Prefs>): void {
  prefs = { ...prefs, ...change };
  for (const l of prefListeners) l();
}

const usePrefs = (): Prefs =>
  useSyncExternalStore(
    (l) => {
      prefListeners.add(l);
      return () => prefListeners.delete(l);
    },
    () => prefs,
  );

function reset(): void {
  Object.assign(native, initial);
  announcements.length = 0;
  focusMoves.length = 0;
  haptics.length = 0;
  routerCalls.length = 0;
  followRoute = null;
  canDismissNow = false;
  prefs = defaultPrefs("GB");
  // Hooks that keep their own copy of a setting (lib/motion.ts, ui/system-settings.ts) hear it go back too.
  emit("reduceMotionChanged", false);
  emit("boldTextChanged", false);
  emit("darkerSystemColorsChanged", false);
  emit("highTextContrastChanged", false);
  emit("screenReaderChanged", false);
}

// ---------------------------------------------------------------------------------------------------------------
// react-native

type Props = Record<string, unknown> & { children?: ReactNode };
type Style = Record<string, unknown>;

/** A component that draws the host element React Native draws for it, with the props it was given. */
function host(name: string) {
  const Component = (props: Props) => createElement(name, props);
  Component.displayName = name;
  return Component;
}

function flatten(style: unknown): Style | undefined {
  if (!style) return undefined;
  if (Array.isArray(style)) {
    let out: Style | undefined;
    for (const s of style) {
      const flat = flatten(s);
      if (flat) out = { ...(out ?? {}), ...flat };
    }
    return out;
  }
  return style as Style;
}

const StyleSheet = {
  create: <T,>(styles: T): T => styles,
  flatten,
  compose: (a: unknown, b: unknown) => (a && b ? [a, b] : (a ?? b)),
  hairlineWidth: 1,
  absoluteFill: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
  absoluteFillObject: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
};

const Platform = {
  get OS() {
    return native.os;
  },
  Version: 26,
  select<T>(choices: Partial<Record<"ios" | "android" | "native" | "default", T>>): T | undefined {
    return native.os in choices ? choices[native.os] : (choices.native ?? choices.default);
  },
};

const AccessibilityInfo = {
  isReduceMotionEnabled: () => Promise.resolve(native.reduceMotion),
  isBoldTextEnabled: () => Promise.resolve(native.boldText),
  isDarkerSystemColorsEnabled: () => Promise.resolve(native.increaseContrast),
  isHighTextContrastEnabled: () => Promise.resolve(native.increaseContrast),
  isScreenReaderEnabled: () => Promise.resolve(native.screenReader),
  addEventListener(event: A11yEvent, listener: (value: boolean) => void) {
    const set = a11yListeners.get(event) ?? new Set();
    set.add(listener);
    a11yListeners.set(event, set);
    return { remove: () => set.delete(listener) };
  },
  announceForAccessibility: (text: string) => void announcements.push(text),
  announceForAccessibilityWithOptions: (text: string) => void announcements.push(text),
  sendAccessibilityEvent: (node: unknown, event: string) => {
    if (event === "focus") focusMoves.push(node);
  },
  setAccessibilityFocus: (node: unknown) => void focusMoves.push(node),
};

/**
 * Pressable: the host View it draws, with Pressable's accessibility props (disabled joins accessibilityState, it is
 * accessible unless told not to be) and Pressability's touch contract. A touch starts only when it is not disabled
 * (onStartShouldSetResponder), so a disabled Pressable never calls onPressIn, onPressOut or onPress.
 */
function Pressable({ disabled, accessible, accessibilityState, onPress, onPressIn, onPressOut, onLongPress, style, children, ...rest }: Props) {
  const [pressed, setPressed] = useState(false);
  const state = disabled != null ? { ...(accessibilityState as object), disabled } : accessibilityState;
  const call = (fn: unknown, e: unknown) => (typeof fn === "function" ? fn(e) : undefined);
  return createElement(
    "View",
    {
      ...rest,
      accessible: accessible !== false,
      accessibilityState: state,
      onStartShouldSetResponder: () => !disabled,
      onResponderGrant: (e: unknown) => {
        setPressed(true);
        call(onPressIn, e);
      },
      onResponderRelease: (e: unknown) => {
        setPressed(false);
        call(onPressOut, e);
        call(onPress, e);
      },
      onResponderTerminate: (e: unknown) => {
        setPressed(false);
        call(onPressOut, e);
      },
      onLongPress: disabled ? undefined : onLongPress,
      style: typeof style === "function" ? style({ pressed }) : style,
    },
    typeof children === "function" ? children({ pressed }) : children,
  );
}

/** Switch: React Native's host switch, read as a switch with its value as checked. */
function Switch({ value, disabled, accessibilityState, onValueChange, ...rest }: Props) {
  return createElement("RCTSwitch", {
    accessibilityRole: "switch",
    ...rest,
    value,
    disabled,
    accessibilityState: { ...(accessibilityState as object), checked: value, disabled },
    onValueChange,
  });
}

/** Modal: drawn only while visible, as React Native's own test mock does. */
function Modal({ visible = true, children, ...rest }: Props) {
  if (visible === false) return null;
  return createElement("Modal", { ...rest, visible }, children);
}

const I18nManager = {
  get isRTL() {
    return native.rtl;
  },
  allowRTL: () => undefined,
  forceRTL: () => undefined,
  getConstants: () => ({ isRTL: native.rtl, doLeftAndRightSwapInRTL: true, localeIdentifier: "en_GB" }),
};

const window = () => ({ width: 390, height: 844, scale: 3, fontScale: native.fontScale });

const reactNative = {
  View: host("View"),
  Text: host("Text"),
  TextInput: host("TextInput"),
  Image: host("Image"),
  ScrollView: host("RCTScrollView"),
  ActivityIndicator: host("ActivityIndicator"),
  Pressable,
  Switch,
  Modal,
  StyleSheet,
  Platform,
  AccessibilityInfo,
  I18nManager,
  NativeModules: {},
  Appearance: {
    getColorScheme: () => native.scheme,
    setColorScheme: () => undefined,
    addChangeListener: () => ({ remove: () => undefined }),
  },
  Dimensions: { get: window, addEventListener: () => ({ remove: () => undefined }) },
  PixelRatio: { get: () => 3, getFontScale: () => native.fontScale, roundToNearestPixel: (n: number) => n },
  useColorScheme: () => native.scheme,
  useWindowDimensions: window,
  processColor: (c: unknown) => c,
  // No keyboard opens in a test.
  Keyboard: { addListener: () => ({ remove: () => undefined }), dismiss: () => undefined },
  // src/ui/keyboard.tsx finds a focused field's node: none is ever focused here.
  findNodeHandle: () => null,
  RefreshControl: host("RefreshControl"),
  // Nothing opens outside the app in a test (lib/health-connect.ts imports it for the store link).
  Linking: { openURL: async () => undefined, canOpenURL: async () => false, addEventListener: () => ({ remove: () => undefined }) },
};

mock.module("react-native", () => ({ ...reactNative, default: reactNative }));

// React Native's frame timer (src/ui/keyboard.tsx measures a field on the next frame): no frame is ever drawn here.
globalThis.requestAnimationFrame ??= () => 0;
globalThis.cancelAnimationFrame ??= () => undefined;

// ---------------------------------------------------------------------------------------------------------------
// react-native-reanimated

/** A layout animation builder that says what it is, so a test can see which one a component chose. */
class Motion {
  constructor(
    readonly kind: string,
    readonly config: Record<string, unknown> = {},
  ) {}
  private with(key: string, value: unknown) {
    return new Motion(this.kind, { ...this.config, [key]: value });
  }
  duration(ms: number) {
    return this.with("duration", ms);
  }
  delay(ms: number) {
    return this.with("delay", ms);
  }
  easing(easing: unknown) {
    return this.with("easing", easing);
  }
  springify() {
    return this.with("spring", true);
  }
  withCallback(cb: unknown) {
    return this.with("callback", cb);
  }
}

class Keyframe extends Motion {
  constructor(readonly frames: unknown) {
    super("Keyframe");
  }
}

const builder = (kind: string) => new Motion(kind);
const AnimatedView = host("View");
const animated = {
  View: AnimatedView,
  Text: host("Text"),
  ScrollView: host("RCTScrollView"),
  createAnimatedComponent: <T,>(component: T): T => component,
};

const reanimated = {
  default: animated,
  ...animated,
  useSharedValue<T>(initialValue: T) {
    const [shared] = useState(() => {
      let value = initialValue;
      return {
        get: () => value,
        set: (next: T) => {
          value = next;
        },
        get value() {
          return value;
        },
        set value(next: T) {
          value = next;
        },
      };
    });
    return shared;
  },
  // No time passes in a test: an animation lands on its value at once.
  withTiming: <T,>(toValue: T) => toValue,
  withSpring: <T,>(toValue: T) => toValue,
  withDelay: <T,>(_ms: number, value: T) => value,
  withSequence: <T,>(...values: T[]) => values[values.length - 1],
  withRepeat: <T,>(value: T) => value,
  useAnimatedProps: <T,>(fn: () => T) => fn(),
  useAnimatedStyle: <T,>(fn: () => T) => fn(),
  useDerivedValue: <T,>(fn: () => T) => ({ get: fn, value: fn() }),
  useReducedMotion: () => native.reduceMotion,
  runOnJS: <T,>(fn: T) => fn,
  cancelAnimation: () => undefined,
  Keyframe,
  FadeIn: builder("FadeIn"),
  FadeOut: builder("FadeOut"),
  FadeInDown: builder("FadeInDown"),
  FadeOutUp: builder("FadeOutUp"),
  FadeOutDown: builder("FadeOutDown"),
  LinearTransition: builder("LinearTransition"),
  LayoutAnimationConfig: ({ children }: { children: ReactNode }) => children,
  Easing: {
    bezier: (...points: number[]) => ({ bezier: points }),
    linear: (t: number) => t,
    ease: (t: number) => t,
    in: (e: unknown) => e,
    out: (e: unknown) => e,
    inOut: (e: unknown) => e,
  },
  cubicBezier: (...points: number[]) => ({ cubicBezier: points }),
  ReduceMotion: { System: "system", Always: "always", Never: "never" },
};

mock.module("react-native-reanimated", () => reanimated);

// ---------------------------------------------------------------------------------------------------------------
// Safe area, keyboard and SVG: plain Views.

mock.module("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  SafeAreaProvider: ({ children }: { children: ReactNode }) => children,
  SafeAreaView: host("View"),
  initialWindowMetrics: null,
}));

// The rest is what src/ui/keyboard.tsx imports, so a screen in a SheetScreen (the Plus paywall) can render: no
// keyboard is ever up here.
mock.module("react-native-keyboard-controller", () => ({
  KeyboardAvoidingView: host("View"),
  KeyboardProvider: ({ children }: { children: ReactNode }) => children,
  KeyboardAwareScrollView: host("ScrollView"),
  KeyboardStickyView: host("View"),
  KeyboardToolbar: host("View"),
  KeyboardController: { isVisible: () => false, dismiss: () => Promise.resolve() },
  KeyboardEvents: { addListener: () => ({ remove: () => undefined }) },
  useKeyboardState: <T,>(pick: (s: { isVisible: boolean; height: number }) => T) => pick({ isVisible: false, height: 0 }),
  useReanimatedFocusedInput: () => ({ input: { value: null } }),
}));

const svgNames = ["Svg", "Path", "Circle", "Rect", "Line", "Polyline", "Polygon", "Ellipse", "G", "Defs", "ClipPath", "LinearGradient", "Stop", "Image"];
const svg = Object.fromEntries(svgNames.map((n) => [n, host(n === "Svg" ? "RNSVGSvgView" : `RNSVG${n}`)]));
mock.module("react-native-svg", () => ({ ...svg, default: svg.Svg }));

// Fonts: loaded at once (ui/fonts.ts and the font packages import expo-font, a native module). A font file is its path,
// as Metro makes it an asset reference. A PNG (the 4Core logo in the Plus mark) is its path too.
Bun.plugin({
  name: "font files",
  setup(build) {
    build.onLoad({ filter: /\.(ttf|otf|png)$/ }, ({ path }) => ({ exports: { default: path }, loader: "object" }));
  },
});
// The toast's own window above everything on iOS: here its children are drawn in place.
mock.module("react-native-screens", () => ({
  FullWindowOverlay: ({ children }: { children: ReactNode }) => children,
}));

// Haptics: recorded, so a test can check one is played (src/lib/haptics.ts).
mock.module("expo-haptics", () => ({
  selectionAsync: () => (haptics.push("selection"), Promise.resolve()),
  impactAsync: (style: string) => (haptics.push(`impact:${style}`), Promise.resolve()),
  notificationAsync: (type: string) => (haptics.push(`notification:${type}`), Promise.resolve()),
  ImpactFeedbackStyle: { Light: "light", Medium: "medium", Heavy: "heavy", Soft: "soft", Rigid: "rigid" },
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
}));

// expo-router: the real one needs a navigation tree. Only `router`, recorded (routerCalls) and passed to the test's
// follower, if it set one. `useIsFocused` (src/ui/Screen.tsx): the screen drawn is
// always the one in front. `useNavigation` (SheetScreen): its options go nowhere.
const routed = (call: "navigate" | "dismissTo" | "push") => (to: unknown) => {
  routerCalls.push({ [call]: to });
  followRoute?.(call, to);
};
mock.module("expo-router", () => ({ router: { navigate: routed("navigate"), dismissTo: routed("dismissTo"), push: routed("push"), canDismiss: () => canDismissNow }, useIsFocused: () => true, useNavigation: () => ({ setOptions: () => undefined }) }));

mock.module("expo-font", () => ({
  useFonts: () => [true, null],
  loadAsync: () => Promise.resolve(),
  isLoaded: () => true,
}));

// ---------------------------------------------------------------------------------------------------------------
// The app's own settings store (it reads the phone's storage and the account, which a component test has neither).

mock.module(resolve(import.meta.dir, "../../src/lib/prefs.ts"), () => ({
  usePrefs,
  useUnits: () => usePrefs().units,
  useWeekSetting: () => ({ weekStart: prefs.units.weekStart, weekStartSince: prefs.units.weekStartSince }),
  currentWeekSetting: () => ({ weekStart: prefs.units.weekStart, weekStartSince: prefs.units.weekStartSince }),
  usePrefsReady: () => true,
  currentPrefs: () => prefs,
  setPrefs: setTestPrefs,
  PrefsSync: () => null,
  phoneRegion: () => "GB",
}));

// The phone side of pushes needs Expo Notifications and the account: only openTogether, doing nothing (lib/inbox-open.ts).
mock.module(resolve(import.meta.dir, "../../src/lib/push.ts"), () => ({ openTogether: async () => undefined }));

// ---------------------------------------------------------------------------------------------------------------
// React Native Testing Library, loaded after the stand-ins above (it reads StyleSheet and Platform from react-native).
// Bun keeps one module cache for the whole run, so the library's own per-file set-up (its main entry registers
// cleanup in the first file that loads it, and no other) is done here once instead, for every test file: its
// matchers (toBeDisabled, toHaveAccessibleName...), React's act environment, and cleanup after each test.

const { cleanup } = await import("@testing-library/react-native/pure");
const { default: _cjs, ...matchers } = await import("@testing-library/react-native/matchers");
expect.extend(matchers as never);
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Every test starts from the same phone, with nothing left on screen from the test before.
beforeEach(reset);
afterEach(() => cleanup());
