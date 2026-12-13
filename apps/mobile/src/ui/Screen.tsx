import { LOG_BUTTON, logButtonClearance, logButtonContentPadding, tileColumns } from "@4core/core/display";
import type { ReactNode } from "react";
import { RefreshControl, ScrollView, useWindowDimensions, View, type ViewStyle } from "react-native";
import { SafeAreaView, useSafeAreaInsets, type Edge } from "react-native-safe-area-context";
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
  const { bottom: room, side } = useLogButtonRoom();
  const { fontScale } = useWindowDimensions();
  // Inside a tab, the safe area counts the tab bar, and the scroll view insets its content by that much already.
  const tabInsets = useSafeAreaInsets();
  const bottom = logButton ? (scroll ? logButtonContentPadding(room, tabInsets.bottom, space.xxl) : room) : LOG_BUTTON.height + space.huge + space.xxxl;
  // At accessibility text sizes, text wraps to the screen's edge everywhere, so a tab screen keeps a lane clear on the
  // button's side: whatever the scroll position, no row sits under the button.
  const lane = logButton && side && tileColumns(fontScale) === 1 ? logButtonClearance(side, space.lg) : { left: space.lg, right: space.lg };
  const padding: ViewStyle = { paddingLeft: lane.left, paddingRight: lane.right, paddingBottom: bottom, gap: space.lg };
  return (
    <SafeAreaView edges={nativeHeader ? ["left", "right"] : edges} style={{ flex: 1, backgroundColor: c.bg }}>
      {header}
      {scroll ? (
        <ScrollView
          contentContainerStyle={[padding, contentStyle]}
          keyboardShouldPersistTaps="handled"
          contentInsetAdjustmentBehavior="automatic"
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.accentText} /> : undefined}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, padding, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}
