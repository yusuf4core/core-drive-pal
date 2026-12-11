import { LOG_BUTTON } from "@4core/core/display";
import type { ReactNode } from "react";
import { RefreshControl, ScrollView, StyleSheet, View, type ViewStyle } from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import { useLogButtonRoom } from "./log-button-room";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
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
   * A tab screen, with the floating + Log button over it. The list stops above the button and fades out there, so
   * nothing ever scrolls behind it, on either side.
   */
  logButton?: boolean;
};

const FADE = 24;

export function Screen({ children, header, scroll = true, refreshing = false, onRefresh, edges = ["top", "left", "right"], contentStyle, nativeHeader = false, logButton = false }: Props) {
  const c = useColours();
  const room = useLogButtonRoom();
  // On a tab, the list's frame ends above the + Log button, so the button and the tab bar never cover a row. The
  // frame no longer reaches the bar, so the scroll view adds no inset of its own for it.
  const stop = logButton ? room : 0;
  const padding: ViewStyle = { paddingHorizontal: space.lg, paddingBottom: logButton ? space.xxl : LOG_BUTTON.height + space.huge + space.xxxl, gap: space.lg };
  return (
    <SafeAreaView edges={nativeHeader ? ["left", "right"] : edges} style={{ flex: 1, backgroundColor: c.bg }}>
      {header}
      {scroll ? (
        <View style={{ flex: 1, marginBottom: stop }}>
        <ScrollView
          contentContainerStyle={[padding, contentStyle]}
          keyboardShouldPersistTaps="handled"
          contentInsetAdjustmentBehavior="automatic"
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.accentText} /> : undefined}
        >
          {children}
        </ScrollView>
        {logButton ? (
          <Svg pointerEvents="none" width="100%" height={FADE} style={[StyleSheet.absoluteFill, { top: undefined, height: FADE }]}>
            <Defs>
              <LinearGradient id="screen-fade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={c.bg} stopOpacity={0} />
                <Stop offset="1" stopColor={c.bg} stopOpacity={1} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height={FADE} fill="url(#screen-fade)" />
          </Svg>
        ) : null}
        </View>
      ) : (
        <View style={[{ flex: 1, marginBottom: stop }, padding, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}
