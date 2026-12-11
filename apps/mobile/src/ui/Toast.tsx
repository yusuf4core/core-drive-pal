import { logButtonClearance, type LogButtonSide } from "@4core/core/display";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Keyboard, Platform, Pressable, View } from "react-native";
import { FullWindowOverlay } from "react-native-screens";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "./Text";
import { useColours } from "./theme";
import { radius, space } from "./tokens";

type Tone = "default" | "error";
type Action = { label: string; onPress: () => void };
type Options = { action?: Action; durationMs?: number };
type ToastState = { id: number; message: string; tone: Tone; action?: Action } | null;
type Show = (message: string, tone?: Tone, options?: Options) => void;

const ToastContext = createContext<Show>(() => {});

// On iOS the toast lives in its own window above everything, so it shows over form sheets (+ Log, water) too.
const Overlay = Platform.OS === "ios" ? FullWindowOverlay : ({ children }: { children: ReactNode }) => <>{children}</>;

/** A short message above the tab bar, or above the keyboard while it is open. With an action (such as Undo) it stays for 5 seconds. */
/** Pass the + Log button's side so toasts keep clear of it. */
export function ToastProvider({ children, logButtonSide = "right" }: { children: ReactNode; logButtonSide?: LogButtonSide }) {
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

  const show = useCallback<Show>((message, tone = "default", options = {}) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ id: Date.now(), message, tone, ...(options.action ? { action: options.action } : {}) });
    timer.current = setTimeout(() => setToast(null), options.durationMs ?? (options.action ? 5000 : 3000));
  }, []);

  const act = () => {
    if (!toast?.action) return;
    if (timer.current) clearTimeout(timer.current);
    toast.action.onPress();
    setToast(null);
  };

  return (
    <ToastContext.Provider value={show}>
      {children}
      <Overlay>
        <View pointerEvents="box-none" style={{ position: "absolute", left: clear.left, right: clear.right, bottom: keyboard > 0 ? keyboard + space.md : insets.bottom + 96, alignItems: "center" }}>
          {toast ? (
            <Animated.View
              key={toast.id}
              entering={FadeInDown.duration(200)}
              exiting={FadeOutDown.duration(160)}
              accessibilityLiveRegion="polite"
              accessibilityRole="alert"
              style={{ flexDirection: "row", alignItems: "center", gap: space.lg, backgroundColor: toast.tone === "error" ? c.danger : c.text, borderRadius: radius.pill, paddingLeft: space.xl, paddingRight: toast.action ? space.sm : space.xl, paddingVertical: toast.action ? space.xs : space.md, maxWidth: "100%" }}
            >
              <Text variant="label" style={{ color: c.bg, flexShrink: 1 }}>{toast.message}</Text>
              {toast.action ? (
                <Pressable onPress={act} accessibilityRole="button" hitSlop={8} style={({ pressed }) => [{ minHeight: 40, paddingHorizontal: space.md, justifyContent: "center", borderRadius: radius.pill }, pressed && { opacity: 0.6 }]}>
                  <Text variant="label" style={{ color: c.bg, fontFamily: "Geist_700Bold", textDecorationLine: "underline" }}>{toast.action.label}</Text>
                </Pressable>
              ) : null}
            </Animated.View>
          ) : null}
        </View>
      </Overlay>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
