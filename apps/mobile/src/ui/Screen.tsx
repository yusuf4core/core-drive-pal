import { LOG_BUTTON, logButtonContentPadding } from "@4core/core/display";
import { useIsFocused } from "expo-router";
import type { ReactNode } from "react";
import { RefreshControl, View, type ViewStyle } from "react-native";
import { SafeAreaView, useSafeAreaInsets, type Edge } from "react-native-safe-area-context";
import { KeyboardScroll } from "./keyboard";
import { useLogButtonRoom } from "./log-button-room";
import { useColours } from "./theme";
import { space } from "./tokens";

type Props = {
  children: ReactNode;
  header?: ReactNode;
  /** Scrolls by default. Pass false for screens that lay themselves out. */
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** The native tab bar floats over content; the scroll view insets for it on its own. */
  edges?: Edge[];
  contentStyle?: ViewStyle;
  /** Under a native stack header: the header owns the top inset and the title. */
  nativeHeader?: boolean;
  /**
   * A tab screen, with the floating + Log button over it. The list runs the full height, behind the tab bar, where
   * the system fades it. Clear space after the last item lets it scroll up past the button.
   */
  logButton?: boolean;
};

export function Screen({ children, header, scroll = true, refreshing = false, onRefresh, edges = ["top", "left", "right"], contentStyle, nativeHeader = false, logButton = false }: Props) {
  const c = useColours();
  // Only the screen in front follows the keyboard: every keyboard-aware scroll view hears every keyboard, so a screen
  // behind a sheet or a pushed settings screen (Squad behind Add friends or Password) also reacted to it.
  const focused = useIsFocused();
  const { bottom: room } = useLogButtonRoom();
  // Inside a tab, the safe area counts the tab bar, and the scroll view insets its content by that much already.
  const tabInsets = useSafeAreaInsets();
  const bottom = logButton ? (scroll ? logButtonContentPadding(room, tabInsets.bottom, space.xxl) : room) : LOG_BUTTON.height + space.huge + space.xxxl;
  // Cards run the full width at every text size, as the tab bar does. The + button floats over the list, and the
  // space after the last item lets any row scroll up clear of it.
  const padding: ViewStyle = { paddingHorizontal: space.lg, paddingBottom: bottom, gap: space.lg };
  return (
    <SafeAreaView edges={nativeHeader ? ["left", "right"] : edges} style={{ flex: 1, backgroundColor: c.bg }}>
      {header}
      {scroll ? (
        // Keyboard aware: a focused field always sits clear above the keyboard, and a tap outside it closes it.
        // Layout mode: its keyboard room is a spacer after the content. The default (insets) mode also scrolls the
        // list back as the keyboard hides when the content is shorter than the screen, even while `enabled` is off,
        // and lands it past the large title: Squad was left scrolled by up to 400 pt after typing elsewhere.
        <KeyboardScroll
          enabled={focused}
          mode="layout"
          contentContainerStyle={[padding, contentStyle]}
          contentInsetAdjustmentBehavior="automatic"
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.accentText} /> : undefined}
        >
          {children}
        </KeyboardScroll>
      ) : (
        <View style={[{ flex: 1 }, padding, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}
