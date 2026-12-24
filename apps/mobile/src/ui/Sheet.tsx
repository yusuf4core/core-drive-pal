import { t } from "@/lib/i18n";
import { useReduceMotion } from "@/lib/motion";
import type { ReactNode } from "react";
import { Modal, Pressable, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "./Text";
import { useColours } from "./theme";
import { radius, space } from "./tokens";

type Props = { visible: boolean; onClose: () => void; title?: string; children: ReactNode };

/** A bottom sheet with a handle. Tapping the backdrop or swiping down (iOS) closes it. */
export function Sheet({ visible, onClose, title, children }: Props) {
  const c = useColours();
  const insets = useSafeAreaInsets();
  // React Native's Modal ignores Reduce Motion, so the sheet fades in place instead of sliding up.
  const still = useReduceMotion();
  return (
    <Modal visible={visible} transparent animationType={still ? "fade" : "slide"} onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("screens:ui.sheet.close")} onPress={onClose} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: c.backdrop }} />
        {/* The panel is modal for VoiceOver, which hides the backdrop's Close button. So the panel takes VoiceOver's
            escape gesture (a two-finger Z), which UIKit sends to the focused element and then the views holding it
            (UIAccessibility.h: accessibilityPerformEscape); React Native calls onAccessibilityEscape for it. Android's
            back gesture closes it through onRequestClose. */}
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
          style={{ backgroundColor: c.surface, borderTopStartRadius: radius.sheet, borderTopEndRadius: radius.sheet, paddingHorizontal: space.xxl, paddingTop: space.md, paddingBottom: insets.bottom + space.xxl, gap: space.lg, maxHeight: "86%" }}
        >
          <View style={{ alignSelf: "center", width: 40, height: 4, borderRadius: radius.pill, backgroundColor: c.borderStrong }} />
          {title ? <Text variant="heading" accessibilityRole="header">{title}</Text> : null}
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
