import { t } from "@/lib/i18n";
import { useReduceMotion } from "@/lib/motion";
import { logButtonClearance, TOAST_HEIGHT, TOAST_LIFT, TOAST_TAP_SHIELD_MS, toastBottomClearOf, toastAfterWaitShows, toastDuration, toastEndsOnRouteChange, toastMotion, toastStacked, type LogButtonSide } from "@4core/core/display";
import { spokenVolumes } from "@4core/core/water-units";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { AccessibilityInfo, Keyboard, Platform, Pressable, useWindowDimensions, View } from "react-native";
import { FullWindowOverlay } from "react-native-screens";
import Animated, { FadeIn, FadeInDown, FadeOut, FadeOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useScreenReader } from "./system-settings";
import { Text } from "./Text";
import { useColours } from "./theme";
import { radius, space } from "./tokens";

type Tone = "default" | "error";
type Action = { label: string; onPress: () => void };
/** afterSheet: shown as a sheet closes, so an action gets longer (toastDuration in core). */
type Clear = { top: number; bottom: number };
/** clearOf: the window edges of the buttons that showed it; the toast keeps clear of them (toastBottomClearOf in core). */
type Options = { action?: Action; durationMs?: number; afterSheet?: boolean; clearOf?: Clear };
type ToastState = { id: number; message: string; tone: Tone; action?: Action; clearOf?: Clear } | null;
type Show = (message: string, tone?: Tone, options?: Options) => void;

const ToastContext = createContext<Show>(() => {});
// The screen on show now, read when a wait ends (useToastAfterWait).
const RouteContext = createContext<{ current: string | undefined }>({ current: undefined });
// What is showing, for the copy a sheet holds (ToastInSheet).
type Shown = { toast: ToastState; act: () => void; dismiss: () => void };
const ShownContext = createContext<Shown>({ toast: null, act: () => {}, dismiss: () => {} });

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
  // How far up the toast is drawn now, so the tap hold after it stays where it was (a toast lifted clear of buttons).
  const placed = useRef(0);
  const [shield, setShield] = useState<{ x: number; width: number; height: number; bottom: number } | null>(null);
  const shieldTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hide = useCallback(() => {
    setToast(null);
    if (!frame.current) return;
    setShield({ ...frame.current, bottom: placed.current });
    if (shieldTimer.current) clearTimeout(shieldTimer.current);
    shieldTimer.current = setTimeout(() => setShield(null), TOAST_TAP_SHIELD_MS);
  }, []);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    if (shieldTimer.current) clearTimeout(shieldTimer.current);
  }, []);
  // At accessibility text sizes Undo goes under the words, and the pill becomes a rounded card that grows with them.
  const { fontScale, height: windowHeight } = useWindowDimensions();
  // The toast's own height, measured once drawn, so one asked to keep clear of buttons goes just above them.
  const [toastHeight, setToastHeight] = useState(TOAST_HEIGHT);
  const stacked = toastStacked(fontScale);
  const reader = useScreenReader();
  // Reduce Motion: the toast appears and goes with nothing moving (toastMotion in core).
  const still = useReduceMotion();
  const readerRef = useRef(reader);
  readerRef.current = reader;

  const show = useCallback<Show>((message, tone = "default", options = {}) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ id: Date.now(), message, tone, ...(options.action ? { action: options.action } : {}), ...(options.clearOf ? { clearOf: options.clearOf } : {}) });
    const ms = toastDuration({ action: !!options.action, screenReader: readerRef.current, afterSheet: options.afterSheet === true, ...(options.durationMs ? { requested: options.durationMs } : {}) });
    timer.current = ms === null ? null : setTimeout(hide, ms);
    // iOS does not read a live region out, so say it. Android's live region on the toast does.
    // Volumes in words, so VoiceOver says “8 fluid ounces”, not “8 f l oz”.
    const spoken = spokenVolumes(message);
    if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(options.action ? t("screens:ui.toast.isAvailable", { message: spoken, label: options.action.label }) : spoken);
  }, [hide]);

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
    toast.action.onPress();
    hide();
  };

  // The bottom edge of the view the toast is drawn in, measured in the window as the buttons are, so both are in one
  // frame. On iOS it is the window; on Android it can end above it (3-button navigation). Until measured, the window.
  const host = useRef<ComponentRef<typeof View> | null>(null);
  const [hostBottom, setHostBottom] = useState<number | null>(null);
  const measureHost = useCallback(() => {
    host.current?.measureInWindow((_x, y, _w, h) => { if (h > 0) setHostBottom(y + h); });
  }, []);
  const usual = keyboard > 0 ? keyboard + space.md : insets.bottom + TOAST_LIFT;
  const bottom = toast ? toastBottomClearOf({ containerBottom: hostBottom ?? windowHeight, bottom: usual, toastHeight, clearOf: toast.clearOf ?? null, topLimit: insets.top, gap: space.sm }) : (shield?.bottom ?? usual);
  if (toast) placed.current = bottom;

  return (
    <ToastContext.Provider value={show}>
      <RouteContext.Provider value={routeNow}>
      <ShownContext.Provider value={{ toast, act, dismiss }}>
      {children}
      <Overlay>
        <View ref={host} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" onLayout={measureHost} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} />
        <View pointerEvents="box-none" style={{ position: "absolute", left: clear.left, right: clear.right, bottom, alignItems: "center" }}>
          {toast ? (
            <Animated.View
              key={toast.id}
              // Placed clear of rows (a clearOf), it fades where it sits, so it never rises over the row below it.
              entering={{ rise: FadeInDown.duration(200), fade: FadeIn.duration(200), none: undefined }[toastMotion({ placed: !!toast.clearOf, still })]}
              exiting={{ rise: FadeOutDown.duration(160), fade: FadeOut.duration(160), none: undefined }[toastMotion({ placed: !!toast.clearOf, still })]}
              accessibilityLiveRegion="polite"
              accessibilityRole="alert"
              onAccessibilityEscape={dismiss}
              // A tap on the message is the toast's own: it never falls through to the screen behind.
              onStartShouldSetResponder={() => true}
              onLayout={(e) => { const { x, width, height } = e.nativeEvent.layout; frame.current = { x, width, height }; if (height > 0) setToastHeight(height); }}
              style={
                stacked
                  ? { alignItems: "stretch", gap: space.xs, backgroundColor: toast.tone === "error" ? c.danger : c.text, borderRadius: radius.inner, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: toast.action ? space.xs : space.md, width: "100%" }
                  : { flexDirection: "row", alignItems: "center", gap: space.lg, backgroundColor: toast.tone === "error" ? c.danger : c.text, borderRadius: radius.pill, paddingStart: space.xl, paddingEnd: toast.action ? space.sm : space.xl, paddingVertical: toast.action ? space.xs : space.md, maxWidth: "100%" }
              }
            >
              <Text variant="label" accessibilityLabel={spokenVolumes(toast.message)} style={{ color: c.bg, flexShrink: 1 }}>{toast.message}</Text>
              {toast.action ? (
                <Pressable onPress={act} accessibilityRole="button" hitSlop={8} style={({ pressed }) => [{ minHeight: 44, minWidth: 44, paddingHorizontal: space.md, justifyContent: "center", alignItems: "center", alignSelf: stacked ? "flex-end" : "auto", borderRadius: radius.pill }, pressed && { opacity: 0.6 }]}>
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
 * adds it to every screen it presents (screenLayout in app/_layout.tsx).
 */
export function ToastInSheet() {
  const { toast, act, dismiss } = useContext(ShownContext);
  const insets = useSafeAreaInsets();
  if (Platform.OS !== "ios" || !toast) return null;
  return (
    <View
      pointerEvents="none"
      onAccessibilityEscape={dismiss}
      style={{ position: "absolute", left: space.lg, right: space.lg, bottom: insets.bottom + TOAST_LIFT, minHeight: 44, flexDirection: "row", alignItems: "center", gap: space.lg }}
    >
      {/* A double tap on the words does nothing. UIKit's accessibilityActivate returns YES when the element handled
          the activation (UIAccessibility.h); React Native's view returns YES only with onAccessibilityTap set, and NO
          otherwise, which leaves the double tap to be sent as a touch that could reach the control under this copy.
          Unproven on a phone: part of the owner's VoiceOver pass. */}
      <View accessible accessibilityRole="alert" accessibilityLabel={spokenVolumes(toast.message)} onAccessibilityTap={IGNORE_ACTIVATION} onAccessibilityEscape={dismiss} style={{ flex: 1, minHeight: 44 }} />
      {toast.action ? (
        // Its touches are off (pointerEvents), so VoiceOver's double tap must come here, not land on what is under it.
        <View accessible accessibilityRole="button" accessibilityLabel={toast.action.label} onAccessibilityTap={act} onAccessibilityEscape={dismiss} style={{ minWidth: 44, minHeight: 44 }} />
      ) : null}
    </View>
  );
}

export const useToast = () => useContext(ToastContext);

/**
 * A view's top and bottom edges in the window, read now, for a toast's `clearOf`: the buttons a toast must keep clear
 * of. The new architecture measures at once; if it ever answers later, the toast simply shows in its usual place.
 */
export function edgesInWindow(view: ComponentRef<typeof View> | null): Clear | undefined {
  let edges: Clear | undefined;
  view?.measureInWindow((_x, y, _w, h) => { if (h > 0) edges = { top: y, bottom: y + h }; });
  return edges;
}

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
