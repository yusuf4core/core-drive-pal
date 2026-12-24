import { t } from "@/lib/i18n";
import { logButtonClearance, TOAST_LIFT, TOAST_TAP_SHIELD_MS, toastAfterWaitShows, toastDuration, toastEndsOnRouteChange, toastStacked, type LogButtonSide } from "@4core/core/display";
import { spokenVolumes } from "@4core/core/water-units";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Keyboard, Platform, Pressable, useWindowDimensions, View, type ViewStyle } from "react-native";
import { FullWindowOverlay } from "react-native-screens";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useScreenReader } from "./system-settings";
import { Text } from "./Text";
import { useColours } from "./theme";
import { radius, space } from "./tokens";

type Tone = "default" | "error";
type Action = { label: string; onPress: () => void };
/**
 * afterSheet: shown as a sheet closes, so an action gets longer (toastDuration in core). onGone: for a toast with an
 * action, called once when it goes without the action being used (its time ran out, dismissed or replaced), so a
 * log's Undo can stop holding back its celebrations (lib/celebrations.ts). A new screen never ends one with an action.
 */
type Options = { action?: Action; durationMs?: number; afterSheet?: boolean; onGone?: () => void };
type ToastState = { id: number; message: string; tone: Tone; action?: Action } | null;
type Show = (message: string, tone?: Tone, options?: Options) => void;

const ToastContext = createContext<Show>(() => {});
// The screen on show now, read when a wait ends (useToastAfterWait).
const RouteContext = createContext<{ current: string | undefined }>({ current: undefined });
// What is showing, for the copy a sheet holds (ToastInSheet).
type Shown = { toast: ToastState; act: () => void; dismiss: () => void; place: { left: number; right: number; bottom: number }; stacked: boolean };
const ShownContext = createContext<Shown>({ toast: null, act: () => {}, dismiss: () => {}, place: { left: 0, right: 0, bottom: 0 }, stacked: false });

// On iOS the toast lives in its own window above everything, so it shows over form sheets (+ Log, water) too. That
// window is always there, so it must not be modal for VoiceOver (react-native-screens makes it modal by default):
// a modal window hides every screen beneath it, and VoiceOver would find nothing but the app itself.
const Overlay =
  Platform.OS === "ios"
    ? ({ children }: { children: ReactNode }) => <FullWindowOverlay unstable_accessibilityContainerViewIsModal={false}>{children}</FullWindowOverlay>
    : ({ children }: { children: ReactNode }) => <>{children}</>;

/**
 * A short message above the tab bar, or above the keyboard while it is open. With an action (such as Undo) it stays
 * for 5 seconds; with VoiceOver on it is read out, and one with an action stays until it is used, dismissed with the
 * escape gesture or replaced (toastDuration in core). Pass the + Log button's side so toasts keep clear of it.
 * A tap on the toast never reaches what is behind it, and for a moment after it goes (its fade, a late reach for
 * Undo) taps where it was are held too. `route` is the screen on show: a plain message that has been up a while goes
 * when it changes, so it never sits over the next screen's buttons (toastEndsOnRouteChange in core).
 */
export function ToastProvider({ children, logButtonSide = "right", route }: { children: ReactNode; logButtonSide?: LogButtonSide; route?: string }) {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const clear = logButtonClearance(logButtonSide, space.lg);
  const [toast, setToast] = useState<ToastState>(null);
  // A refusal while typing (a chat message, a comment) must not hide behind the keyboard.
  const [keyboard, setKeyboard] = useState(0);
  useEffect(() => {
    const opened = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", (e) => setKeyboard(e.endCoordinates.height));
    const closed = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setKeyboard(0));
    return () => {
      opened.remove();
      closed.remove();
    };
  }, []);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Where the toast was drawn, and a short hold on taps there once it goes.
  const frame = useRef<{ x: number; width: number; height: number } | null>(null);
  const [shield, setShield] = useState<{ x: number; width: number; height: number } | null>(null);
  const shieldTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The showing toast's onGone, called once.
  const gone = useRef<(() => void) | null>(null);
  const ended = useCallback(() => {
    const call = gone.current;
    gone.current = null;
    call?.();
  }, []);
  const hide = useCallback(() => {
    ended();
    setToast(null);
    if (!frame.current) return;
    setShield(frame.current);
    if (shieldTimer.current) clearTimeout(shieldTimer.current);
    shieldTimer.current = setTimeout(() => setShield(null), TOAST_TAP_SHIELD_MS);
  }, [ended]);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    if (shieldTimer.current) clearTimeout(shieldTimer.current);
    ended();
  }, [ended]);
  // At accessibility text sizes Undo goes under the words, and the pill becomes a rounded card that grows with them.
  const { fontScale } = useWindowDimensions();
  const stacked = toastStacked(fontScale);
  const place = { left: clear.left, right: clear.right, bottom: keyboard > 0 ? keyboard + space.md : insets.bottom + TOAST_LIFT };
  const reader = useScreenReader();
  const readerRef = useRef(reader);
  readerRef.current = reader;

  const show = useCallback<Show>((message, tone = "default", options = {}) => {
    if (timer.current) clearTimeout(timer.current);
    ended();
    gone.current = options.onGone ?? null;
    setToast({ id: Date.now(), message, tone, ...(options.action ? { action: options.action } : {}) });
    const ms = toastDuration({ action: !!options.action, screenReader: readerRef.current, afterSheet: options.afterSheet === true, ...(options.durationMs ? { requested: options.durationMs } : {}) });
    timer.current = ms === null ? null : setTimeout(hide, ms);
    // iOS does not read a live region out, so say it. Android's live region on the toast does.
    // Volumes in words, so VoiceOver says “8 fluid ounces”, not “8 f l oz”.
    const spoken = spokenVolumes(message);
    if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(options.action ? t("screens:ui.toast.isAvailable", { message: spoken, label: options.action.label }) : spoken);
  }, [hide, ended]);

  // The member moved to another screen: a plain message about the last one goes (never an error or one with an action), with no tap hold (it is a new screen).
  const showing = useRef<ToastState>(null);
  showing.current = toast;
  const routeNow = useRef(route);
  routeNow.current = route;
  useEffect(() => {
    const now = showing.current;
    if (!now || !toastEndsOnRouteChange({ action: !!now.action, error: now.tone === "error", shownForMs: Date.now() - now.id })) return;
    if (timer.current) clearTimeout(timer.current);
    setToast(null);
  }, [route]);

  const dismiss = () => {
    if (timer.current) clearTimeout(timer.current);
    hide();
  };

  const act = () => {
    if (!toast?.action) return;
    if (timer.current) clearTimeout(timer.current);
    // Used, not gone: onGone is not called.
    gone.current = null;
    toast.action.onPress();
    hide();
  };

  return (
    <ToastContext.Provider value={show}>
      <RouteContext.Provider value={routeNow}>
      <ShownContext.Provider value={{ toast, act, dismiss, place, stacked }}>
      {children}
      <Overlay>
        <View pointerEvents="box-none" style={[placeStyle(place), { alignItems: "center" }]}>
          {toast ? (
            <Animated.View
              key={toast.id}
              entering={FadeInDown.duration(200)}
              exiting={FadeOutDown.duration(160)}
              accessibilityLiveRegion="polite"
              accessibilityRole="alert"
              onAccessibilityEscape={dismiss}
              // A tap on the message is the toast's own: it never falls through to the screen behind.
              onStartShouldSetResponder={() => true}
              onLayout={(e) => { const { x, width, height } = e.nativeEvent.layout; frame.current = { x, width, height }; }}
              style={[pillStyle(stacked, !!toast.action), { backgroundColor: toast.tone === "error" ? c.danger : c.text }]}
            >
              <Text variant="label" accessibilityLabel={spokenVolumes(toast.message)} style={{ color: c.bg, flexShrink: 1 }}>{toast.message}</Text>
              {toast.action ? (
                <Pressable onPress={act} accessibilityRole="button" hitSlop={8} style={({ pressed }) => [actionStyle(stacked), pressed && { opacity: 0.6 }]}>
                  <Text variant="label" style={{ color: c.bg, fontFamily: "Geist_700Bold", textDecorationLine: "underline" }}>{toast.action.label}</Text>
                </Pressable>
              ) : null}
            </Animated.View>
          ) : null}
          {!toast && shield ? (
            <View
              accessible={false}
              importantForAccessibility="no-hide-descendants"
              onStartShouldSetResponder={() => true}
              style={{ position: "absolute", bottom: 0, left: shield.x, width: shield.width, height: shield.height }}
            />
          ) : null}
        </View>
      </Overlay>
      </ShownContext.Provider>
      </RouteContext.Provider>
    </ToastContext.Provider>
  );
}

/** Handles a VoiceOver double tap by doing nothing, so it is not passed on as a touch (see ToastInSheet). */
const IGNORE_ACTIVATION = () => {};

/**
 * iOS hides everything outside a presented sheet or modal from VoiceOver, and the toast's view sits outside it. So
 * while one is up, the sheet holds a copy of the toast for VoiceOver only: its words and its action, where the toast
 * is drawn. It draws nothing and takes no touches, so a sighted member sees and taps the toast itself. The root stack
 * adds it to every screen it presents (screenLayout in app/_layout.tsx). It is laid out as the toast is (the same
 * place, pill and words, in clear ink), so VoiceOver's focus box sits on the drawn words and on the drawn Undo.
 */
export function ToastInSheet() {
  const { toast, act, dismiss, place, stacked } = useContext(ShownContext);
  if (Platform.OS !== "ios" || !toast) return null;
  return (
    <View pointerEvents="none" onAccessibilityEscape={dismiss} style={[placeStyle(place), { alignItems: "center" }]}>
      <View style={pillStyle(stacked, !!toast.action)}>
        {/* A double tap on the words does nothing. UIKit's accessibilityActivate returns YES when the element handled
            the activation (UIAccessibility.h); React Native's view returns YES only with onAccessibilityTap set, and NO
            otherwise, which leaves the double tap to be sent as a touch that could reach the control under this copy.
            Unproven on a phone: part of the owner's VoiceOver pass. */}
        <View accessible accessibilityRole="alert" accessibilityLabel={spokenVolumes(toast.message)} onAccessibilityTap={IGNORE_ACTIVATION} onAccessibilityEscape={dismiss} style={{ flexShrink: 1 }}>
          <ClearWords>{toast.message}</ClearWords>
        </View>
        {toast.action ? (
          // Its touches are off (pointerEvents), so VoiceOver's double tap must come here, not land on what is under it.
          <View accessible accessibilityRole="button" accessibilityLabel={toast.action.label} onAccessibilityTap={act} onAccessibilityEscape={dismiss} style={actionStyle(stacked)}>
            <ClearWords bold>{toast.action.label}</ClearWords>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** Where the toast sits: clear of the + Log button, above the tab bar or the keyboard. */
type Place = { left: number; right: number; bottom: number };
const placeStyle = (p: Place): ViewStyle => ({ position: "absolute", left: p.left, right: p.right, bottom: p.bottom });

/** The pill, or at accessibility text sizes the rounded card with Undo under the words. Shared by the copy. */
function pillStyle(stacked: boolean, action: boolean): ViewStyle {
  return stacked
    ? { alignItems: "stretch", gap: space.xs, borderRadius: radius.inner, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: action ? space.xs : space.md, width: "100%" }
    : { flexDirection: "row", alignItems: "center", gap: space.lg, borderRadius: radius.pill, paddingStart: space.xl, paddingEnd: action ? space.sm : space.xl, paddingVertical: action ? space.xs : space.md, maxWidth: "100%" };
}

const actionStyle = (stacked: boolean): ViewStyle => ({ minHeight: 44, minWidth: 44, paddingHorizontal: space.md, justifyContent: "center", alignItems: "center", alignSelf: stacked ? "flex-end" : "auto", borderRadius: radius.pill });

/** The copy's words take their room but draw nothing; VoiceOver reads the view around them, not them. */
const CLEAR_INK = { color: "transparent" } as const;
function ClearWords({ children, bold = false }: { children: string; bold?: boolean }) {
  return (
    <Text variant="label" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[CLEAR_INK, bold && { fontFamily: "Geist_700Bold" }]}>
      {children}
    </Text>
  );
}

export const useToast = () => useContext(ToastContext);

/**
 * For a message that comes after a wait, such as a pull to refresh that fails: call it as the wait begins, and the
 * show it returns says the message only if the member is still on that screen (toastAfterWaitShows in core), so it
 * never lands on the next one.
 */
export function useToastAfterWait(): () => Show {
  const show = useContext(ToastContext);
  const route = useContext(RouteContext);
  return useCallback(() => {
    const startedOn = route.current;
    return (message, tone, options) => {
      if (toastAfterWaitShows(startedOn, route.current)) show(message, tone, options);
    };
  }, [show, route]);
}
