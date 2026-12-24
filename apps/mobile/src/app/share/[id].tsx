// Share a workout: swipe between cards, pick a size and a style, then save or send the one on screen.
import { t } from "@/lib/i18n";
import { sharedWithOthers } from "@4core/core/activity-sources";
import { ageOn } from "@4core/core/game-replay";
import { POSE_LABELS } from "@4core/core/progress-photos";
import { isPublicLinkCard, linkPictureName, linkStats, offersPublicLink } from "@4core/core/share-links";
import { MAX_PICKED_STATS, SHARE_CARD_LABELS, SHARE_SIZES, defaultPickedStats, shareCards, shareFileName, toggleStat, type ShareCardId, type ShareSize, type ShareStatId, type ShareStyle } from "@4core/core/share-cards";
import { workoutDateLabel } from "@4core/core/train";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams } from "expo-router";
import { Camera, Images, UserRound } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Linking, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { ShareCardView } from "@/components/share/ShareCardView";
import { shareScene } from "@/components/share/scene";
import { useLinkCardExport } from "@/components/share/useShareLink";
import { localDateKey } from "@4core/core/data";
import { useTodayCores } from "@/data/fuel";
import { useBodyMap, usePhotos, usePhotoSources } from "@/data/progress";
import { useDailyProgress, useGameState, useProfile } from "@/data/queries";
import { WorkoutLookup } from "@/components/train/WorkoutLookup";
import { useHistoryWorkout } from "@/data/train";
import { useGpsSession } from "@/lib/gps-recorder";
import { haptic } from "@/lib/haptics";
import { useLiveState } from "@/lib/live-workout";
import { preparePhoto } from "@/lib/share-image";
import { useUnits } from "@/lib/prefs";
import { Chip, EmptyState, SegmentedControl, radius, shareColours, space, Text, useColours, useScheme, useToast } from "@/ui";
import { trackPrompt } from "@/lib/analytics";

/** Behind a sticker, so white or black ink can be seen. It is not part of the picture. */
const STICKER_GROUND: Record<ShareStyle, string> = shareColours.stickerGround;

export default function ShareScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColours();
  const toast = useToast();
  const scheme = useScheme();
  const window = useWindowDimensions();
  const history = useHistoryWorkout(id);
  const { finished } = useLiveState();
  const ran = useGpsSession().finished;
  const profile = useProfile();
  const game = useGameState();
  const { cores } = useTodayCores();
  const body = useBodyMap();

  // A workout or run just finished on the phone first: it is complete (a GPS route included) before the server copy
  // catches up.
  const workout = [finished?.entry, ran?.entry].find((e) => e?.id === id) ?? history.data?.workouts.find((w) => w.id === id) ?? null;
  // The rings are the workout's day: live for today, else the row saved that day.
  const isToday = workout?.date === localDateKey();
  const saved = useDailyProgress(workout?.date ?? localDateKey()).data;
  const ringValues = isToday
    ? cores && { energy: cores.energy, performance: cores.performance, hydration: cores.hydration, recovery: cores.recovery }
    : saved
      ? { energy: Number(saved.energy_pct), performance: Number(saved.performance_pct), hydration: Number(saved.hydration_pct), recovery: Number(saved.recovery_pct) }
      : null;
  const ringKey = JSON.stringify(ringValues);
  const units = useUnits();
  const cards = useMemo(
    () =>
      workout
        ? shareCards({
            workout,
            firstName: profile.data?.first_name,
            age: ageOn(profile.data?.date_of_birth, Date.now()),
            cores: ringValues,
            today: localDateKey(),
            streakDays: game.data?.streak_days ?? 0,
            units,
          })
        : null,
    [workout, profile.data, ringKey, game.data?.streak_days, units],
  );

  const [size, setSize] = useState<ShareSize>("story");
  const [style, setStyle] = useState<ShareStyle>(scheme === "light" ? "light" : "dark");
  const [index, setIndex] = useState(0);
  // Where the pager opens. Set when the size changes, so it stays on the same card, and never while it is moving.
  const [startAt, setStartAt] = useState(0);
  const [picked, setPicked] = useState<ShareStatId[] | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const current = cards ? cards.ids[Math.min(index, cards.ids.length - 1)]! : "summary";
  const stats = picked ?? (cards ? defaultPickedStats(cards) : []);
  const age = ageOn(profile.data?.date_of_birth, Date.now());
  // A public link only for the cards that may have one, 18+ and never Strava (offersPublicLink in core).
  const linkable = workout !== null && cards !== null && offersPublicLink({ age, kind: "workout", card: current, source: workout.cardio?.source ?? null });
  const { buttons, picture } = useLinkCardExport(
    cards && {
      id: `${current}-${style}-${photo ?? ""}`,
      sceneAt: (at) => shareScene(current, cards, { style, size: at, picked: stats, hasPhoto: photo !== null }),
      // A link's picture never has a route (a GPS session's Summary is drawn with its stats only), and a name only if
      // the word filter passes it.
      linkSceneAt: (at) => shareScene(current, { ...cards, firstName: linkPictureName(cards.firstName) }, { style, size: at, picked: stats, hasPhoto: photo !== null, forLink: true }),
      size,
      style,
      fileName: shareFileName(cards.title, current),
      body,
      photo,
      sticker: current === "sticker",
      disabled: current === "photo" && !photo,
      link: linkable && workout && isPublicLinkCard("workout", current) ? { kind: "workout", card: current, workoutId: workout.id, title: cards.title, stats: linkStats(current, cards.stats) } : null,
    },
  );

  // Strava's terms: its activities are shown only to the member, so never on a card.
  if (workout && !sharedWithOthers(workout.cardio?.source)) {
    return (
      <SheetScreen title={t("screens:share.id.shareWorkout")}>
        <EmptyState title={t("screens:share.id.privateToYou")} body={t("screens:share.id.activitiesFromStravaCanT")} />
      </SheetScreen>
    );
  }

  if (!workout || !cards) {
    return (
      <SheetScreen title={t("screens:share.id.shareWorkout")}>
        <WorkoutLookup state={history.state === "shown" ? "not-found" : history.state} onRetry={history.retry} notFound={{ title: t("screens:share.id.workoutNotFound"), body: t("screens:share.id.itMayStillBeSaving") }} />
      </SheetScreen>
    );
  }

  const sceneOf = (card: ShareCardId) => shareScene(card, cards, { style, size, picked: stats, hasPhoto: photo !== null });
  // Each card fits the space left by the header, the controls and the buttons, whatever the phone.
  const frame = SHARE_SIZES[size];
  const cardH = Math.min(window.height * 0.47, (window.width - space.xl * 4) * (frame.height / frame.width));
  const cardW = cardH * (frame.width / frame.height);
  const step = cardW + space.md;
  const side = (window.width - cardW) / 2;

  const usePicture = async (uri: string) => {
    try {
      setPhoto(await preparePhoto(uri));
    } catch {
      toast(t("errors:share.id.couldNotUseThatPhoto"), "error");
    }
  };

  return (
    <SheetScreen
      title={t("screens:share.id.shareWorkout")}
      subtitle={`${workout.title}, ${workoutDateLabel(workout.date)}`}
      footer={
        <View style={{ gap: space.md }}>
          {/* Held above the buttons, not in the scroll, so choosing a photo is always in full view. */}
          {current === "photo" ? <PhotoPicker onPick={usePicture} /> : null}
          {buttons}
        </View>
      }
    >
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <View style={{ flexGrow: 1, flexBasis: 150 }}>
          <SegmentedControl role="choice" accessibilityLabel={t("screens:ui.access.shareSize")} options={[{ value: "story", label: SHARE_SIZES.story.label }, { value: "post", label: SHARE_SIZES.post.label }]} value={size} onChange={(to) => { setStartAt(index); setSize(to); }} />
        </View>
        <View style={{ flexGrow: 1, flexBasis: 150 }}>
          <SegmentedControl role="choice" accessibilityLabel={t("screens:ui.access.shareStyle")} options={[{ value: "dark", label: t("screens:share.id.dark") }, { value: "light", label: t("screens:share.id.light") }]} value={style} onChange={setStyle} />
        </View>
      </View>

      <ScrollView
        key={size}
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={step}
        disableIntervalMomentum
        contentOffset={{ x: startAt * step, y: 0 }}
        onScroll={(e) => {
          const at = Math.round(e.nativeEvent.contentOffset.x / step);
          setIndex(Math.max(0, Math.min(cards.ids.length - 1, at)));
        }}
        scrollEventThrottle={32}
        style={{ marginHorizontal: -space.xl }}
        contentContainerStyle={{ paddingHorizontal: side, gap: space.md }}
      >
        {cards.ids.map((card, i) => {
          const s = sceneOf(card);
          return (
            <View key={card} style={{ width: cardW, height: cardH, borderRadius: radius.inner, overflow: "hidden", borderWidth: 1, borderColor: c.border, justifyContent: "center", backgroundColor: card === "sticker" ? STICKER_GROUND[style] : "transparent" }}>
              {/* Only the card on screen and its neighbours are drawn. */}
              {Math.abs(i - index) <= 1 ? <ShareCardView scene={s} width={cardW} photo={photo} body={body} name={t("screens:share.id.view", { card })} label={t("screens:share.id.cardOf", { value: SHARE_CARD_LABELS[card], value2: i + 1, ids: cards.ids.length })} /> : null}
            </View>
          );
        })}
      </ScrollView>

      <View style={{ gap: space.sm, alignItems: "center" }}>
        <Text variant="label">{SHARE_CARD_LABELS[current]}</Text>
        {/* Right under the card, so it is never below the buttons at the foot. */}
        {current === "photo" && photo ? <Chip label={t("screens:share.id.removePhoto")} onPress={() => setPhoto(null)} /> : null}
        <View style={{ flexDirection: "row", gap: 6 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {cards.ids.map((card, i) => <View key={card} style={{ width: i === index ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: i === index ? c.accentText : c.borderStrong }} />)}
        </View>
      </View>

      {current === "photo" || current === "sticker" ? (
        <View style={{ gap: space.sm }}>
          <Text variant="caption" tone="muted">{t("screens:share.id.chooseUpToStats", { MAX_PICKED_STATS })}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {cards.stats.map((s) => <Chip key={s.id} label={s.label} selected={stats.includes(s.id)} onPress={() => { haptic.tap(); setPicked(toggleStat(stats, s.id)); }} />)}
          </View>
        </View>
      ) : null}

      {picture}
    </SheetScreen>
  );
}

/** Take a photo, pick one, or (only if asked) pick one of the member's progress photos. */
function PhotoPicker({ onPick }: { onPick: (uri: string) => Promise<void> }) {
  const c = useColours();
  const toast = useToast();
  const [showProgress, setShowProgress] = useState(false);

  const take = async () => {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    trackPrompt("camera", granted);
    if (!granted) return toast(t("errors:share.id.n4coreNeedsTheCameraTo"), "error", { action: { label: t("screens:share.id.settings"), onPress: () => void Linking.openSettings() } });
    try {
      const shot = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.9 });
      if (!shot.canceled && shot.assets[0]) await onPick(shot.assets[0].uri);
    } catch {
      toast(t("errors:share.id.theCameraIsNotAvailable"), "error");
    }
  };
  const choose = async () => {
    const chosen = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.9 });
    if (!chosen.canceled && chosen.assets[0]) await onPick(chosen.assets[0].uri);
  };

  const option = (label: string, icon: React.ReactNode, onPress: () => void) => (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ flex: 1, minHeight: 72, borderRadius: radius.inner, backgroundColor: c.surface2, alignItems: "center", justifyContent: "center", gap: space.xs, padding: space.sm, opacity: pressed ? 0.75 : 1 })}>
      {icon}
      {/* Three across at any text size, so the words stop growing sooner than body text. */}
      <Text variant="caption" align="center" maxFontSizeMultiplier={1.35}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ gap: space.md }}>
      {showProgress ? <ProgressPhotos onPick={onPick} /> : null}
      <View style={{ flexDirection: "row", gap: space.sm }}>
        {option(t("screens:share.id.takePhoto"), <Camera size={20} color={c.text} />, () => void take())}
        {option(t("screens:share.id.choosePhoto"), <Images size={20} color={c.text} />, () => void choose())}
        {option(t("screens:share.id.progressPhotos"), <UserRound size={20} color={c.text} />, () => setShowProgress((x) => !x))}
      </View>
    </View>
  );
}

/** Loaded only once the member opens it: progress photos never show up here by themselves. */
function ProgressPhotos({ onPick }: { onPick: (uri: string) => Promise<void> }) {
  const c = useColours();
  const photos = usePhotos();
  const sources = usePhotoSources(photos.data ?? []);
  const list = (photos.data ?? []).filter((p) => sources[p.id]);
  if (photos.isPending) return null;
  if (!list.length) return <Text variant="caption" tone="muted">{t("screens:share.id.noProgressPhotosYet")}</Text>;
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="caption" tone="muted">{t("screens:share.id.onlyTheOneYouPick")}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        {list.map((p) => (
          <Pressable key={p.id} onPress={() => void onPick(sources[p.id]!)} accessibilityRole="button" accessibilityLabel={t("screens:share.id.progressPhoto", { value: POSE_LABELS[p.pose], workoutDateLabel: workoutDateLabel(p.takenOn) })} style={{ width: 72, height: 96, borderRadius: 12, overflow: "hidden", backgroundColor: c.surface2 }}>
            <Image source={{ uri: sources[p.id]! }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
