import { t } from "@/lib/i18n";
import { fitSheetDetents } from "@4core/core/display";
import { router, useNavigation } from "expo-router";
import { X } from "lucide-react-native";
import { useEffect, useState, type ReactNode, type RefObject } from "react";
import { useWindowDimensions, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { onNearEnd } from "@/lib/paging";
import { IconButton, KeyboardScroll, NumberPadToolbar, space, Text, useColours, useFooterInForm, useKeyboardOpen, usePinnedFooterRoom, type KeyboardScrollRef } from "@/ui";

type Props = {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  /** Called as the scroll nears the end, to load more. */
  onScrollNearEnd?: () => void;
  /** Size the sheet to its content: medium when it fits, else just tall enough, else full height (fitSheetDetents). */
  fit?: boolean;
  /** Fields with a number pad, which has no Return key: previous, next and Done above it. */
  numberPad?: boolean;
  /** The scrolling content, for a sheet that must bring something into view (a refusal that appears after Save). */
  scrollRef?: RefObject<KeyboardScrollRef | null>;
};

/**
 * Sets the sheet's detent from the heights of its title row, content and footer. The first guess takes the tallest a
 * sheet can be as the window less the status bar and the gap iOS leaves above a full-height sheet. Once the sheet's
 * own height has held still for a moment (not mid-animation), that height over its detent is the real tallest, learnt
 * once, and the fit is worked out again against it.
 */
function useFitSheet(on: boolean, bottomInset: number) {
  const navigation = useNavigation();
  const { height } = useWindowDimensions();
  const topInset = useSafeAreaInsets().top;
  const [parts, setParts] = useState({ header: 0, content: 0, footer: 0, sheet: 0 });
  const [detent, setDetent] = useState(0);
  const [max, setMax] = useState(0);
  const total = parts.header + parts.content + (parts.footer || bottomInset);
  useEffect(() => {
    if (!on || !parts.header || !parts.content) return;
    const next = fitSheetDetents(total, max || height - topInset - 10)[0]!;
    if (Math.abs(next - detent) < 0.005) return;
    setDetent(next);
    navigation.setOptions({ sheetAllowedDetents: [next] });
  }, [on, total, max, height, topInset, detent, parts.header, parts.content, navigation]);
  useEffect(() => {
    if (!on || max || !detent || !parts.sheet) return;
    const settled = setTimeout(() => setMax(parts.sheet / detent), 400);
    return () => clearTimeout(settled);
  }, [on, max, detent, parts.sheet]);
  const set = (part: keyof typeof parts) => (n: number) => setParts((p) => (Math.abs(p[part] - n) < 1 ? p : { ...p, [part]: n }));
  return { header: set("header"), content: set("content"), footer: set("footer"), sheet: set("sheet") };
}

/**
 * The frame of a native form sheet: a title with a close button, scrolling content and an optional pinned footer.
 * While the keyboard is up, and at accessibility text sizes, the footer joins the end of the content, so it never sits
 * over a field or takes the sheet from it.
 */
export function SheetScreen({ title, subtitle, children, footer, scroll = true, onScrollNearEnd, fit = false, numberPad = false, scrollRef }: Props) {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const inline = useFooterInForm();
  // With a number pad, Add stays above the floating Done key when the keyboard itself is hidden.
  const footerRoom = usePinnedFooterRoom(Math.max(insets.bottom, space.lg), numberPad);
  // In the form at the largest text sizes, the same, unless the keyboard is drawn (KeyboardScroll makes room then).
  const keyboardOpen = useKeyboardOpen();
  const inlineRoom = usePinnedFooterRoom(0, numberPad && !keyboardOpen);
  const measure = useFitSheet(fit, insets.bottom);
  const body = { paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.lg };
  return (
    <View onLayout={fit ? (e) => measure.sheet(e.nativeEvent.layout.height) : undefined} style={{ flex: 1, backgroundColor: c.surface }}>
      {/* collapsable={false}: a form sheet expects its header as one native view beside the scroll view. */}
      <View collapsable={false} onLayout={fit ? (e) => measure.header(e.nativeEvent.layout.height) : undefined} style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.xl, paddingTop: space.xl, paddingBottom: space.md }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="title" accessibilityRole="header" numberOfLines={2}>{title}</Text>
          {subtitle ? <Text variant="caption" tone="muted">{subtitle}</Text> : null}
        </View>
        <IconButton icon={<X size={20} color={c.text} />} label={t("screens:fuel.sheetScreen.close")} size={36} onPress={() => router.back()} />
      </View>
      {scroll ? (
        // react-native-screens stretches a form sheet's scroll view over the whole sheet when it finds one in
        // its own layout path, which covers the title row. Inside its own view it keeps the space flex gives it.
        <View collapsable={false} style={{ flex: 1 }}>
          <KeyboardScroll ref={scrollRef} contentContainerStyle={body} style={{ flex: 1 }} onScroll={onScrollNearEnd ? onNearEnd(onScrollNearEnd) : undefined} scrollEventThrottle={onScrollNearEnd ? 200 : undefined} onContentSizeChange={fit ? (_w, h) => measure.content(h) : undefined}>
            {children}
            {footer && inline ? <Animated.View style={[{ paddingTop: space.md, gap: space.sm }, inlineRoom]}>{footer}</Animated.View> : null}
          </KeyboardScroll>
        </View>
      ) : (
        <View style={[{ flex: 1 }, body]} onLayout={fit ? (e) => measure.content(e.nativeEvent.layout.height) : undefined}>{children}</View>
      )}
      {footer && (!inline || !scroll) ? <Animated.View collapsable={false} onLayout={fit ? (e) => measure.footer(e.nativeEvent.layout.height) : undefined} style={[{ paddingHorizontal: space.xl, paddingTop: space.md, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.surface }, footerRoom]}>{footer}</Animated.View> : null}
      {numberPad ? <NumberPadToolbar /> : null}
    </View>
  );
}

/**
 * A small heading inside a sheet or card. Sentence case, as written: capitals read as shouting and are harder to
 * read at large text sizes. Marked as a heading, so VoiceOver can jump between sections.
 */
export function SectionLabel({ children, right, spoken }: { children: string; right?: ReactNode; /** The heading's spoken name, where the words alone repeat (one a card). */ spoken?: string }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: space.md, rowGap: space.xs }}>
      <Text variant="section" tone="muted" accessibilityRole="header" accessibilityLabel={spoken}>{children}</Text>
      {right ? <View style={{ flexShrink: 1 }}>{right}</View> : null}
    </View>
  );
}
