import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "./Text";
import { useColours } from "./theme";
import { radius, space } from "./tokens";

type Tone = "default" | "error";
type ToastState = { id: number; message: string; tone: Tone } | null;
type Show = (message: string, tone?: Tone) => void;

const ToastContext = createContext<Show>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastState>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback<Show>((message, tone = "default") => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ id: Date.now(), message, tone });
    timer.current = setTimeout(() => setToast(null), 3000);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <View pointerEvents="none" style={{ position: "absolute", left: space.lg, right: space.lg, bottom: insets.bottom + 96, alignItems: "center" }}>
        {toast ? (
          <Animated.View
            key={toast.id}
            entering={FadeInDown.duration(200)}
            exiting={FadeOutDown.duration(160)}
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
            style={{ backgroundColor: toast.tone === "error" ? c.danger : c.text, borderRadius: radius.pill, paddingHorizontal: space.xl, paddingVertical: space.md, maxWidth: "100%" }}
          >
            <Text variant="label" style={{ color: c.bg }}>{toast.message}</Text>
          </Animated.View>
        ) : null}
      </View>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
