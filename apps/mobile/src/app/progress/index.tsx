// Progress: the muscle map, this week's sets per muscle, and progress photos. Everything shown is worked out in
// packages/core. Photos are private: they never appear on Squad, leagues or share cards.
import { LEVEL_INDEX, NOT_ENOUGH_DATA, VOLUME_BASIS_NOTE, type RegionResult, type WeekRegion } from "@4core/core/muscle-map";
import { photoDays, photoStreakText, POSES, POSE_LABELS } from "@4core/core/progress-photos";
import { LEVEL_LABELS, STRENGTH_LEVELS } from "@4core/core/strength-standards";
import { Image } from "expo-image";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Camera, ChevronRight, Columns2, Lock } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { levelShades, MuscleBody, type Shade } from "@/components/progress/MuscleBody";
import { useBodyMap, useMuscleMap, usePhotos, usePhotoSources } from "@/data/progress";
import { Button, Card, radius, SegmentedControl, space, Text, useColours, useScheme } from "@/ui";

type Segment = "map" | "week" | "photos";

export default function ProgressScreen() {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ tab?: Segment }>();
  const [segment, setSegment] = useState<Segment>(params.tab ?? "map");
  const [refreshing, setRefreshing] = useState(false);
  const map = useMuscleMap();
  const photos = usePhotos();

  const refresh = async () => {
    setRefreshing(true);
    await Promise.allSettled([map.refetch(), photos.refetch()]);
    setRefreshing(false);
  };

  return (
    <ScrollView
      style={{ backgroundColor: c.bg }}
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl + insets.bottom }}
    >
      <Stack.Screen options={{ title: "Progress" }} />
      <SegmentedControl options={[{ value: "map", label: "Muscles" }, { value: "week", label: "This week" }, { value: "photos", label: "Photos" }]} value={segment} onChange={setSegment} />
      {segment === "map" ? <MapView regions={map.regions} loading={map.loading} /> : null}
      {segment === "week" ? <WeekView week={map.week} loading={map.loading} /> : null}
      {segment === "photos" ? <PhotosView /> : null}
    </ScrollView>
  );
}

// ---------------------------------------------------------------- Muscles

function SideSwitch({ side, onChange }: { side: "front" | "back"; onChange: (s: "front" | "back") => void }) {
  return <SegmentedControl options={[{ value: "front", label: "Front" }, { value: "back", label: "Back" }]} value={side} onChange={onChange} />;
}

function MapView({ regions, loading }: { regions: RegionResult[] | null; loading: boolean }) {
  const c = useColours();
  const shadesFor = levelShades(useScheme());
  const gender = useBodyMap();
  const [side, setSide] = useState<"front" | "back">("front");
  const list = regions ?? [];
  const empty = !loading && list.every((r) => r.status === "not-enough");
  const shades: Shade[] = list.flatMap((r) => (r.level ? [{ region: r.region, color: shadesFor[LEVEL_INDEX[r.level] - 1]! }] : []));
  const open = (region: string) => router.push({ pathname: "/progress/muscle/[region]", params: { region } });
  const strength = list.filter((r) => r.basis === "strength");
  const volume = list.filter((r) => r.basis === "volume");

  return (
    <>
      <Card style={{ gap: space.md, padding: space.lg }}>
        <SideSwitch side={side} onChange={setSide} />
        <MuscleBody side={side} gender={gender} shades={shades} muted={empty} onPress={open} />
        {empty ? (
          <Text tone="muted" align="center">{NOT_ENOUGH_DATA}</Text>
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: space.md, rowGap: space.xs }}>
            {STRENGTH_LEVELS.map((l, i) => (
              <View key={l} style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
                <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: shadesFor[i] }} />
                <Text variant="caption" tone="muted">{LEVEL_LABELS[l]}</Text>
              </View>
            ))}
          </View>
        )}
      </Card>
      <Card onPress={() => router.push("/progress/best-lifts")} accessibilityLabel="Know your best lifts? Add them to fill the map" style={{ padding: space.lg }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text variant="subheading">Know your best lifts?</Text>
            <Text variant="caption" tone="muted">Add them to fill the map now. Only logged sets earn XP.</Text>
          </View>
          <ChevronRight size={18} color={c.textMuted} />
        </View>
      </Card>
      <RegionList title="Strength" rows={strength} onOpen={open} />
      <RegionList title="Training" note={VOLUME_BASIS_NOTE} rows={volume} onOpen={open} />
    </>
  );
}

function RegionList({ title, note, rows, onOpen }: { title: string; note?: string; rows: RegionResult[]; onOpen: (r: string) => void }) {
  const c = useColours();
  if (!rows.length) return null;
  return (
    <View style={{ gap: space.sm }}>
      <SectionLabel>{title}</SectionLabel>
      {note ? <Text variant="caption" tone="muted">{note}.</Text> : null}
      <View style={{ backgroundColor: c.surface, borderRadius: radius.card, overflow: "hidden" }}>
        {rows.map((r, i) => (
          <Pressable
            key={r.region}
            onPress={() => onOpen(r.region)}
            accessibilityRole="button"
            accessibilityLabel={`${r.label}, ${r.level ? LEVEL_LABELS[r.level] : "no level yet"}`}
            style={({ pressed }) => [{ minHeight: 56, paddingHorizontal: space.lg, paddingVertical: space.md, flexDirection: "row", alignItems: "center", gap: space.md, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }, pressed && { backgroundColor: c.pressed }]}
          >
            <Text variant="bodyStrong" style={{ flex: 1, minWidth: 0 }}>{r.label}</Text>
            <Text tone={r.level ? "accent" : "muted"} style={{ flexShrink: 1, textAlign: "right" }}>{r.level ? LEVEL_LABELS[r.level] : r.status === "needs-lift" ? "Log a key lift" : "Not yet"}</Text>
            <ChevronRight size={18} color={c.textMuted} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- This week

function WeekView({ week, loading }: { week: WeekRegion[] | null; loading: boolean }) {
  const c = useColours();
  const gender = useBodyMap();
  const [side, setSide] = useState<"front" | "back">("front");
  const rows = (week ?? []).filter((r) => r.target > 0 || r.done > 0);
  const behind = rows.filter((r) => r.undertrained);
  const shades: Shade[] = rows.map((r) => ({ region: r.region, color: r.undertrained ? c.core.energy : r.done > 0 ? c.accentText : c.track }));
  if (loading) return null;
  return (
    <>
      <Card style={{ gap: space.md, padding: space.lg }}>
        <SideSwitch side={side} onChange={setSide} />
        <MuscleBody side={side} gender={gender} shades={shades} onPress={(region) => router.push({ pathname: "/progress/muscle/[region]", params: { region } })} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: space.md, rowGap: space.xs }}>
          <Legend colour={c.accentText} label="Trained" />
          <Legend colour={c.core.energy} label="Behind the plan" />
        </View>
        <Text tone="muted" align="center">{behind.length ? `Behind the plan so far: ${behind.map((r) => r.label.toLowerCase()).join(", ")}.` : rows.length ? "On track with the plan so far." : "No sets this week yet."}</Text>
      </Card>
      <SectionLabel>Sets this week</SectionLabel>
      <View style={{ backgroundColor: c.surface, borderRadius: radius.card, padding: space.lg, gap: space.md }}>
        {rows.length === 0 ? <Text tone="muted">Your plan’s sets show here once you have a plan.</Text> : null}
        {rows.map((r) => (
          <Pressable key={r.region} onPress={() => router.push({ pathname: "/progress/muscle/[region]", params: { region: r.region } })} accessibilityRole="button" accessibilityLabel={`${r.label}: ${r.done} of ${r.target} sets${r.undertrained ? ", behind the plan" : ""}`} style={{ gap: space.xs }}>
            <View style={{ flexDirection: "row", gap: space.sm }}>
              <Text variant="bodyStrong" style={{ flex: 1 }}>{r.label}</Text>
              <Text variant="data" style={{ color: r.undertrained ? c.warn : c.text }}>{r.done} / {r.target}</Text>
            </View>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: c.track, overflow: "hidden" }}>
              <View style={{ width: `${Math.min(100, r.target ? (r.done / r.target) * 100 : 100)}%`, height: 6, backgroundColor: r.undertrained ? c.core.energy : c.accentText }} />
            </View>
          </Pressable>
        ))}
      </View>
    </>
  );
}

function Legend({ colour, label }: { colour: string; label: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
      <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: colour }} />
      <Text variant="caption" tone="muted">{label}</Text>
    </View>
  );
}

// ---------------------------------------------------------------- Photos

function PhotosView() {
  const c = useColours();
  const photos = usePhotos();
  const days = useMemo(() => photoDays(photos.data ?? []), [photos.data]);
  const sources = usePhotoSources(photos.data ?? []);
  return (
    <>
      <Card style={{ gap: space.md, padding: space.lg }}>
        <Text variant="heading">Progress photos</Text>
        <Text tone="muted">{photoStreakText(days)}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
          <Lock size={14} color={c.textMuted} />
          <Text variant="caption" tone="muted" style={{ flex: 1 }}>Only you can see these. Never shared unless you pick one.</Text>
        </View>
        <Button label="Take photos" icon={<Camera size={18} color={c.onAccent} />} onPress={() => router.push("/progress/photos/add")} />
        {days.length >= 2 ? <Button label="Compare" variant="secondary" icon={<Columns2 size={18} color={c.text} />} onPress={() => router.push("/progress/photos/compare")} /> : null}
      </Card>
      {days.map((d) => (
        <View key={d.date} style={{ gap: space.sm }}>
          <SectionLabel right={d.bodyweightKg ? <Text variant="caption" tone="muted">{d.bodyweightKg} kg</Text> : undefined}>{new Date(`${d.date}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</SectionLabel>
          <View style={{ flexDirection: "row", gap: space.sm }}>
            {POSES.map((pose) => {
              const p = d.poses[pose];
              const uri = p ? sources[p.id] : undefined;
              return (
                <View key={pose} style={{ flex: 1, gap: space.xs }}>
                  <View style={{ aspectRatio: 3 / 4, borderRadius: radius.inner, overflow: "hidden", backgroundColor: c.surface2, alignItems: "center", justifyContent: "center" }}>
                    {uri ? <Image source={{ uri }} style={{ width: "100%", height: "100%" }} contentFit="cover" accessibilityLabel={`${POSE_LABELS[pose]} photo`} /> : <Text variant="caption" tone="muted">{p ? "On another phone" : "None"}</Text>}
                  </View>
                  <Text variant="caption" tone="muted" align="center">{POSE_LABELS[pose]}</Text>
                </View>
              );
            })}
          </View>
        </View>
      ))}
    </>
  );
}
