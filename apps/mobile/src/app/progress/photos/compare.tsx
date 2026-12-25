// Compare two days of progress photos, side by side or with a slider, with bodyweight and key lifts underneath.
import { t } from "@/lib/i18n";
import { compareRows, defaultComparison, photoDays, POSES, POSE_LABELS, sharedPose, type Pose } from "@4core/core/progress-photos";
import { Image } from "expo-image";
import { Stack } from "expo-router";
import { useMemo, useState } from "react";
import { ScrollView, View, type LayoutChangeEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { useMuscleMap, usePhotos, usePhotoSources } from "@/data/progress";
import { useUnits } from "@/lib/prefs";
import { Chip, fixed, radius, SegmentedControl, space, useColours, Text } from "@/ui";
import { locale } from "@4core/core/i18n";

const label = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" });

export default function ComparePhotos() {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const photos = usePhotos();
  const days = useMemo(() => photoDays(photos.data ?? []), [photos.data]);
  const sources = usePhotoSources(photos.data ?? []);
  const map = useMuscleMap();
  const unit = useUnits().weight;
  const initial = defaultComparison(days);
  const [before, setBefore] = useState<string | null>(null);
  const [after, setAfter] = useState<string | null>(null);
  const [mode, setMode] = useState<"side" | "slider">("side");
  const [wanted, setWanted] = useState<Pose>("front");
  const a = days.find((d) => d.date === (before ?? initial?.before));
  const b = days.find((d) => d.date === (after ?? initial?.after));
  const pose = a && b ? sharedPose(a, b, wanted) : null;
  const uriA = pose && a?.poses[pose] ? sources[a.poses[pose]!.id] : undefined;
  const uriB = pose && b?.poses[pose] ? sources[b.poses[pose]!.id] : undefined;
  const rows = a && b && map.input ? compareRows(a, b, map.input.sets, map.input, unit) : [];

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl + insets.bottom }}>
      <Stack.Screen options={{ title: t("screens:progress.photosCompare.compare") }} />
      {days.length < 2 ? <Text tone="muted">{t("screens:progress.photosCompare.takePhotosOnTwoDifferent")}</Text> : null}
      <DayPicker title={t("screens:progress.photosCompare.before")} days={days.map((d) => d.date)} value={a?.date ?? null} onChange={setBefore} />
      <DayPicker title={t("screens:progress.photosCompare.after")} days={days.map((d) => d.date)} value={b?.date ?? null} onChange={setAfter} />
      <SegmentedControl options={POSES.map((p) => ({ value: p, label: POSE_LABELS[p] }))} value={pose ?? wanted} onChange={setWanted} />
      <SegmentedControl options={[{ value: "side", label: t("screens:progress.photosCompare.sideBySide") }, { value: "slider", label: t("screens:progress.photosCompare.slider") }]} value={mode} onChange={setMode} />
      {a && b && pose ? (
        mode === "side" ? (
          <View style={{ flexDirection: "row", gap: space.sm }}>
            {[{ d: a, uri: uriA }, { d: b, uri: uriB }].map(({ d, uri }) => (
              <View key={d.date} style={{ flex: 1, gap: space.xs }}>
                <Photo uri={uri} label={`${POSE_LABELS[pose]}, ${label(d.date)}`} />
                <Text variant="caption" tone="muted" align="center">{label(d.date)}</Text>
              </View>
            ))}
          </View>
        ) : (
          <Slider before={uriA} after={uriB} labels={[label(a.date), label(b.date)]} />
        )
      ) : a && b ? (
        <Text tone="muted">{t("screens:progress.photosCompare.theseTwoDaysHaveNo")}</Text>
      ) : null}
      {rows.length ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>{t("screens:progress.photosCompare.underneath")}</SectionLabel>
          <View style={{ backgroundColor: c.surface, borderRadius: radius.card, padding: space.lg, gap: space.md }}>
            {rows.map((r) => (
              // Label over values, each free to wrap, so nothing is cut off at any text size.
              <View key={r.label} accessible style={{ gap: 2 }}>
                <Text variant="bodyStrong">{r.label}</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: space.md, rowGap: 2 }}>
                  <Text tone="muted" style={{ flexShrink: 1 }}>{r.line}</Text>
                  {r.change ? <Text variant="data" tone="accent" style={{ flexShrink: 1 }}>{r.change}</Text> : null}
                </View>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

function DayPicker({ title, days, value, onChange }: { title: string; days: string[]; value: string | null; onChange: (d: string) => void }) {
  return (
    <View style={{ gap: space.sm }}>
      <SectionLabel>{title}</SectionLabel>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        {[...days].reverse().map((d) => <Chip key={d} label={label(d)} selected={value === d} onPress={() => onChange(d)} />)}
      </ScrollView>
    </View>
  );
}

function Photo({ uri, label: text }: { uri: string | undefined; label: string }) {
  const c = useColours();
  return (
    <View style={{ aspectRatio: 3 / 4, borderRadius: radius.inner, overflow: "hidden", backgroundColor: c.surface2, alignItems: "center", justifyContent: "center" }}>
      {uri ? <Image source={{ uri }} style={{ width: "100%", height: "100%" }} contentFit="cover" accessibilityLabel={text} /> : <Text variant="caption" tone="muted">{t("screens:progress.photosCompare.loading")}</Text>}
    </View>
  );
}

/** The after photo over the before photo, cut at a handle you drag. */
function Slider({ before, after, labels }: { before: string | undefined; after: string | undefined; labels: [string, string] }) {
  const c = useColours();
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState(0.5);
  const move = (x: number) => width > 0 && setAt(Math.max(0, Math.min(1, x / width)));
  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => move(e.nativeEvent.locationX)}
      onResponderMove={(e) => move(e.nativeEvent.locationX)}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={t("screens:progress.photosCompare.sliderBetweenAnd", { value: labels[0], value2: labels[1] })}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(at * 100) }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) => setAt((v) => Math.max(0, Math.min(1, v + (e.nativeEvent.actionName === "increment" ? 0.1 : -0.1))))}
      style={{ aspectRatio: 3 / 4, borderRadius: radius.inner, overflow: "hidden", backgroundColor: c.surface2 }}
    >
      {before ? <Image source={{ uri: before }} style={{ position: "absolute", width: "100%", height: "100%" }} contentFit="cover" /> : null}
      <View pointerEvents="none" style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: `${at * 100}%`, overflow: "hidden" }}>
        {after ? <Image source={{ uri: after }} style={{ width, height: "100%" }} contentFit="cover" /> : null}
      </View>
      <View pointerEvents="none" style={{ position: "absolute", top: 0, bottom: 0, left: `${at * 100}%`, width: 3, marginLeft: -1.5, backgroundColor: fixed.white }} />
      <View pointerEvents="none" style={{ position: "absolute", top: "50%", left: `${at * 100}%`, width: 36, height: 36, marginLeft: -18, marginTop: -18, borderRadius: 18, backgroundColor: fixed.white, borderWidth: 2, borderColor: c.accent }} />
      <View pointerEvents="none" style={{ position: "absolute", bottom: space.sm, left: space.sm, right: space.sm, flexDirection: "row", justifyContent: "space-between" }}>
        <Text variant="caption" style={{ color: fixed.white, backgroundColor: fixed.scrim, paddingHorizontal: 6, borderRadius: 4 }}>{labels[1]}</Text>
        <Text variant="caption" style={{ color: fixed.white, backgroundColor: fixed.scrim, paddingHorizontal: 6, borderRadius: 4 }}>{labels[0]}</Text>
      </View>
    </View>
  );
}
