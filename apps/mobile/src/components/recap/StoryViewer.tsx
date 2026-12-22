// The weekly recap and Wrapped as full-screen story cards. Swipe or tap the sides to move, progress segments at the
// top, Close at the top end, and Share and Done at the foot. The cards come from packages/core (recap.ts,
// wrapped.ts): this only draws them. Swiping is a native paging scroll, so it follows the finger; with Reduce Motion
// or a screen reader on, taps jump straight to the card.
//
// A screen reader hears only the current card, as one sentence with its place ("Card 2 of 6"), and moves with the
// adjustable actions: swipe up and down on iOS, the actions menu on Android. Focus moves to the new card after each
// move, so the Share button always belongs to the card being read. A double tap on the last card does nothing: Done
// is the way out.
import { t } from "@/lib/i18n";
import type { Story, StoryCard } from "@4core/core/recap";
import { Share2, X } from "lucide-react-native";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { AccessibilityInfo, I18nManager, Platform, Pressable, ScrollView, useWindowDimensions, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ShareCardView } from "@/components/share/ShareCardView";
import { comparisonArt } from "@/components/share/art";
import { useReduceMotion } from "@/lib/motion";
import { Button, control, IconButton, radius, shareColours, space, Text, useColours, useScheme } from "@/ui";
import { useBoldText, useScreenReader } from "@/ui/system-settings";
import { figureLayout } from "./figure";
import { StoryShareSheet } from "./StoryShareSheet";

type Props = {
  story: Story;
  kind: "week" | "month";
  onClose: () => void;
};

/** The left part of a card goes back, the rest goes on, as in other story viewers. */
const BACK_ZONE = 0.3;

type PageRef = ComponentRef<typeof Pressable>;

export function StoryViewer({ story, kind, onClose }: Props) {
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
  const last = at === total - 1;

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
  const card = cards[at]!;
  const intro = story.level === "sparse" ? t(kind === "week" ? "recap:screen.sparseWeek" : "recap:screen.sparseMonth") : null;
  // Room for the footer's two rows on every card of a longer story, so nothing moves when Done appears on the last
  // one. The rows are measured at the member's text size (a Button grows past `control` at the largest sizes) by a
  // hidden copy below, which is never seen, read or touched.
  const [rows, setRows] = useState({ button: control, note: control });
  const measure = (key: "button" | "note") => (e: LayoutChangeEvent) => {
    const h = Math.ceil(e.nativeEvent.layout.height);
    setRows((r) => (r[key] === h ? r : { ...r, [key]: h }));
  };
  const first = Math.max(rows.button, rows.note);
  const footer = total > 1 ? first + space.sm + rows.button : first;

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
            place={t("recap:screen.progress", { n: i + 1, total })}
            lastCard={i === total - 1}
            intro={i === 0 ? intro : null}
            onTap={(side) => go(side === "back" ? at - 1 : at + 1)}
            onAdjust={(d) => go(Math.min(total - 1, at + d), true)}
          />
        ))}
      </ScrollView>

      <View style={{ paddingHorizontal: space.lg, paddingBottom: insets.bottom + space.lg, paddingTop: space.md, gap: space.sm, minHeight: footer + space.md + insets.bottom + space.lg, justifyContent: "flex-end" }}>
        {card.share ? (
          <Button label={t("recap:screen.shareCard")} icon={<Share2 size={18} color={c.onAccent} />} onPress={() => setSharing(card)} />
        ) : (
          <Text variant="label" tone="muted" align="center" style={{ paddingVertical: space.md }}>
            {t("recap:screen.notShared")}
          </Text>
        )}
        {last ? <Button label={t("recap:screen.done")} variant={card.share ? "secondary" : "primary"} onPress={onClose} /> : null}
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: "absolute", start: space.lg, end: space.lg, top: 0, opacity: 0 }}>
          <View onLayout={measure("button")}>
            <Button label={t("recap:screen.shareCard")} icon={<Share2 size={18} color={c.onAccent} />} onPress={() => {}} />
          </View>
          <Text variant="label" align="center" onLayout={measure("note")} style={{ paddingVertical: space.md }}>
            {t("recap:screen.notShared")}
          </Text>
        </View>
      </View>
      <StoryShareSheet share={sharing?.share ?? null} id={`${kind}-${sharing?.id ?? ""}`} onClose={() => setSharing(null)} />
    </View>
  );
}

type PageProps = {
  ref: (r: PageRef | null) => void;
  card: StoryCard;
  width: number;
  /** Only the current card is in the accessibility tree. */
  current: boolean;
  /** "Card 2 of 6", spoken as the card's value. */
  place: string;
  lastCard: boolean;
  intro: string | null;
  onTap: (side: "back" | "next") => void;
  onAdjust: (d: 1 | -1) => void;
};

function Page({ ref, card, width, current, place, lastCard, intro, onTap, onAdjust }: PageProps) {
  const c = useColours();
  const scheme = useScheme();
  const ink = shareColours[scheme === "light" ? "light" : "dark"];
  const art = card.art;
  const note = card.stravaLeftOut ? t("recap:screen.stravaNote") : null;
  const { fontScale } = useWindowDimensions();
  const bold = useBoldText();
  const figure = /\d/.test(card.value) ? figureLayout(card.value, width - space.xxl * 2, fontScale, bold) : null;
  // One hint per card. The value already says "Card 5 of 5", so the last card only says how to leave or go back.
  const android = Platform.OS === "android";
  const hint = lastCard ? t(android ? "recap:screen.lastHintAndroid" : "recap:screen.lastHint") : t(android ? "recap:screen.progressHintAndroid" : "recap:screen.progressHint");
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
      accessibilityValue={{ text: place }}
      accessibilityHint={hint}
      accessibilityActions={[
        { name: "increment", label: t("recap:screen.next") },
        { name: "decrement", label: t("recap:screen.previous") },
      ]}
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
