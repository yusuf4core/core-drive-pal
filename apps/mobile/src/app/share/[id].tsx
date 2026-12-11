// Share a workout: swipe between cards, pick a size and a style, then save or send the one on screen.
import { ageOn } from "@4core/core/game-replay";
import { POSE_LABELS } from "@4core/core/progress-photos";
import { MAX_PICKED_STATS, SHARE_CARD_LABELS, SHARE_SIZES, defaultPickedStats, shareCards, shareFileName, toggleStat, type ShareCardId, type ShareSize, type ShareStatId, type ShareStyle } from "@4core/core/share-cards";
import { workoutDateLabel } from "@4core/core/train";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams } from "expo-router";
import { Camera, Download, Images, Share2, UserRound } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { Linking, PixelRatio, Pressable, ScrollView, useColorScheme, useWindowDimensions, View } from "react-native";
import type Svg from "react-native-svg";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { ShareCardView, imagesIn } from "@/components/share/ShareCardView";
import { shareScene } from "@/components/share/scene";
import { localDateKey } from "@4core/core/data";
import { useTodayCores } from "@/data/fuel";
import { useBodyMap, usePhotos, usePhotoSources } from "@/data/progress";
import { useDailyProgress, useGameState, useProfile } from "@/data/queries";
import { useWorkoutHistory } from "@/data/train";
import { haptic } from "@/lib/haptics";
import { useLiveState } from "@/lib/live-workout";
import { canShareToInstagram, openShareSheet, pointsFor, preparePhoto, renderPng, saveToPhotos, shareToInstagram } from "@/lib/share-image";
import { Button, Chip, EmptyState, SegmentedControl, radius, space, Text, useColours, useToast } from "@/ui";

const PREPARING = "Preparing...";

/** Behind a sticker, so white or black ink can be seen. It is not part of the picture. */
const STICKER_GROUND: Record<ShareStyle, string> = { dark: "#3d3d3d", light: "#e4e4e4" };

export default function ShareScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColours();
  const toast = useToast();
  const scheme = useColorScheme();
  const window = useWindowDimensions();
  const history = useWorkoutHistory();
  const { finished } = useLiveState();
  const profile = useProfile();
  const game = useGameState();
  const { cores } = useTodayCores();
  const body = useBodyMap();

  const workout = history.data?.find((w) => w.id === id) ?? (finished?.entry.id === id ? finished.entry : null);
  // The rings are the workout's day: live for today, else the row saved that day.
  const isToday = workout?.date === localDateKey();
  const saved = useDailyProgress(workout?.date ?? localDateKey()).data;
  const ringValues = isToday
    ? cores && { energy: cores.energy, performance: cores.performance, hydration: cores.hydration, recovery: cores.recovery }
    : saved
      ? { energy: Number(saved.energy_pct), performance: Number(saved.performance_pct), hydration: Number(saved.hydration_pct), recovery: Number(saved.recovery_pct) }
      : null;
  const ringKey = JSON.stringify(ringValues);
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
          })
        : null,
    [workout, profile.data, ringKey, game.data?.streak_days],
  );

  const [size, setSize] = useState<ShareSize>("story");
  const [style, setStyle] = useState<ShareStyle>(scheme === "light" ? "light" : "dark");
  const [index, setIndex] = useState(0);
  // Where the pager opens. Set when the size changes, so it stays on the same card, and never while it is moving.
  const [startAt, setStartAt] = useState(0);
  const [picked, setPicked] = useState<ShareStatId[] | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "share" | "instagram" | null>(null);
  const [instagram, setInstagram] = useState(false);
  const svg = useRef<Svg>(null);
  /** The name of the picture that svg holds. */
  const drawn = useRef("");
  const loaded = useRef(new Set<string>());
  /** The pictures (logo, photo) of each drawing that have loaded, to know when a card can be saved. */
  const [ready, setReady] = useState("");
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    void canShareToInstagram().then(setInstagram);
  }, []);

  const current = cards ? cards.ids[Math.min(index, cards.ids.length - 1)]! : "summary";
  const exportNameAt = (at: ShareSize) => `export-${current}-${style}-${at}-${photo ?? ""}`;
  // A Story fills the screen, so Instagram always gets that size, whichever one is on show.
  const exportSize = busy === "instagram" ? "story" : size;
  const exportName = exportNameAt(exportSize);
  // Most cards are drawn at once. Only one that takes a moment shows as preparing, so a swipe never flickers, and
  // never for longer than makePng would wait.
  useEffect(() => {
    setSlow(false);
    if (ready === exportName) return;
    const on = setTimeout(() => setSlow(true), 250);
    const off = setTimeout(() => setSlow(false), 4000);
    return () => {
      clearTimeout(on);
      clearTimeout(off);
    };
  }, [ready, exportName]);

  if (!workout || !cards) {
    return (
      <SheetScreen title="Share workout">
        {history.isPending ? null : <EmptyState title="Workout not found" body="It may still be saving. Try again in a moment." />}
      </SheetScreen>
    );
  }

  const stats = picked ?? defaultPickedStats(cards);
  const sceneOf = (card: ShareCardId, at = size) => shareScene(card, cards, { style, size: at, picked: stats, hasPhoto: photo !== null });
  const needsPhoto = current === "photo" && !photo;
  // The card is still being drawn, or its picture is being made: the buttons say so rather than fading.
  const preparing = !needsPhoto && (busy !== null || slow);
  const markReady = () => {
    const name = drawn.current;
    const want = name === exportName ? imagesIn(sceneOf(current, exportSize)) : Infinity;
    if ([...loaded.current].filter((k) => k.startsWith(`${name}-`)).length >= want) setReady(name);
  };

  // Each card fits the space left by the header, the controls and the buttons, whatever the phone.
  const frame = SHARE_SIZES[size];
  const cardH = Math.min(window.height * 0.47, (window.width - space.xl * 4) * (frame.height / frame.width));
  const cardW = cardH * (frame.width / frame.height);
  const step = cardW + space.md;
  const side = (window.width - cardW) / 2;

  const makePng = async (at: ShareSize) => {
    const name = exportNameAt(at);
    const scene = sceneOf(current, at);
    const until = Date.now() + 4000;
    const pause = () => new Promise((r) => setTimeout(r, 50));
    // A change of size is drawn first.
    while (drawn.current !== name && Date.now() < until) await pause();
    const node = svg.current;
    if (!node || drawn.current !== name) throw new Error("The card is not ready");
    // The logo and photo load on their own time: wait for them, so no picture is ever missing.
    while ([...loaded.current].filter((k) => k.startsWith(`${name}-`)).length < imagesIn(scene) && Date.now() < until) await pause();
    return renderPng(node, scene, shareFileName(cards.title, current));
  };

  const run = async (kind: "save" | "share" | "instagram") => {
    if (busy) return;
    setBusy(kind);
    try {
      const uri = await makePng(kind === "instagram" ? "story" : size);
      if (kind === "save") {
        if (await saveToPhotos(uri)) {
          haptic.success();
          toast("Saved to Photos.");
        } else toast("4Core needs permission to save to Photos.", "error", { action: { label: "Settings", onPress: () => void Linking.openSettings() } });
      } else if (kind === "share") await openShareSheet(uri);
      else await shareToInstagram(uri, { sticker: current === "sticker", style });
    } catch {
      toast(kind === "instagram" ? "Could not open Instagram." : "Could not make the picture. Try again.", "error");
    } finally {
      setBusy(null);
    }
  };

  const usePicture = async (uri: string) => {
    try {
      setPhoto(await preparePhoto(uri));
    } catch {
      toast("Could not use that photo. Try another.", "error");
    }
  };

  return (
    <SheetScreen
      title="Share workout"
      subtitle={`${workout.title}, ${workoutDateLabel(workout.date)}`}
      footer={
        <View style={{ gap: space.md }}>
          {/* Held above the buttons, not in the scroll, so choosing a photo is always in full view. */}
          {current === "photo" ? <PhotoPicker onPick={usePicture} /> : null}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {instagram ? <Button label={preparing ? PREPARING : "Instagram Stories"} onPress={() => void run("instagram")} waiting={preparing} disabled={needsPhoto} style={{ flexGrow: 1, flexBasis: "100%" }} /> : null}
            <Button label={preparing ? PREPARING : "Save image"} variant="secondary" icon={preparing ? undefined : <Download size={18} color={c.text} />} onPress={() => void run("save")} waiting={preparing} disabled={needsPhoto} style={{ flexGrow: 1, flexBasis: "40%", paddingHorizontal: space.md }} />
            <Button label={preparing ? PREPARING : "Share"} variant={instagram ? "secondary" : "primary"} icon={preparing ? undefined : <Share2 size={18} color={instagram ? c.text : c.onAccent} />} onPress={() => void run("share")} waiting={preparing} disabled={needsPhoto} style={{ flexGrow: 1, flexBasis: "40%", paddingHorizontal: space.md }} />
          </View>
        </View>
      }
    >
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <View style={{ flexGrow: 1, flexBasis: 150 }}>
          <SegmentedControl options={[{ value: "story", label: SHARE_SIZES.story.label }, { value: "post", label: SHARE_SIZES.post.label }]} value={size} onChange={(to) => { setStartAt(index); setSize(to); }} />
        </View>
        <View style={{ flexGrow: 1, flexBasis: 150 }}>
          <SegmentedControl options={[{ value: "dark", label: "Dark" }, { value: "light", label: "Light" }]} value={style} onChange={setStyle} />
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
              {Math.abs(i - index) <= 1 ? <ShareCardView scene={s} width={cardW} photo={photo} body={body} name={`view-${card}`} label={`${SHARE_CARD_LABELS[card]} card, ${i + 1} of ${cards.ids.length}`} /> : null}
            </View>
          );
        })}
      </ScrollView>

      <View style={{ gap: space.sm, alignItems: "center" }}>
        <Text variant="label">{SHARE_CARD_LABELS[current]}</Text>
        {/* Right under the card, so it is never below the buttons at the foot. */}
        {current === "photo" && photo ? <Chip label="Remove photo" onPress={() => setPhoto(null)} /> : null}
        <View style={{ flexDirection: "row", gap: 6 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {cards.ids.map((card, i) => <View key={card} style={{ width: i === index ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: i === index ? c.accentText : c.borderStrong }} />)}
        </View>
      </View>

      {current === "photo" || current === "sticker" ? (
        <View style={{ gap: space.sm }}>
          <Text variant="caption" tone="muted">Choose up to {MAX_PICKED_STATS} stats</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {cards.stats.map((s) => <Chip key={s.id} label={s.label} selected={stats.includes(s.id)} onPress={() => { haptic.tap(); setPicked(toggleStat(stats, s.id)); }} />)}
          </View>
        </View>
      ) : null}

      {/* The picture itself, off screen, at the size that comes out at exactly the card's pixels. */}
      <View pointerEvents="none" style={{ position: "absolute", left: 10000, top: 0 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <ShareCardView key={exportName} svgRef={(node) => { svg.current = node; if (node) { drawn.current = exportName; markReady(); } }} scene={sceneOf(current, exportSize)} width={PixelRatio.roundToNearestPixel(pointsFor(sceneOf(current, exportSize).width))} photo={photo} body={body} name={exportName} onImage={(k) => { loaded.current.add(k); markReady(); }} />
      </View>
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
    if (!granted) return toast("4Core needs the camera to take a photo.", "error", { action: { label: "Settings", onPress: () => void Linking.openSettings() } });
    try {
      const shot = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.9 });
      if (!shot.canceled && shot.assets[0]) await onPick(shot.assets[0].uri);
    } catch {
      toast("The camera is not available.", "error");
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
        {option("Take photo", <Camera size={20} color={c.text} />, () => void take())}
        {option("Choose photo", <Images size={20} color={c.text} />, () => void choose())}
        {option("Progress photos", <UserRound size={20} color={c.text} />, () => setShowProgress((x) => !x))}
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
  if (!list.length) return <Text variant="caption" tone="muted">No progress photos yet.</Text>;
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="caption" tone="muted">Only the one you pick goes on the card.</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        {list.map((p) => (
          <Pressable key={p.id} onPress={() => void onPick(sources[p.id]!)} accessibilityRole="button" accessibilityLabel={`${POSE_LABELS[p.pose]} progress photo, ${workoutDateLabel(p.takenOn)}`} style={{ width: 72, height: 96, borderRadius: 12, overflow: "hidden", backgroundColor: c.surface2 }}>
            <Image source={{ uri: sources[p.id]! }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
