// Progress: the muscle map, this week's sets per muscle, and progress photos. Everything shown is worked out in
// packages/core. Photos are private: they never appear on Squad, leagues or share cards.
import { t } from "@/lib/i18n";
import { MUSCLE_SHADES } from "@4core/core/muscle-colours";
import { LEVEL_INDEX, NOT_ENOUGH_DATA, setsText, VOLUME_BASIS_NOTE, weekSummary, WEEK_STATUS_LABELS, type RegionResult, type WeekRegion, type WeekStatus } from "@4core/core/muscle-map";
import { REGION_LABELS, type MuscleRegion } from "@4core/core/muscle-regions";
import { photoDays, photoStreakText, POSES, POSE_LABELS } from "@4core/core/progress-photos";
import { LEVEL_LABELS, STRENGTH_LEVELS } from "@4core/core/strength-standards";
import { Image } from "expo-image";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Camera, Columns2, Lock } from "lucide-react-native";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { HowLink } from "@/components/HowLink";
import { MuscleBody, type Shade } from "@/components/progress/MuscleBody";
import { useBodyMap, useMuscleMap, usePhotos, usePhotoSources } from "@/data/progress";
import { useFormat } from "@/lib/units";
import { Button, Card, ChevronRight, radius, SegmentedControl, space, Text, useColours, useScheme } from "@/ui";
import { locale } from "@4core/core/i18n";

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
      <Stack.Screen options={{ title: t("screens:progress.index.progress") }} />
      <SegmentedControl options={[{ value: "map", label: t("screens:progress.index.muscles") }, { value: "week", label: t("screens:progress.index.thisWeek") }, { value: "photos", label: t("screens:progress.index.photos") }]} value={segment} onChange={setSegment} />
      {segment === "map" ? <MapView regions={map.regions} loading={map.loading} /> : null}
      {segment === "week" ? <WeekView week={map.week} loading={map.loading} /> : null}
      {segment === "photos" ? <PhotosView /> : null}
    </ScrollView>
  );
}

// ---------------------------------------------------------------- Muscles

function SideSwitch({ side, onChange }: { side: "front" | "back"; onChange: (s: "front" | "back") => void }) {
  return <SegmentedControl options={[{ value: "front", label: t("screens:progress.index.front") }, { value: "back", label: t("screens:progress.index.back") }]} value={side} onChange={onChange} />;
}

function MapView({ regions, loading }: { regions: RegionResult[] | null; loading: boolean }) {
  const c = useColours();
  const shadesFor = MUSCLE_SHADES[useScheme()].levels;
  const gender = useBodyMap();
  const [side, setSide] = useState<"front" | "back">("front");
  const [picked, setPicked] = useState<MuscleRegion | null>(null);
  const pickedRow = regions?.find((r) => r.region === picked);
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
        <MuscleBody side={side} gender={gender} shades={shades} muted={empty} selected={picked} onPress={setPicked} />
        {/* With nothing to show yet, the empty line below says what to do: no “Tap a muscle” hint above it. */}
        {empty && !picked ? null : <Callout region={picked} colour={pickedRow?.level ? shadesFor[LEVEL_INDEX[pickedRow.level] - 1]! : null} text={pickedRow ? levelName(pickedRow) : ""} />}
        {empty ? (
          <Text tone="muted" align="center">{NOT_ENOUGH_DATA()}</Text>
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
        <HowLink topic="muscles" centred />
      </Card>
      <Card onPress={() => router.push("/progress/best-lifts")} accessibilityLabel={t("screens:progress.index.knowYourBestLiftsAdd")} style={{ padding: space.lg }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text variant="subheading">{t("screens:progress.index.knowYourBestLifts")}</Text>
            <Text variant="caption" tone="muted">{t("screens:progress.index.addThemToFillThe")}</Text>
          </View>
          <ChevronRight size={18} color={c.textMuted} />
        </View>
      </Card>
      <RegionList title={t("screens:progress.index.strength")} rows={strength} onOpen={open} />
      <RegionList title={t("screens:progress.index.training")} note={VOLUME_BASIS_NOTE()} rows={volume} onOpen={open} />
    </>
  );
}

const levelName = (r: RegionResult) => (r.level ? LEVEL_LABELS[r.level] : r.status === "needs-lift" ? t("screens:progress.index.logAKeyLift") : t("screens:progress.index.notYet"));

/** The muscle just tapped: its name and what it shows, and the way to its details. */
function Callout({ region, colour, text }: { region: MuscleRegion | null; colour: string | null; text: string }) {
  const c = useColours();
  if (!region) return <Text variant="caption" tone="muted" align="center">{t("screens:progress.index.tapAMuscleToSee")}</Text>;
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/progress/muscle/[region]", params: { region } })}
      accessibilityRole="button"
      accessibilityLabel={`${REGION_LABELS[region]}, ${text}`}
      accessibilityHint={t("screens:progress.index.opensTheDetails")}
      accessibilityLiveRegion="polite"
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 56, padding: space.md, borderRadius: radius.inner, backgroundColor: c.surface2, opacity: pressed ? 0.75 : 1 })}
    >
      {colour ? <View style={{ width: 20, height: 20, borderRadius: 6, backgroundColor: colour }} /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="bodyStrong">{REGION_LABELS[region]}</Text>
        <Text tone="muted">{text}</Text>
      </View>
      <ChevronRight size={18} color={c.textMuted} />
    </Pressable>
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
            accessibilityLabel={`${r.label}, ${r.level ? LEVEL_LABELS[r.level] : t("screens:progress.index.noLevelYet")}`}
            style={({ pressed }) => [{ minHeight: 56, paddingHorizontal: space.lg, paddingVertical: space.md, flexDirection: "row", alignItems: "center", gap: space.md, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }, pressed && { backgroundColor: c.pressed }]}
          >
            <Text variant="bodyStrong" style={{ flex: 1, minWidth: 0 }}>{r.label}</Text>
            <Text tone={r.level ? "accent" : "muted"} style={{ flexShrink: 1, textAlign: "right" }}>{levelName(r)}</Text>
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
  const [picked, setPicked] = useState<MuscleRegion | null>(null);
  const shadesFor = MUSCLE_SHADES[useScheme()].week;
  const colour: Record<WeekStatus, string> = { behind: shadesFor.behind, trained: shadesFor.trained, "to-come": shadesFor.toCome, none: c.track };
  const rows = (week ?? []).filter((r) => r.target > 0 || r.done > 0);
  const shades: Shade[] = rows.map((r) => ({ region: r.region, color: colour[r.status] }));
  const status = (r: WeekRegion) => (r.status === "none" ? "" : WEEK_STATUS_LABELS[r.status]);
  const pickedRow = rows.find((r) => r.region === picked);
  if (loading) return null;
  return (
    <>
      <Card style={{ gap: space.md, padding: space.lg }}>
        <SideSwitch side={side} onChange={setSide} />
        <MuscleBody side={side} gender={gender} shades={shades} selected={picked} onPress={setPicked} />
        <Callout region={picked} colour={pickedRow ? colour[pickedRow.status] : null} text={pickedRow ? [status(pickedRow), setsText(pickedRow.done, pickedRow.target)].filter(Boolean).join(", ") : t("screens:progress.index.notInThisWeekS")} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: space.md, rowGap: space.xs }}>
          {(["trained", "behind", "to-come"] as const).map((s) => <Legend key={s} colour={colour[s]} label={WEEK_STATUS_LABELS[s]} />)}
        </View>
        <Text tone="muted" align="center">{weekSummary(week ?? [])}</Text>
      </Card>
      <SectionLabel>{t("screens:progress.index.setsThisWeek")}</SectionLabel>
      <View style={{ marginTop: -space.md, marginBottom: -space.sm }}><HowLink topic="week" /></View>
      <View style={{ backgroundColor: c.surface, borderRadius: radius.card, padding: space.lg, gap: space.md }}>
        {rows.length === 0 ? <Text tone="muted">{t("screens:progress.index.yourPlanSSetsShow")}</Text> : null}
        {rows.map((r) => (
          <Pressable key={r.region} onPress={() => router.push({ pathname: "/progress/muscle/[region]", params: { region: r.region } })} accessibilityRole="button" accessibilityLabel={status(r) ? t("screens:progress.index.regionSpokenStatus", { label: r.label, sets: setsText(r.done, r.target), status: status(r) }) : t("screens:progress.index.regionSpoken", { label: r.label, sets: setsText(r.done, r.target) })} style={{ gap: space.xs }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: space.sm, rowGap: 2 }}>
              <Text variant="bodyStrong" style={{ flexGrow: 1 }}>{r.label}</Text>
              <Text variant="caption" style={{ color: r.status === "behind" ? c.warn : c.textMuted }}>{status(r)}</Text>
            </View>
            <Text variant="caption" tone="muted">{capital(setsText(r.done, r.target))}</Text>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: c.track, overflow: "hidden" }}>
              <View style={{ width: `${Math.min(100, r.target ? (r.done / r.target) * 100 : 100)}%`, height: 6, backgroundColor: colour[r.status] }} />
            </View>
          </Pressable>
        ))}
      </View>
    </>
  );
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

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
  const fmt = useFormat();
  const c = useColours();
  const photos = usePhotos();
  const days = useMemo(() => photoDays(photos.data ?? []), [photos.data]);
  const sources = usePhotoSources(photos.data ?? []);
  return (
    <>
      <Card style={{ gap: space.md, padding: space.lg }}>
        <Text variant="heading">{t("screens:progress.index.progressPhotos")}</Text>
        <Text tone="muted">{photoStreakText(days)}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
          <Lock size={14} color={c.textMuted} />
          <Text variant="caption" tone="muted" style={{ flex: 1 }}>{t("screens:progress.index.onlyYouCanSeeThese")}</Text>
        </View>
        <Button label={t("screens:progress.index.takePhotos")} icon={<Camera size={18} color={c.onAccent} />} onPress={() => router.push("/progress/photos/add")} />
        {days.length >= 2 ? <Button label={t("screens:progress.index.compare")} variant="secondary" icon={<Columns2 size={18} color={c.text} />} onPress={() => router.push("/progress/photos/compare")} /> : null}
      </Card>
      {days.map((d) => (
        <View key={d.date} style={{ gap: space.sm }}>
          <SectionLabel right={d.bodyweightKg ? <Text variant="caption" tone="muted">{fmt.weight(d.bodyweightKg)}</Text> : undefined}>{new Date(`${d.date}T12:00:00`).toLocaleDateString(locale(), { day: "numeric", month: "long", year: "numeric" })}</SectionLabel>
          <View style={{ flexDirection: "row", gap: space.sm }}>
            {POSES.map((pose) => {
              const p = d.poses[pose];
              const uri = p ? sources[p.id] : undefined;
              return (
                <View key={pose} style={{ flex: 1, gap: space.xs }}>
                  <View style={{ aspectRatio: 3 / 4, borderRadius: radius.inner, overflow: "hidden", backgroundColor: c.surface2, alignItems: "center", justifyContent: "center" }}>
                    {uri ? <Image source={{ uri }} style={{ width: "100%", height: "100%" }} contentFit="cover" accessibilityLabel={t("screens:progress.index.photo", { value: POSE_LABELS[pose] })} /> : p?.storagePath ? <ActivityIndicator color={c.textMuted} /> : <Text variant="caption" tone="muted">{p ? t("screens:progress.index.onAnotherPhone") : t("screens:progress.index.none")}</Text>}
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
