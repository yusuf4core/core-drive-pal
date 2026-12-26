import { keyboardSpacerPadding, LOG_BUTTON, logButtonContentPadding, toastClearPadding } from "@4core/core/display";
import { useIsFocused } from "expo-router";
import type { ReactNode } from "react";
import { RefreshControl, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ViewStyle } from "react-native";
import { initialWindowMetrics, SafeAreaView, useSafeAreaInsets, type Edge } from "react-native-safe-area-context";
import { KeyboardScroll, SCREEN_KEYBOARD_MODE } from "./keyboard";
import { useLogButtonRoom } from "./log-button-room";
import { useColours } from "./theme";
import { space } from "./tokens";

/** What a page watch (lib/page-scroll.ts) listens to on a screen's scroll view. */
export type ScrollWatchProps = {
  onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onContentSizeChange: (width: number, height: number) => void;
  onLayout: (e: LayoutChangeEvent) => void;
};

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
  /**
   * The list ends in a button that shows a toast (Fuel's 4Core Fuel card): more space after it, so at the end of the
   * list the button sits above the toast, not under it (toastClearPadding in core). With `logButton` and `scroll`.
   */
  clearToast?: boolean;
  /** Tells a page watch (lib/page-scroll.ts) where the page is and when it moves. Nothing else changes. */
  scrollWatch?: ScrollWatchProps;
};

export function Screen({ children, header, scroll = true, refreshing = false, onRefresh, edges = ["top", "left", "right"], contentStyle, nativeHeader = false, logButton = false, clearToast = false, scrollWatch }: Props) {
  const c = useColours();
  // Only the screen in front follows the keyboard: every keyboard scroll view hears every keyboard, including one on
  // a sheet or a screen pushed over this one.
  const focused = useIsFocused();
  const { bottom: room } = useLogButtonRoom();
  // Inside a tab, the safe area counts the tab bar, and the scroll view insets its content by that much already.
  const tabInsets = useSafeAreaInsets();
  const listBottom = logButton ? (scroll ? logButtonContentPadding(room, tabInsets.bottom, space.xxl) : room) : LOG_BUTTON.height + space.huge + space.xxxl;
  // The toast measures from the screen's own safe area, which a tab's insets do not show.
  const bottom = clearToast && logButton && scroll ? toastClearPadding(listBottom, initialWindowMetrics?.insets.bottom ?? 0, tabInsets.bottom) : listBottom;
  // Cards run the full width at every text size, as the tab bar does. The + button floats over the list, and the
  // space after the last item lets any row scroll up clear of it.
  const padding: ViewStyle = { paddingHorizontal: space.lg, paddingBottom: bottom, gap: space.lg };
  // The keyboard spacer follows the last child while in front: the list still ends in the same place.
  const scrollPadding: ViewStyle = { ...padding, paddingBottom: keyboardSpacerPadding(bottom, space.lg, focused) };
  return (
    <SafeAreaView edges={nativeHeader ? ["left", "right"] : edges} style={{ flex: 1, backgroundColor: c.bg }}>
      {header}
      {scroll ? (
        // Keyboard aware: a focused field always sits clear above the keyboard, and a tap outside it closes it.
        <KeyboardScroll
          enabled={focused}
          mode={SCREEN_KEYBOARD_MODE}
          contentContainerStyle={[scrollPadding, contentStyle]}
          contentInsetAdjustmentBehavior="automatic"
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.accentText} /> : undefined}
          {...scrollWatch}
        >
          {children}
        </KeyboardScroll>
      ) : (
        <View style={[{ flex: 1 }, padding, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}
