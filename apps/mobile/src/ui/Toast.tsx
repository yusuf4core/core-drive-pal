import { t } from "@/lib/i18n";
import { useReduceMotion } from "@/lib/motion";
import { logButtonClearance, TOAST_HEIGHT, TOAST_LIFT, TOAST_SETTLE_FRAMES, toastBottomClearOf, toastPlacementSettled, toastTapShieldMs, toastAfterWaitShows, toastActionAllowed, toastDuration, toastEndsOnMemberChange, toastEndsOnRouteChange, toastTimerOnPress, toastMotion, toastStacked, type LogButtonSide } from "@4core/core/display";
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
type ClearOf = NonNullable<Parameters<typeof toastBottomClearOf>[0]["clearOf"]>;
/** Measures what the toast keeps clear of, now; false while what it is about is still on its way (a removed entry still drawn). */
export type ToastMeasure = () => ClearOf | undefined | false;
/**
 * clearOf: the window edges of the buttons that showed it; the toast keeps clear of them (toastBottomClearOf in core).
 * As a function, it is measured again each frame until the screen settles, and the toast shows only then, placed
 * against the screen as it is (toastPlacementSettled in core), never against where things were before a change.
 */
/** onEnd: told once when this message goes: its time is up, it is used or dismissed, or another takes its place. */
/** keepOnSignOut: a plain message shown as part of signing out or deleting the account, which stays through the change. */
type Options = { action?: Action; durationMs?: number; afterSheet?: boolean; clearOf?: ClearOf | ToastMeasure; onEnd?: () => void; keepOnSignOut?: boolean };
/** shownTo: the member signed in when it was shown (null: no one), whose action alone it runs (toastActionAllowed). */
type ToastState = { id: number; message: string; tone: Tone; action?: Action; clearOf?: ClearOf; measure?: ToastMeasure; settling?: boolean; shownTo: string | null; keep?: boolean } | null;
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
export function ToastProvider({ children, logButtonSide = "right", route, member }: { children: ReactNode; logButtonSide?: LogButtonSide; route?: string; member?: string | null }) {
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
  const reader = useScreenReader();
  const readerRef = useRef(reader);
  readerRef.current = reader;
  // Where the toast was drawn, and a short hold on taps there once it goes.
  const frame = useRef<{ x: number; width: number; height: number } | null>(null);
  // How far up the toast is drawn now, so the tap hold after it stays where it was (a toast lifted clear of buttons).
  const placed = useRef(0);
  const [shield, setShield] = useState<{ x: number; width: number; height: number; bottom: number } | null>(null);
  const shieldTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The showing message's onEnd, told once as it goes.
  const ending = useRef<(() => void) | null>(null);
  // The member signed in, as last drawn: a message remembers it, and its action runs only for them.
  const memberThen = useRef(member ?? null);
  // When the timer will hide the message, and what was left of it while a finger is on the message (toastTimerOnPress).
  const deadline = useRef(0);
  const paused = useRef<number | null>(null);
  const ended = useCallback(() => {
    // Gone by any way (a new screen and a sign-out hide it without hide()): a finger still on it holds nothing, so a
    // late release starts no timer. The hide timer is not touched here: this also runs from the effect after a render
    // with no message, which can come after show() has started the next message's timer. The route and member
    // effects clear the timer themselves.
    paused.current = null;
    const end = ending.current;
    ending.current = null;
    end?.();
  }, []);
  const hide = useCallback(() => {
    // A finger still on the message lets go of nothing: its late release starts no timer for a message already gone.
    paused.current = null;
    setToast(null);
    if (!frame.current) return;
    // With VoiceOver or TalkBack on, nothing is held: their taps go where the member chose (toastTapShieldMs in core).
    const ms = toastTapShieldMs({ screenReader: readerRef.current });
    if (ms <= 0) return;
    setShield({ ...frame.current, bottom: placed.current });
    if (shieldTimer.current) clearTimeout(shieldTimer.current);
    shieldTimer.current = setTimeout(() => setShield(null), ms);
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
  // Reduce Motion: the toast appears and goes with nothing moving (toastMotion in core).
  const still = useReduceMotion();

  const show = useCallback<Show>((message, tone = "default", options = {}) => {
    if (timer.current) clearTimeout(timer.current);
    const given = options.clearOf;
    const measure = typeof given === "function" ? given : undefined;
    const first = typeof given === "function" ? given() || undefined : given;
    // The message on show now goes: it is told before this one takes its place.
    ended();
    ending.current = options.onEnd ?? null;
    setToast({ id: Date.now(), message, tone, shownTo: memberThen.current, ...(options.keepOnSignOut ? { keep: true } : {}), ...(options.action ? { action: options.action } : {}), ...(first ? { clearOf: first } : {}), ...(measure ? { measure, settling: true } : {}) });
    const ms = toastDuration({ action: !!options.action, screenReader: readerRef.current, afterSheet: options.afterSheet === true, ...(options.durationMs ? { requested: options.durationMs } : {}) });
    paused.current = null;
    deadline.current = ms === null ? 0 : Date.now() + ms;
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
  // The member signed out, or another signed in: the message about the last one goes, Undo and all, so it can never
  // write as the next (toastEndsOnMemberChange in core).
  useEffect(() => {
    const before = memberThen.current;
    memberThen.current = member ?? null;
    const now = showing.current;
    if (!now || !toastEndsOnMemberChange(before, member, { keep: now.keep === true, action: !!now.action })) return;
    if (timer.current) clearTimeout(timer.current);
    setToast(null);
  }, [member]);
  // Gone by any way (its time, used, dismissed, a new screen, a sign-out): its onEnd is told. Replaced, it is told in show.
  useEffect(() => {
    if (!toast) ended();
  }, [toast, ended]);

  // A toast measured by a function shows once what it keeps clear of stops moving: measured each frame until two
  // measures in a row agree, or TOAST_SETTLE_FRAMES pass (toastPlacementSettled in core). Until then it is drawn
  // unseen, so it never shows in one place and then jumps.
  const settlingId = toast?.settling ? toast.id : null;
  useEffect(() => {
    const now = showing.current;
    if (settlingId === null || !now?.measure) return;
    const measure = now.measure;
    let frames = 0;
    let previous: ClearOf | null | undefined = undefined;
    let raf = 0;
    const finish = (clearOf: ClearOf | null | undefined) =>
      setToast((cur) => (cur && cur.id === settlingId ? { ...cur, settling: false, clearOf: clearOf ?? cur.clearOf } : cur));
    const step = () => {
      frames += 1;
      const next = measure();
      if (next !== false) {
        if ((previous !== undefined && toastPlacementSettled(previous, next ?? null, frames)) || frames >= TOAST_SETTLE_FRAMES) return finish(next);
        previous = next ?? null;
      } else if (frames >= TOAST_SETTLE_FRAMES) return finish(previous);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [settlingId]);

  const dismiss = () => {
    if (timer.current) clearTimeout(timer.current);
    hide();
  };

  // Shown to another member, or to one now signed out: the action does nothing and the message goes, since every
  // write goes as whoever is signed in now (toastActionAllowed in core).
  const act = () => {
    if (!toast?.action) return;
    if (timer.current) clearTimeout(timer.current);
    if (toastActionAllowed(toast.shownTo, memberThen.current)) toast.action.onPress();
    hide();
  };

  // A finger on the message or its action stops its timer, and lifting it starts it again (toastTimerOnPress in core),
  // so a press begun while the message shows always counts, however near its end.
  const pressIn = () => {
    const left = timer.current ? deadline.current - Date.now() : null;
    if (!toastTimerOnPress({ phase: "in", remainingMs: left, reduceMotion: still }).stop || !timer.current) return;
    clearTimeout(timer.current);
    timer.current = null;
    paused.current = left;
  };
  const pressOut = () => {
    const left = paused.current;
    paused.current = null;
    const { restartMs } = toastTimerOnPress({ phase: "out", remainingMs: left, reduceMotion: still });
    if (restartMs === null) return;
    deadline.current = Date.now() + restartMs;
    timer.current = setTimeout(hide, restartMs);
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
        {/* While it settles it is drawn unseen and takes no touches. Once it goes, the hold on taps is as tall as the
            toast was, so a late tap anywhere on it lands on the hold. */}
        <View pointerEvents={toast?.settling ? "none" : "box-none"} style={{ position: "absolute", left: clear.left, right: clear.right, bottom, alignItems: "center", opacity: toast?.settling ? 0 : 1, ...(!toast && shield ? { height: shield.height } : {}) }}>
          {toast ? (
            <Animated.View
              key={toast.id}
              // Placed clear of rows (a clearOf), it fades where it sits, so it never rises over the row below it.
              entering={{ rise: FadeInDown.duration(200), fade: FadeIn.duration(200), none: undefined }[toastMotion({ placed: !!toast.clearOf, measured: !!toast.measure, still })]}
              exiting={{ rise: FadeOutDown.duration(160), fade: FadeOut.duration(160), none: undefined }[toastMotion({ placed: !!toast.clearOf, measured: !!toast.measure, still })]}
              accessibilityLiveRegion="polite"
              accessibilityRole="alert"
              onAccessibilityEscape={dismiss}
              // A finger on the message holds its time, as on its action.
              onResponderGrant={pressIn}
              onResponderRelease={pressOut}
              onResponderTerminate={pressOut}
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
                <Pressable onPress={act} onPressIn={pressIn} onPressOut={pressOut} accessibilityRole="button" hitSlop={8} style={({ pressed }) => [{ minHeight: 44, minWidth: 44, paddingHorizontal: space.md, justifyContent: "center", alignItems: "center", alignSelf: stacked ? "flex-end" : "auto", borderRadius: radius.pill }, pressed && { opacity: 0.6 }]}>
                  <Text variant="label" style={{ color: c.bg, fontFamily: "Geist_700Bold", textDecorationLine: "underline" }}>{toast.action.label}</Text>
                </Pressable>
              ) : null}
            </Animated.View>
          ) : null}
          {!toast && shield ? (
            <View
              accessible={false}
              accessibilityElementsHidden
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
