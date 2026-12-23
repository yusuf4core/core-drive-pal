// Collections, drawn: the strip on Fuel and Train, and one collection's list. Pure views: they take what to show and
// what to do on a tap as props, so the development preview (app/dev/collections.tsx) draws them from made-up state.
// What is shown, in what order and in what words is packages/core/src/collections.ts.
import { COLLECTION_TEXT, type CollectionCard, type CollectionItem, type CollectionPage } from "@4core/core/collections";
import { ScrollView, useWindowDimensions, View } from "react-native";
import Animated, { FadeOut, LinearTransition } from "react-native-reanimated";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { useReduceMotion } from "@/lib/motion";
import { Bone, Button, Card, ChevronRight, duration, ease, EmptyState, ListGroup, ListRow, PressableScale, radius, Skeleton, space, Text, useColours } from "@/ui";

/** Above this text size the strip becomes a list, so no title is cut short. */
const LIST_AT = 1.35;

/** The way into collections: a short strip under its own label, or a list at the largest text sizes. */
export function CollectionStripView({ cards, onOpen }: { cards: CollectionCard[]; onOpen: (id: CollectionCard["id"]) => void }) {
  const c = useColours();
  const { fontScale } = useWindowDimensions();
  if (!cards.length) return null;
  if (fontScale >= LIST_AT) {
    return (
      <ListGroup title={COLLECTION_TEXT.strip()}>
        {cards.map((card) => (
          <ListRow key={card.id} label={card.title} detail={card.detail} onPress={() => onOpen(card.id)} />
        ))}
      </ListGroup>
    );
  }
  return (
    <View style={{ gap: space.sm }}>
      <SectionLabel>{COLLECTION_TEXT.strip()}</SectionLabel>
      {/* Bleeds to the screen edges so the next card peeks in, which says there is more to scroll. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.lg }} contentContainerStyle={{ paddingHorizontal: space.lg, gap: space.sm, alignItems: "stretch" }}>
        {cards.map((card) => (
          <PressableScale
            key={card.id}
            onPress={() => onOpen(card.id)}
            accessibilityRole="button"
            accessibilityLabel={COLLECTION_TEXT.openCollection(card.title, card.detail)}
            scale={0.97}
            // flexGrow 0: the card keeps its width, and its surface fills the touch area, so every card in the strip
            // is as tall as the tallest (PressableScale grows the inner view when told how the outer one grows).
            style={{ width: 176, flexGrow: 0, minHeight: 104, padding: space.lg, gap: space.xs, borderRadius: radius.inner, backgroundColor: c.surface, justifyContent: "space-between" }}
          >
            <View style={{ gap: space.xxs }}>
              <Text variant="bodyStrong" numberOfLines={2}>{card.title}</Text>
              <Text variant="caption" tone="muted" numberOfLines={2}>{card.detail}</Text>
            </View>
            <View style={{ alignSelf: "flex-end" }}>
              <ChevronRight size={16} color={c.textMuted} />
            </View>
          </PressableScale>
        ))}
      </ScrollView>
    </View>
  );
}

/** While the strip waits for the profile (the age rules need it): the same shape, quiet. */
export function CollectionStripLoading() {
  return (
    <Skeleton>
      <Bone width={160} height={18} />
      <View style={{ flexDirection: "row", gap: space.sm }}>
        <Bone width={176} height={104} radius={radius.inner} />
        <Bone width={176} height={104} radius={radius.inner} />
      </View>
    </Skeleton>
  );
}

type ViewProps = {
  /** null while the profile loads. */
  page: CollectionPage | null;
  /** The area the member came from, for the empty state's next step. */
  area: "fuel" | "train";
  /** The first-use hint, shown once. */
  hint: boolean;
  onDismissHint: () => void;
  onOpen: (item: CollectionItem) => void;
  /** The empty state's one next step: search foods, or the exercise library. */
  onEmptyAction: () => void;
};

// The hint leaves with a short fade and the list closes up under it; with Reduce Motion it fades and the list jumps.
const hintExit = FadeOut.duration(duration.small);
const closeUp = LinearTransition.duration(duration.item).easing(ease.inOut);

/** One collection: a line on what it is, the hint the first time, a ready session for Train, then its items. */
export function CollectionView({ page, area, hint, onDismissHint, onOpen, onEmptyAction }: ViewProps) {
  const still = useReduceMotion();
  const layout = still ? undefined : closeUp;
  if (page === null) {
    return (
      <Skeleton>
        <Bone width="70%" height={18} />
        <Bone height={56} radius={radius.card} />
        <Bone height={56} radius={radius.card} />
        <Bone height={56} radius={radius.card} />
      </Skeleton>
    );
  }
  const empty = COLLECTION_TEXT.empty(page.state === "ready" ? page.area : area);
  if (page.state === "missing" || (!page.session && page.items.length === 0)) {
    return <EmptyState title={empty.title} body={empty.body} action={{ label: empty.action, onPress: onEmptyAction }} />;
  }
  return (
    <View style={{ gap: space.xl }}>
      <Text tone="muted">{page.intro}</Text>
      {hint ? (
        <Animated.View exiting={hintExit}>
          <FirstUseHint onDismiss={onDismissHint} />
        </Animated.View>
      ) : null}
      {page.session ? (
        <Animated.View layout={layout}>
          <SessionCard item={page.session} onOpen={onOpen} />
        </Animated.View>
      ) : null}
      <Animated.View layout={layout} style={{ gap: space.xl }}>
        <ListGroup title={COLLECTION_TEXT.itemsSection(page.area)}>
          {page.items.map((item) => (
            <Row key={item.key} item={item} onOpen={onOpen} />
          ))}
        </ListGroup>
        {page.foot ? <Text variant="caption" tone="muted">{page.foot}</Text> : null}
      </Animated.View>
    </View>
  );
}

/** The ready session: the first thing to do here, so a card with its own button, not a plain row. */
function SessionCard({ item, onOpen }: { item: CollectionItem; onOpen: (item: CollectionItem) => void }) {
  return (
    <View style={{ gap: space.sm }}>
      <SectionLabel>{COLLECTION_TEXT.sessionSection()}</SectionLabel>
      <Card style={{ gap: space.md }}>
        <View accessible accessibilityLabel={item.spoken} style={{ gap: space.xxs }}>
          <Text variant="bodyStrong">{item.title}</Text>
          <Text variant="caption" tone="muted">{item.detail}</Text>
        </View>
        <Button label={COLLECTION_TEXT.sessionOpen()} accessibilityLabel={COLLECTION_TEXT.sessionOpen()} onPress={() => onOpen(item)} />
      </Card>
    </View>
  );
}

function Row({ item, onOpen }: { item: CollectionItem; onOpen: (item: CollectionItem) => void }) {
  return <ListRow label={item.title} detail={item.detail} accessibilityLabel={item.spoken} accessibilityHint={COLLECTION_TEXT.openHint(item.kind)} onPress={() => onOpen(item)} />;
}

/** One short line the first time, never a tutorial. */
function FirstUseHint({ onDismiss }: { onDismiss: () => void }) {
  const c = useColours();
  return (
    <View accessibilityRole="summary" style={{ backgroundColor: c.accentSoft, borderRadius: radius.inner, padding: space.lg, gap: space.sm }}>
      <Text variant="body">{COLLECTION_TEXT.hint()}</Text>
      {/* No side padding, so Got it lines up with the text above it. */}
      <Button label={COLLECTION_TEXT.hintDismiss()} variant="ghost" onPress={onDismiss} style={{ alignSelf: "flex-start", paddingHorizontal: 0 }} />
    </View>
  );
}
