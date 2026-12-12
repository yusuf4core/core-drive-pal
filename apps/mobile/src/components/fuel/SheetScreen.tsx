import { router } from "expo-router";
import { X } from "lucide-react-native";
import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useKeyboardHeight } from "@/lib/keyboard";
import { onNearEnd } from "@/lib/paging";
import { IconButton, space, Text, useColours } from "@/ui";

type Props = { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode; scroll?: boolean; /** Called as the scroll nears the end, to load more. */ onScrollNearEnd?: () => void };

/** The frame of a native form sheet: a title with a close button, scrolling content and an optional pinned footer. */
export function SheetScreen({ title, subtitle, children, footer, scroll = true, onScrollNearEnd }: Props) {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  const body = { paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.lg };
  return (
    // Not KeyboardAvoidingView: it takes the sheet to start at the top of the screen, so it stops short of the keyboard.
    <View style={{ flex: 1, backgroundColor: c.surface, paddingBottom: keyboard }}>
      {/* collapsable={false}: a form sheet expects its header as one native view beside the scroll view. */}
      <View collapsable={false} style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.xl, paddingTop: space.xl, paddingBottom: space.md }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="title" accessibilityRole="header" numberOfLines={2}>{title}</Text>
          {subtitle ? <Text variant="caption" tone="muted">{subtitle}</Text> : null}
        </View>
        <IconButton icon={<X size={20} color={c.text} />} label="Close" size={36} onPress={() => router.back()} />
      </View>
      {scroll ? (
        // react-native-screens stretches a form sheet's scroll view over the whole sheet when it finds one in
        // its own layout path, which covers the title row. Inside its own view it keeps the space flex gives it.
        <View collapsable={false} style={{ flex: 1 }}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={body} style={{ flex: 1 }} onScroll={onScrollNearEnd ? onNearEnd(onScrollNearEnd) : undefined} scrollEventThrottle={onScrollNearEnd ? 200 : undefined}>
            {children}
          </ScrollView>
        </View>
      ) : (
        <View style={[{ flex: 1 }, body]}>{children}</View>
      )}
      {footer ? <View collapsable={false} style={{ paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: keyboard ? space.md : Math.max(insets.bottom, space.lg), borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.surface }}>{footer}</View> : null}
    </View>
  );
}

/**
 * A small heading inside a sheet or card. Sentence case, as written: capitals read as shouting and are harder to
 * read at large text sizes. Marked as a heading, so VoiceOver can jump between sections.
 */
export function SectionLabel({ children, right }: { children: string; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: space.md, rowGap: space.xs }}>
      <Text variant="section" tone="muted" accessibilityRole="header">{children}</Text>
      {right ? <View style={{ flexShrink: 1 }}>{right}</View> : null}
    </View>
  );
}
