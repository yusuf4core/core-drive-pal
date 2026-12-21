// The weekly recap and Wrapped as full-screen story cards. Swipe or tap the sides to move, progress dots at the top,
// Close at the top end, and Share (or Done on the last card) at the foot. The cards come from packages/core
// (recap.ts, wrapped.ts): this only draws them. Swiping is a native paging scroll, so it follows the finger; Reduce
// Motion makes taps jump straight to the card. A screen reader hears only the current card, as one sentence, and
// moves with swipe up and down (the adjustable actions), so the Share button always belongs to the card it hears.
import { t } from "@/lib/i18n";
import type { Story, StoryCard } from "@4core/core/recap";
import { Share2, X } from "lucide-react-native";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { AccessibilityInfo, findNodeHandle, I18nManager, Pressable, ScrollView, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ShareCardView } from "@/components/share/ShareCardView";
import { comparisonArt } from "@/components/share/art";
import { useReduceMotion } from "@/lib/motion";
import { Button, IconButton, radius, shareColours, space, Text, useColours, useScheme } from "@/ui";
import { StoryShareSheet } from "./StoryShareSheet";

type Props = {
  story: Story;
  kind: "week" | "month";
  onClose: () => void;
};

/** The left part of a card goes back, the rest goes on, as in other story viewers. */
const BACK_ZONE = 0.3;

export function StoryViewer({ story, kind, onClose }: Props) {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const still = useReduceMotion();
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  const pages = useRef<Array<ComponentRef<typeof Pressable> | null>>([]);
  const [shown, setAt] = useState(0);
  const [sharing, setSharing] = useState<StoryCard | null>(null);
  const cards = story.cards;
  const total = cards.length;
  // A new story (another week, a refetch with fewer cards) starts again at its first card.
  const storyKey = `${story.label}|${story.level}|${cards.map((x) => x.id).join(",")}`;
  useEffect(() => {
    setAt(0);
    pager.current?.scrollTo({ x: 0, animated: false });
  }, [storyKey]);
  const at = Math.min(shown, total - 1);
  const last = at === total - 1;

  const go = (i: number) => {
    if (i > total - 1) return onClose();
    const next = Math.max(0, i);
    if (next === at) return;
    setAt(next);
    pager.current?.scrollTo({ x: next * width, animated: !still });
    // Move the screen reader to the new card, so what it reads and what Share shares stay the same card.
    requestAnimationFrame(() => {
      const node = findNodeHandle(pages.current[next] ?? null);
      if (node) AccessibilityInfo.setAccessibilityFocus(node);
      else AccessibilityInfo.announceForAccessibility(cards[next]!.sentence);
    });
  };
  // Follows the pager as it moves, so the dots and Share change with the card, however it was moved.
  const follow = (e: NativeSyntheticEvent<NativeScrollEvent>) => setAt(Math.max(0, Math.min(total - 1, Math.round(e.nativeEvent.contentOffset.x / width))));
  const card = cards[at]!;
  const intro = story.level === "sparse" ? t(kind === "week" ? "recap:screen.sparseWeek" : "recap:screen.sparseMonth") : null;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingTop: insets.top + space.sm, paddingHorizontal: space.lg, gap: space.md }}>
        <View accessible accessibilityLabel={t("recap:screen.progress", { n: at + 1, total })} style={{ flexDirection: "row", gap: space.xs }}>
          {cards.map((x, i) => (
            <View key={x.id} style={{ flex: 1, height: 4, borderRadius: radius.pill, backgroundColor: i <= at ? c.accentText : c.track }} />
          ))}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md }}>
          <Text variant="label" tone="muted" numberOfLines={2} style={{ flexShrink: 1 }}>
            {story.label}
          </Text>
          <IconButton icon={<X size={22} color={c.text} />} label={t("recap:screen.close")} onPress={onClose} variant="plain" />
        </View>
      </View>

      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={follow}
        onMomentumScrollEnd={follow}
        scrollEventThrottle={16}
        style={{ flex: 1 }}
        accessibilityElementsHidden={sharing !== null}
      >
        {cards.map((x, i) => (
          <Page
            key={x.id}
            ref={(r) => {
              pages.current[i] = r;
            }}
            card={x}
            width={width}
            current={i === at}
            intro={i === 0 ? intro : null}
            onTap={(side) => go(side === "back" ? at - 1 : at + 1)}
            onAdjust={(d) => go(Math.min(total - 1, at + d))}
          />
        ))}
      </ScrollView>

      <View style={{ paddingHorizontal: space.lg, paddingBottom: insets.bottom + space.lg, paddingTop: space.md, gap: space.sm, minHeight: 48 + space.md }}>
        {card.share ? (
          <Button label={t("recap:screen.shareCard")} icon={<Share2 size={18} color={c.onAccent} />} onPress={() => setSharing(card)} />
        ) : (
          <Text variant="caption" tone="muted" align="center" style={{ paddingVertical: space.md }}>
            {t("recap:screen.notShared")}
          </Text>
        )}
        {last ? <Button label={t("recap:screen.done")} variant="secondary" onPress={onClose} /> : null}
      </View>
      <StoryShareSheet share={sharing?.share ?? null} id={`${kind}-${sharing?.id ?? ""}`} onClose={() => setSharing(null)} />
    </View>
  );
}

type PageProps = {
  ref: (r: ComponentRef<typeof Pressable> | null) => void;
  card: StoryCard;
  width: number;
  /** Only the current card is in the accessibility tree. */
  current: boolean;
  intro: string | null;
  onTap: (side: "back" | "next") => void;
  onAdjust: (d: 1 | -1) => void;
};

function Page({ ref, card, width, current, intro, onTap, onAdjust }: PageProps) {
  const c = useColours();
  const scheme = useScheme();
  const ink = shareColours[scheme === "light" ? "light" : "dark"];
  const art = card.art;
  const note = card.stravaLeftOut ? t("recap:screen.stravaNote") : null;
  return (
    <Pressable
      ref={ref}
      onPress={(e) => {
        const x = I18nManager.isRTL ? width - e.nativeEvent.locationX : e.nativeEvent.locationX;
        onTap(x < width * BACK_ZONE ? "back" : "next");
      }}
      accessible={current}
      accessibilityElementsHidden={!current}
      importantForAccessibility={current ? "yes" : "no-hide-descendants"}
      accessibilityRole="adjustable"
      accessibilityLabel={[intro, card.sentence, note].filter(Boolean).join(" ")}
      accessibilityHint={t("recap:screen.progressHint")}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) => onAdjust(e.nativeEvent.actionName === "increment" ? 1 : -1)}
      style={{ width }}
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingHorizontal: space.xxl, paddingVertical: space.xxl, gap: space.md }} showsVerticalScrollIndicator>
        {intro ? (
          <Text variant="body" tone="muted">
            {intro}
          </Text>
        ) : null}
        <Text variant="label" tone="accent">
          {card.eyebrow}
        </Text>
        <Text variant="figure" maxFontSizeMultiplier={1.4} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontVariant: ["tabular-nums"] }}>
          {card.value}
        </Text>
        <Text variant="heading">{card.title}</Text>
        {art ? (
          <View style={{ alignSelf: "stretch", aspectRatio: 320 / 170, borderRadius: radius.inner, borderCurve: "continuous", backgroundColor: c.surface, alignItems: "center", justifyContent: "center" }}>
            <ShareCardView scene={{ width: 320, height: 150, nodes: comparisonArt(art, { main: ink.accent, shade: ink.soft, cut: c.surface as string, dark: ink.art }) }} width={Math.min(width - space.xxl * 2, 420) * 0.8} body="male" name={`art-${card.id}`} />
          </View>
        ) : null}
        <Text variant="body" tone="muted">
          {card.detail}
        </Text>
        {note ? (
          <Text variant="body" tone="muted">
            {note}
          </Text>
        ) : null}
      </ScrollView>
    </Pressable>
  );
}
