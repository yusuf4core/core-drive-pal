// One keyboard behaviour for every screen with text input (react-native-keyboard-controller, provider in the root layout).
// - The focused field always sits above the keyboard, with clear space under it (`KEYBOARD_GAP`).
// - Buttons pinned to the bottom of a screen join the scrolling form while the keyboard is up, so they never cover it,
//   and always at accessibility text sizes, where a pinned footer would take most of the screen (`useFooterInForm`).
// - Tapping outside a field, or dragging the form down, puts the keyboard away.
// - Return moves to the next field and the last one submits (`useFieldChain`). Number pads have no Return key, so
//   screens with them add `NumberPadToolbar`: previous, next and Done above the keyboard (before iOS 26, which adds one).
import { useRef, type ComponentRef, type ReactNode, type Ref } from "react";
import { Platform, useWindowDimensions, type TextInput, type TextInputProps } from "react-native";
import { KeyboardAwareScrollView, KeyboardToolbar, useKeyboardState, type KeyboardAwareScrollViewProps, type KeyboardAwareScrollViewRef } from "react-native-keyboard-controller";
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
  return (
    <KeyboardAwareScrollView ref={ref} bottomOffset={KEYBOARD_GAP} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" {...props}>
      {children}
    </KeyboardAwareScrollView>
  );
}

/**
 * How `Screen` makes room for the keyboard: a spacer after its content ("layout"), not the default content inset
 * ("insets"). In insets mode the scroll view also scrolls a list shorter than the screen back as the keyboard hides,
 * even while `enabled` is off, which left Squad scrolled past its large title after typing on a screen over it.
 * Layout mode never does that scroll. Other keyboard scroll views (SheetScreen, StepFrame and the rest) still use
 * insets until a follow-up moves them.
 */
export const SCREEN_KEYBOARD_MODE = "layout" as const satisfies KeyboardAwareScrollViewProps["mode"];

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
