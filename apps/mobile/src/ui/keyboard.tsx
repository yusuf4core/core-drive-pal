// One keyboard behaviour for every screen with text input (react-native-keyboard-controller, provider in the root layout).
// - The focused field always sits above the keyboard, with clear space under it (`KEYBOARD_GAP`).
// - Buttons pinned to the bottom of a screen join the scrolling form while the keyboard is up, so they never cover it,
//   and always at accessibility text sizes, where a pinned footer would take most of the screen (`useFooterInForm`).
// - Tapping outside a field, or dragging the form down, puts the keyboard away.
// - Return moves to the next field and the last one submits (`useFieldChain`). Number pads have no Return key, so
//   screens with them add `NumberPadToolbar`: previous, next and Done above the keyboard (before iOS 26, which adds one).
// - From iOS 26 that key floats just above the keyboard and takes every tap in its band, so while it is up the end of
//   the form (its button) is kept clear above it (`useFloatingReturnRoom`, `keyboardRoom` in core).
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode, type Ref, type RefObject } from "react";
import { findNodeHandle, Platform, StyleSheet, TextInput, useWindowDimensions, View, type TextInputProps } from "react-native";
import { KeyboardAwareScrollView, KeyboardController, KeyboardEvents, KeyboardToolbar, useKeyboardState, useReanimatedFocusedInput, type KeyboardAwareScrollViewProps, type KeyboardAwareScrollViewRef, type KeyboardEventData } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FLOATING_RETURN_ROOM, hasFloatingReturn, keyboardMaxGap, keyboardRoom, pinnedFooterBottom, pinnedFooterRoomMs, type KeyboardRoom } from "@4core/core/display";
import { useAnimatedStyle, withTiming } from "react-native-reanimated";
import { useReduceMotion } from "@/lib/motion";
import { ease } from "./motion";
import { palette, space } from "./tokens";

type Input = ComponentRef<typeof TextInput>;

export { KeyboardProvider, KeyboardStickyView, KeyboardAvoidingView } from "react-native-keyboard-controller";

/**
 * Clear space between the focused field and the top of the keyboard: room for the button that usually follows a field
 * (52 high, as `Button`), with a gap either side, so the form's action stays in view while typing. The gaps are a little
 * wider than they look: the glass keyboard draws its rounded top a few points above the frame it reports.
 */
export const KEYBOARD_GAP = space.xxl + 52 + space.xxl;

/** What a ref on KeyboardScroll holds: the scroll view (scrollTo and the rest). */
export type KeyboardScrollRef = KeyboardAwareScrollViewRef;

/** The scroll view for any screen with fields. A drop-in for ScrollView, ref included (scrollTo). */
export function KeyboardScroll({ children, ref, ...props }: KeyboardAwareScrollViewProps & { children?: ReactNode; ref?: Ref<KeyboardAwareScrollViewRef> }) {
  const scroll = useRef<KeyboardAwareScrollViewRef | null>(null);
  const formEnd = useRef<ComponentRef<typeof View> | null>(null);
  const { room, onFormResize } = useFloatingReturnRoom(scroll, formEnd);
  const setRef = useCallback((node: KeyboardAwareScrollViewRef | null) => {
    scroll.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  }, [ref]);
  return (
    <KeyboardAwareScrollView ref={setRef} bottomOffset={room.gap} extraKeyboardSpace={room.extra} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" {...props}>
      {children}
      {/* Where the form ends (its last item, usually the button), measured while a floating Return key is up, and again
          when it moves. Takes no space: it cancels the gap the content puts before it. Only where that key exists (iOS 26 on). */}
      {numberPadHasReturn ? <View ref={formEnd} collapsable={false} pointerEvents="none" onLayout={onFormResize} style={{ height: 0, marginTop: -contentGap(props.contentContainerStyle) }} /> : null}
    </KeyboardAwareScrollView>
  );
}

/** The gap a scroll view's content puts between its children (the form-end marker cancels it). */
function contentGap(style: KeyboardAwareScrollViewProps["contentContainerStyle"]): number {
  const flat = StyleSheet.flatten(style) ?? {};
  const gap = flat.rowGap ?? flat.gap;
  return typeof gap === "number" ? gap : 0;
}

type Measurable = { measureLayout: (relativeTo: never, onSuccess: (x: number, y: number, width: number, height: number) => void, onFail?: () => void) => void; measureInWindow: (callback: (x: number, y: number, width: number, height: number) => void) => void };
type ScrollMethods = { getInnerViewRef?: () => unknown; getNativeScrollRef?: () => unknown };

/** Clear of the native header's bar at the top of a screen that scrolls under it. */
const HEADER_BAR = 52;
const NO_ROOM = { gap: KEYBOARD_GAP, extra: 0 };

/**
 * From iOS 26 a number pad's Return key (Next, Done) floats in a band just above the keyboard, over whatever is
 * there, and takes every tap in that band. While it is up, the end of the form (the button after the fields: Add to
 * Breakfast, Continue) is kept above it (`keyboardRoom` in core): the gap under the focused field reaches down to the
 * end of the form, and the scroll view gets the room to scroll that far. Everywhere else (text keyboards, Android,
 * iOS before 26) the room is `KEYBOARD_GAP`, as it always was.
 *
 * Worked out when the keyboard says it is coming (each field focused sends one), from where the field and the end of
 * the form sit in the content, so the one scroll the keyboard makes carries both. Worked out again when the form
 * moves while that keyboard is up (a field that appears under the focused one), through `onFormResize`.
 */
function useFloatingReturnRoom(scroll: RefObject<KeyboardAwareScrollViewRef | null>, formEnd: RefObject<ComponentRef<typeof View> | null>): { room: KeyboardRoom; onFormResize: () => void } {
  const [room, setRoom] = useState<KeyboardRoom>(NO_ROOM);
  const { height: windowHeight } = useWindowDimensions();
  const { top: safeTop } = useSafeAreaInsets();
  const sizes = useRef({ windowHeight, safeTop });
  sizes.current = { windowHeight, safeTop };
  // The keyboard now up, while it is a number pad with the floating key; null otherwise.
  const up = useRef<KeyboardEventData | null>(null);
  const measureFor = useRef<(e: KeyboardEventData) => void>(() => {});
  useEffect(() => {
    if (!numberPadHasReturn) return;
    let frame = 0;
    const keep = (next: KeyboardRoom) => setRoom((now) => (now.gap === next.gap && now.extra === next.extra ? now : next));
    measureFor.current = (e) => {
      cancelAnimationFrame(frame);
      let tries = 0;
      const measure = () => {
        const field = TextInput.State.currentlyFocusedInput() as unknown as Measurable | null;
        const view = scroll.current as unknown as (ScrollMethods & Measurable) | null;
        const content = (view?.getInnerViewRef?.() ?? null) as Measurable | null;
        const end = formEnd.current as unknown as Measurable | null;
        // A field focused by a tap reaches JavaScript just after the keyboard does: look again next frame. Not found
        // by then, the room is the usual one, never one left from another field.
        if (!field || !view || !content || !end || findNodeHandle(field as never) !== e.target) {
          if (++tries < 10) frame = requestAnimationFrame(measure);
          else keep(NO_ROOM);
          return;
        }
        const native = (view.getNativeScrollRef?.() ?? view) as Measurable;
        field.measureLayout(content as never, (_x, fieldY, _w, fieldHeight) => {
          end.measureLayout(content as never, (_ex, endY) => {
            native.measureInWindow((_sx, top) => {
              const { windowHeight: h, safeTop: st } = sizes.current;
              const visibleTop = Math.max(top, st + HEADER_BAR) + space.md;
              keep(keyboardRoom({ base: KEYBOARD_GAP, keyboardType: e.type, floatingReturn: true, returnKeyType: returnKeyOf(field), toFormEnd: endY - (fieldY + fieldHeight), maxGap: keyboardMaxGap({ windowHeight: h, keyboardHeight: e.height, fieldHeight, visibleTop }) }));
            });
          });
        }, () => keep(NO_ROOM)); // The field is in another scroll view (a sheet over this screen): nothing here changes.
      };
      measure();
    };
    const show = KeyboardEvents.addListener("keyboardWillShow", (e) => {
      up.current = hasFloatingReturn(e.type, true) ? e : null;
      if (up.current) measureFor.current(e);
      else {
        cancelAnimationFrame(frame);
        keep(NO_ROOM);
      }
    });
    // A field focused as a sheet opens (autoFocus) is placed while the sheet still moves: once the keyboard is up, the
    // place is checked again with the room worked out. It does nothing where the form already sits right.
    const shown = KeyboardEvents.addListener("keyboardDidShow", () => {
      if (up.current) scroll.current?.assureFocusedInputVisible();
    });
    // Only forgets the keyboard: the room itself is left as it is, so nothing scrolls as the keyboard goes.
    const hide = KeyboardEvents.addListener("keyboardWillHide", () => {
      up.current = null;
      cancelAnimationFrame(frame);
    });
    return () => {
      cancelAnimationFrame(frame);
      show.remove();
      shown.remove();
      hide.remove();
      measureFor.current = () => {};
    };
  }, [scroll, formEnd]);
  const onFormResize = useCallback(() => {
    if (up.current) measureFor.current(up.current);
  }, []);
  return { room, onFormResize };
}

/**
 * The Return key the focused field asked for: its name, `null` when it asked for none (no floating key then), or
 * `undefined` when React Native does not say (then it is taken to have one).
 */
function returnKeyOf(field: unknown): string | null | undefined {
  const props = (field as { __internalInstanceHandle?: { memoizedProps?: Record<string, unknown> } } | null)?.__internalInstanceHandle?.memoizedProps;
  if (!props) return undefined;
  const key = props.returnKeyType;
  return typeof key === "string" ? key : null;
}

/**
 * How `Screen` makes room for the keyboard: a spacer after its content ("layout"), not the default content inset
 * ("insets"). In insets mode the scroll view also scrolls a list shorter than the screen back as the keyboard hides,
 * even while `enabled` is off, which left Squad scrolled past its large title after typing on a screen over it.
 * Layout mode never does that scroll. Other keyboard scroll views (SheetScreen, StepFrame and the rest) still use
 * insets until a follow-up moves them.
 */
export const SCREEN_KEYBOARD_MODE = "layout" as const satisfies KeyboardAwareScrollViewProps["mode"];

/** Whether the keyboard is up now (or opening or closing), read at the moment of asking rather than on render. */
export function keyboardIsUp(): boolean {
  return KeyboardController.isVisible();
}

/**
 * Runs `then` once the keyboard has finished closing, closing it first (it may already be on its way, as when the
 * focused field goes). Waits for the keyboard's own did-hide event, never a guessed time. Returns a cancel.
 */
export function afterKeyboardCloses(then: () => void): () => void {
  let live = true;
  void KeyboardController.dismiss().then(() => {
    if (live) then();
  });
  return () => {
    live = false;
  };
}

/** Whether the keyboard is up (or on its way up). */
export function useKeyboardOpen(): boolean {
  return useKeyboardState((s) => s.isVisible);
}

/** iOS reports 1.35 at the largest standard size and 1.6 and up at the accessibility sizes (Android: 1.3 to 2). */
export const ACCESSIBILITY_FONT_SCALE = 1.6;

/** Whether a font scale is one of the accessibility text sizes. */
export const isAccessibilityTextSize = (fontScale: number) => fontScale >= ACCESSIBILITY_FONT_SCALE;

/**
 * Whether a screen's bottom buttons scroll with the form rather than stay pinned: while the keyboard is up, and at
 * accessibility text sizes, where pinned buttons would leave the form a sliver of the screen.
 */
export function useFooterInForm(): boolean {
  const typing = useKeyboardOpen();
  const { fontScale } = useWindowDimensions();
  return typing || isAccessibilityTextSize(fontScale);
}

export type Chained = Pick<TextInputProps, "returnKeyType" | "submitBehavior" | "onSubmitEditing"> & { ref: (input: Input | null) => void };
/** `field(i)` for the i-th field's props; `field.focus(i)` to move to a field in code. */
export type FieldChain = ((i: number) => Chained) & { focus: (i: number) => void };

/**
 * Return moves through a form in order, and the last field's Return submits. Spread `field(i)` on the i-th field
 * of `count`. `last` is the last field's Return key: "go" to submit, "send" for a message, "done" to only close.
 */
export function useFieldChain(count: number, onSubmit: () => void, last: TextInputProps["returnKeyType"] = "go"): FieldChain {
  const refs = useRef<(Input | null)[]>([]);
  const submit = useRef(onSubmit);
  submit.current = onSubmit;
  const focus = (i: number) => refs.current[i]?.focus();
  const field = (i: number): Chained => {
    const final = i >= count - 1;
    return {
      ref: (input) => {
        refs.current[i] = input;
      },
      returnKeyType: final ? last : "next",
      // Keep the keyboard up while moving on; the last field closes it as it submits.
      submitBehavior: final ? "blurAndSubmit" : "submit",
      onSubmitEditing: () => (final ? submit.current() : focus(i + 1)),
    };
  };
  return Object.assign(field, { focus });
}

/**
 * iOS 26 gives number pads a Return key of their own (from `returnKeyType`), so the toolbar is only for earlier iOS and
 * Android, where a number pad has no way to move on or close.
 */
const numberPadHasReturn = Platform.OS === "ios" && parseInt(String(Platform.Version), 10) >= 26;

/** The toolbar's height (KeyboardToolbar draws it 42 high), with a little room. */
const NUMBER_PAD_TOOLBAR = 44;

/**
 * How much of the bottom of the screen a number pad covers while it is up: the keyboard, and above it the floating
 * Return key's band (iOS 26 on, `FLOATING_RETURN_ROOM` in core) or `NumberPadToolbar` (before that, and Android).
 * 0 while no keyboard is up. Read for placing an overlay that must stay readable, never to move the layout.
 */
export function useNumberPadCover(): { keyboard: number; band: number } {
  const keyboard = useKeyboardState((s) => (s.isVisible ? s.height : 0));
  return { keyboard, band: keyboard > 0 ? (numberPadHasReturn ? FLOATING_RETURN_ROOM : NUMBER_PAD_TOOLBAR) : 0 };
}

/**
 * The bottom padding of a sheet's pinned footer: `base`, or with a number pad (`numberPad`, iOS 26 on) room for the
 * floating Done key while a field is focused, which is when that key shows with the keyboard itself hidden
 * (pinnedFooterBottom in core). While the keyboard is drawn the footer is in the form instead (useFooterInForm).
 * The button moves there over the keyboard's own time, eased in and out as something moving on screen (ease out put
 * nearly all of it in the first frame); with Reduce Motion it moves at once
 * (pinnedFooterRoomMs in core).
 */
export function usePinnedFooterRoom(base: number, numberPad: boolean) {
  const { input } = useReanimatedFocusedInput();
  const room = pinnedFooterBottom({ base, floatingReturn: numberPad && numberPadHasReturn, focused: true });
  const ms = pinnedFooterRoomMs(useReduceMotion());
  return useAnimatedStyle(() => {
    const to = input.value ? room : base;
    return { paddingBottom: ms > 0 ? withTiming(to, { duration: ms, easing: ease.inOut }) : to };
  });
}

/**
 * Previous, next and Done above a number pad where it has no Return key. Render once per screen, as the last child of
 * a view that reaches the bottom of the screen.
 */
export function NumberPadToolbar() {
  if (numberPadHasReturn) return null;
  return (
    <KeyboardToolbar
      theme={{
        light: { primary: palette.light.accentText, disabled: palette.light.textMuted, background: palette.light.surface2, ripple: palette.light.border },
        dark: { primary: palette.dark.accentText, disabled: palette.dark.textMuted, background: palette.dark.surface2, ripple: palette.dark.border },
      }}
    />
  );
}
