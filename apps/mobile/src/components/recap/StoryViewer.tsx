// The weekly recap and Wrapped as full-screen story cards. Swipe or tap the sides to move, progress segments at the
// top, Close at the top end, and Share and Done at the foot. The cards come from packages/core (recap.ts,
// wrapped.ts): this only draws them. Swiping is a native paging scroll, so it follows the finger; with Reduce Motion
// or a screen reader on, taps jump straight to the card.
//
// A screen reader hears only the current card, as one sentence with its place ("Card 2 of 6"), and moves with the
// adjustable actions: swipe up and down on iOS, the actions menu on Android. Focus moves to the new card after each
// move, so the Share button always belongs to the card being read. A double tap goes to the next card, as a tap does
// (storyActivation), and the card takes it as an action rather than a touch, so it can never land on Share below a
// card taller than its page. On the last card it closes, as Done does, which is what that card's hint points to.
import { t } from "@/lib/i18n";
import type { Story, StoryCard } from "@4core/core/recap";
import { Share2, X } from "lucide-react-native";
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { AccessibilityInfo, I18nManager, Platform, Pressable, ScrollView, useWindowDimensions, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ShareCardView } from "@/components/share/ShareCardView";
import { comparisonArt } from "@/components/share/art";
import { useReduceMotion } from "@/lib/motion";
import { Button, duration, ease, IconButton, radius, shareColours, space, Text, useColours, useScheme } from "@/ui";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { useBoldText, useScreenReader } from "@/ui/system-settings";
import { storyActivation, storyArtWidth, storyFooter, storyMoreAbove, storyMoreBelow, storyOverflows, storyTap } from "@4core/core/story-layout";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { figureLayout } from "./figure";
import { StoryShareSheet } from "./StoryShareSheet";

type Props = {
  story: Story;
  kind: "week" | "month";
  onClose: () => void;
  /** Called once the last card is on screen. */
  onReachEnd?: () => void;
  /** Drawn first in the last card's footer, above Share: the 4Core Plus mention, when the gate allows. */
  lastCardOffer?: ReactNode;
};

// The start of a card (STORY_BACK_ZONE) goes back, the rest goes on, as in other story viewers (storyTap in core).
type PageRef = ComponentRef<typeof Pressable>;

export function StoryViewer({ story, kind, onClose, onReachEnd, lastCardOffer }: Props) {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const still = useReduceMotion();
  const reader = useScreenReader();
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  const pages = useRef<Array<PageRef | null>>([]);
  // The page an animated move is heading for. Scroll events on the way there are ignored, so the index never
  // flicks back to the card being left.
  const moving = useRef<number | null>(null);
  // Set when a move came from a screen reader, so focus follows it once the new card is in the tree.
  const focusNext = useRef(false);
  const [shown, setAt] = useState(0);
  const [sharing, setSharing] = useState<StoryCard | null>(null);
  const cards = story.cards;
  const total = cards.length;
  // A new story (another week, a refetch with fewer cards) starts again at its first card.
  const storyKey = `${story.label}|${story.level}|${cards.map((x) => x.id).join(",")}`;
  useEffect(() => {
    moving.current = null;
    setAt(0);
    pager.current?.scrollTo({ x: 0, animated: false });
  }, [storyKey]);
  const at = Math.min(shown, total - 1);
  useEffect(() => {
    if (at === total - 1) onReachEnd?.();
  }, [at, total, onReachEnd]);

  useEffect(() => {
    if (!focusNext.current) return;
    focusNext.current = false;
    const page = pages.current[at];
    if (page) AccessibilityInfo.sendAccessibilityEvent(page, "focus");
  }, [at]);

  const go = (i: number, fromReader = false) => {
    if (i > total - 1) {
      // A tap past the last card closes the story, but never a screen reader's double tap: Done is there for that.
      if (!fromReader && !reader) onClose();
      return;
    }
    const next = Math.max(0, i);
    if (next === at) return;
    focusNext.current = fromReader || reader;
    // No slide with a screen reader on either: focus would land on a card still moving in, and the reader scrolls to
    // what it focuses anyway.
    const slide = !(still || reader || fromReader);
    moving.current = slide ? next : null;
    setAt(next);
    pager.current?.scrollTo({ x: next * width, animated: slide });
  };
  const follow = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    if (moving.current !== null) {
      if (Math.abs(x - moving.current * width) >= 1) return;
      moving.current = null;
    }
    setAt(Math.max(0, Math.min(total - 1, Math.round(x / width))));
  };
  // A finger on the pager, or the end of its motion, always ends a programmed move, so `moving` can never stick.
  const release = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    moving.current = null;
    follow(e);
  };
  const intro = story.level === "sparse" ? t(kind === "week" ? "recap:screen.sparseWeek" : "recap:screen.sparseMonth") : null;
  // Every page is exactly as tall as the pager, so a card too tall for it scrolls instead of being cut off.
  const [pageHeight, setPageHeight] = useState<number | undefined>(undefined);
  const measurePager = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    setPageHeight((was) => (was === h ? was : h));
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingTop: insets.top + space.sm, paddingHorizontal: space.lg, gap: space.md }}>
        <View accessible accessibilityLabel={t("recap:screen.progress", { n: at + 1, total })} style={{ flexDirection: "row", gap: space.xs }}>
          {cards.map((x, i) => (
            <View key={x.id} style={{ flex: 1, height: 4, borderRadius: radius.pill, backgroundColor: i <= at ? c.storyFill : c.storyTrack }} />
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
        onScrollBeginDrag={release}
        onMomentumScrollEnd={release}
        scrollEventThrottle={16}
        style={{ flex: 1 }}
        onLayout={measurePager}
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
            height={pageHeight}
            bottomInset={insets.bottom}
            current={i === at}
            place={t("recap:screen.progress", { n: i + 1, total })}
            lastCard={i === total - 1}
            intro={i === 0 ? intro : null}
            onTap={(side) => go(side === "back" ? at - 1 : at + 1)}
            onAdjust={(d) => go(Math.min(total - 1, at + d), true)}
            onActivate={() => {
              const next = storyActivation(at, total);
              if (next === "done") onClose();
              else if (next !== null) go(next, true);
            }}
            onShare={() => setSharing(x)}
            onDone={onClose}
            offer={i === total - 1 ? lastCardOffer : null}
          />
        ))}
      </ScrollView>

      <StoryShareSheet share={sharing?.share ?? null} id={`${kind}-${sharing?.id ?? ""}`} onClose={() => setSharing(null)} />
    </View>
  );
}

type PageProps = {
  ref: (r: PageRef | null) => void;
  card: StoryCard;
  width: number;
  /** The pager's height, once measured. */
  height: number | undefined;
  bottomInset: number;
  /** Only the current card is in the accessibility tree. */
  current: boolean;
  /** "Card 2 of 6", spoken as the card's value. */
  place: string;
  lastCard: boolean;
  intro: string | null;
  onTap: (side: "back" | "next") => void;
  onAdjust: (d: 1 | -1) => void;
  /** A screen reader's double tap on the card. */
  onActivate: () => void;
  onShare: () => void;
  onDone: () => void;
  offer?: ReactNode;
};

function Page({ ref, card, width, height, bottomInset, current, place, lastCard, intro, onTap, onAdjust, onActivate, onShare, onDone, offer }: PageProps) {
  const c = useColours();
  const scheme = useScheme();
  const ink = shareColours[scheme === "light" ? "light" : "dark"];
  const art = card.art;
  const note = card.stravaLeftOut ? t("recap:screen.stravaNote") : null;
  const { fontScale } = useWindowDimensions();
  const bold = useBoldText();
  const column = width - space.xxl * 2;
  const figure = /\d/.test(card.value) ? figureLayout(card.value, column, fontScale, bold) : null;
  const artWidth = storyArtWidth(column, fontScale);
  const footer = storyFooter(card.share !== null, lastCard);
  // One hint per card. The value already says "Card 5 of 5", so the last card only says how to leave or go back.
  const android = Platform.OS === "android";
  const hint = lastCard ? t(android ? "recap:screen.lastHintAndroid" : "recap:screen.lastHint") : t(android ? "recap:screen.progressHintAndroid" : "recap:screen.progressHint");
  // A card taller than its page scrolls. The tap target sits inside the ScrollView, so the scroll wins: iOS and Android
  // cancel a touch inside a scroll view once it starts to scroll. storyTap also drops any touch that moved, so a drag
  // never advances, goes back or closes, even on a card too short to scroll.
  const still = useReduceMotion();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const down = useRef({ x: 0, y: 0 });
  const scrolled = useRef(0);
  const [sizes, setSizes] = useState({ content: 0, page: 0 });
  const [more, setMore] = useState(false);
  const [above, setAbove] = useState(false);
  const overflows = storyOverflows(sizes.content, sizes.page);
  useEffect(() => {
    setMore(storyMoreBelow(sizes.content, sizes.page, scrolled.current));
    setAbove(storyMoreAbove(sizes.content, sizes.page, scrolled.current));
  }, [sizes.content, sizes.page]);
  // The scroll bar flashes once when an overflowing card comes on screen; the fade below the text says so still.
  useEffect(() => {
    if (current && overflows && !still) scroller.current?.flashScrollIndicators();
  }, [current, overflows, still]);
  return (
    <View style={{ width, height }} accessibilityElementsHidden={!current} importantForAccessibility={current ? "auto" : "no-hide-descendants"}>
      <View style={{ flex: 1 }}>
        <ScrollView
          ref={scroller}
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1 }}
          showsVerticalScrollIndicator
          alwaysBounceVertical={false}
          onLayout={(e) => {
            const page = e.nativeEvent.layout.height;
            setSizes((was) => (was.page === page ? was : { ...was, page }));
          }}
          onContentSizeChange={(_, content) => setSizes((was) => (was.content === content ? was : { ...was, content }))}
          onScroll={(e) => {
            scrolled.current = e.nativeEvent.contentOffset.y;
            const m = storyMoreBelow(sizes.content, sizes.page, scrolled.current);
            setMore((was) => (was === m ? was : m));
            const a = storyMoreAbove(sizes.content, sizes.page, scrolled.current);
            setAbove((was) => (was === a ? was : a));
          }}
          scrollEventThrottle={32}
        >
          <Pressable
            ref={ref}
            onPressIn={(e) => {
              down.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
            }}
            onPress={(e) => {
              const up = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
              // Each page fills the screen's width, so the touch's x on screen is its x on the card.
              const side = storyTap(down.current, up, up.x, width, I18nManager.isRTL);
              if (side) onTap(side);
            }}
            accessible={current}
            importantForAccessibility={current ? "yes" : "no"}
            accessibilityRole="adjustable"
            accessibilityLabel={[intro, card.sentence, note].filter(Boolean).join(" ")}
            accessibilityValue={{ text: place }}
            accessibilityHint={hint}
            // A double tap is the card's own action, never a touch: iOS VoiceOver calls onAccessibilityTap, and Android
            // TalkBack's click goes to "activate" (an iOS "activate" would only add a stray item to the actions rotor).
            onAccessibilityTap={onActivate}
            accessibilityActions={[
              { name: "increment", label: t("recap:screen.next") },
              { name: "decrement", label: t("recap:screen.previous") },
              // On the last card a double tap closes, as Done does (storyActivation), and TalkBack says so.
              ...(android ? [{ name: "activate", label: lastCard ? t("recap:screen.close") : t("recap:screen.next") }] : []),
            ]}
            onAccessibilityAction={(e) => {
              const name = e.nativeEvent.actionName;
              if (name === "activate") onActivate();
              else onAdjust(name === "increment" ? 1 : -1);
            }}
            style={{ flexGrow: 1, justifyContent: "center", paddingHorizontal: space.xxl, paddingVertical: space.xxl, gap: space.md }}
          >
              {intro ? (
                <Text variant="body" tone="muted">
                  {intro}
                </Text>
              ) : null}
              <Text variant="label" tone="accent">
                {card.eyebrow}
              </Text>
              {/* A word (a habit, a food the member typed) wraps in the heading style. A figure sits on one line when a small
                  cut is enough, else wraps only at a space, one Text per line so the lines sit close; it is made smaller
                  only when one word would not fit the card (figure.ts). Its size already includes the text size, so the
                  Text does not scale it again. */}
              {figure ? (
                <View>
                  {/* A negative margin, not gap: Yoga ignores a negative gap. */}
                  {figure.lines.map((line, i) => (
                    <Text key={i} variant="figure" allowFontScaling={false} style={{ fontSize: figure.fontSize, lineHeight: figure.lineHeight, marginTop: i > 0 ? figure.lineGap : 0, fontVariant: ["tabular-nums"] }}>
                      {line}
                    </Text>
                  ))}
                </View>
              ) : (
                <Text variant="title">{card.value}</Text>
              )}
              <Text variant="heading">{card.title}</Text>
              {art ? (
                // Smaller at large text, so the words around it still fit (storyArtWidth).
                <View style={{ width: artWidth, aspectRatio: 320 / 170, borderRadius: radius.inner, borderCurve: "continuous", backgroundColor: c.surface, alignItems: "center", justifyContent: "center" }}>
                  <ShareCardView scene={{ width: 320, height: 150, nodes: comparisonArt(art, { main: ink.accent, shade: ink.soft, cut: c.surface as string, dark: ink.art }) }} width={artWidth * 0.8} body="male" name={`art-${card.id}`} />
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
          </Pressable>
        </ScrollView>
        {above ? (
          // Once the card has scrolled, a fade at its top, so the words never run hard against the date line. It fades
          // in, or with Reduce Motion simply appears (storyMoreAbove).
          <ScrollFade edge="top" id={card.id} still={still} />
        ) : null}
        {more ? (
          // A still fade at the foot of the card while more of it is below.
          <ScrollFade edge="bottom" id={card.id} still />
        ) : null}
      </View>
      {/* The card's own footer (storyFooter): Done comes in with the last card, so nothing moves when it appears. */}
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: bottomInset + space.lg, gap: space.sm }}>
        {/* The 4Core Plus mention goes first, above Share, so Share and Done keep their places. It is drawn from the
            moment the last card is drawn (usePlusOffer draws it before it is reached), so nothing moves when it lands. */}
        {lastCard && offer ? offer : null}
        {footer.share ? (
          <Button label={t("recap:screen.shareCard")} icon={<Share2 size={18} color={c.onAccent} />} onPress={onShare} />
        ) : (
          <Text variant="label" tone="muted" align="center" style={{ paddingVertical: space.md }}>
            {t("recap:screen.notShared")}
          </Text>
        )}
        {footer.done ? <Button label={t("recap:screen.done")} variant={footer.donePrimary ? "primary" : "secondary"} onPress={onDone} /> : null}
      </View>
    </View>
  );
}

/**
 * A fade from the page's background over a card's top or bottom edge, where more of it is scrolled out of view. Not
 * read by screen readers, and never in the way of a touch. `still` draws it at once; otherwise it fades in and out.
 */
function ScrollFade({ edge, id, still }: { edge: "top" | "bottom"; id: string; still: boolean }) {
  const c = useColours();
  const top = edge === "top";
  return (
    <Animated.View
      entering={still ? undefined : FadeIn.duration(duration.small).easing(ease.out)}
      exiting={still ? undefined : FadeOut.duration(duration.small).easing(ease.out)}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: "absolute", start: 0, end: 0, height: space.huge, ...(top ? { top: 0 } : { bottom: 0 }) }}
    >
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={`${edge}-${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.bg as string} stopOpacity={top ? 1 : 0} />
            <Stop offset="1" stopColor={c.bg as string} stopOpacity={top ? 0 : 1} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${edge}-${id})`} />
      </Svg>
    </Animated.View>
  );
}
