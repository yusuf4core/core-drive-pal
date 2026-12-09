import type { ReactNode } from "react";
import { RefreshControl, ScrollView, View, type ViewStyle } from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import { useColours } from "./theme";
import { space } from "./tokens";

type Props = {
  children: ReactNode;
  header?: ReactNode;
  /** Scrolls by default. Pass false for screens that lay themselves out. */
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Tab screens sit above the tab bar, which handles the bottom inset. */
  edges?: Edge[];
  contentStyle?: ViewStyle;
};

export function Screen({ children, header, scroll = true, refreshing = false, onRefresh, edges = ["top", "left", "right"], contentStyle }: Props) {
  const c = useColours();
  const padding: ViewStyle = { paddingHorizontal: space.lg, paddingBottom: space.huge, gap: space.lg };
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: c.bg }}>
      {header}
      {scroll ? (
        <ScrollView
          contentContainerStyle={[padding, contentStyle]}
          keyboardShouldPersistTaps="handled"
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
