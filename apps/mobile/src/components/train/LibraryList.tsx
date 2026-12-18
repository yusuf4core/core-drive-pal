// The exercise library list: search, then filters for muscle, equipment and movement. Used by the library screen
// and by the add-exercise sheet of the plan and template editors.
import { t } from "@/lib/i18n";
import { musclesWorked } from "@4core/core/exercise-library";
import { countedIn, EQUIPMENT_TYPES, filterExercises, MOVEMENT_PATTERNS, MUSCLE_GROUPS, type EquipmentType, type Exercise, type MovementPattern, type MuscleGroup } from "@4core/core/exercises";
import { Plus } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useCustomExercises } from "@/data/library";
import { nextPage, PAGE_SIZE } from "@/lib/paging";
import { ChevronRight, Chip, radius, space, Text, TextField, useColours } from "@/ui";

const equipmentLabel = (id: string) => EQUIPMENT_TYPES.find((e) => e.id === id)?.label ?? t("exercises:equipment.other");

type Filter = { muscle: MuscleGroup | "all"; equipment: EquipmentType | "all"; movement: MovementPattern | "all" };

/**
 * `more` is a counter the screen bumps as its scroll nears the end: each bump shows another page. The whole
 * library is always reachable, a page at a time.
 */
export function LibraryList({ onPick, picking = false, more = 0 }: { onPick: (ex: Exercise) => void; picking?: boolean; more?: number }) {
  const c = useColours();
  const custom = useCustomExercises();
  const [query, setQuery] = useState("");
  const [f, setF] = useState<Filter>({ muscle: "all", equipment: "all", movement: "all" });
  const all = useMemo(
    () => filterExercises({ query, muscleGroup: f.muscle, equipment: f.equipment, movementPattern: f.movement }),
    // custom.data: the registry changes when the member's own exercises load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query, f, custom.data],
  );
  const [count, setCount] = useState(PAGE_SIZE);
  // A new search or filter starts from the first page.
  useEffect(() => setCount(PAGE_SIZE), [query, f]);
  useEffect(() => {
    if (more) setCount((n) => nextPage(n, all.length));
    // Only a new bump loads more, not a change in the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [more]);
  const shown = all.slice(0, count);
  return (
    <View style={{ gap: space.md }}>
      <TextField label={t("screens:train.libraryList.search")} value={query} onChangeText={setQuery} placeholder={t("screens:train.libraryList.nameMuscleOrEquipment")} autoCorrect={false} clearButtonMode="while-editing" />
      <FilterRow label={t("screens:train.libraryList.muscle")} options={MUSCLE_GROUPS} value={f.muscle} onChange={(muscle) => setF({ ...f, muscle })} />
      <FilterRow label={t("screens:train.libraryList.equipment")} options={EQUIPMENT_TYPES} value={f.equipment} onChange={(equipment) => setF({ ...f, equipment })} />
      <FilterRow label={t("screens:train.libraryList.movement")} options={MOVEMENT_PATTERNS} value={f.movement} onChange={(movement) => setF({ ...f, movement })} />
      <Text variant="caption" tone="muted" accessibilityLiveRegion="polite">
        {all.length === 0 ? t("screens:train.libraryList.nothingMatchesTryAnotherWord") : t("screens:train.libraryList.exercise", { count: all.length })}
      </Text>
      {shown.map((ex) => (
        <Pressable
          key={ex.id}
          onPress={() => onPick(ex)}
          accessibilityRole="button"
          accessibilityLabel={((name: string) => (picking ? t("screens:train.libraryList.addSpoken", { name }) : name))([ex.name, countedIn(ex)?.toLowerCase(), ex.custom ? t("screens:train.libraryList.yourExerciseSpoken") : null].filter(Boolean).join(", "))}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderRadius: radius.inner, backgroundColor: c.surface2, opacity: pressed ? 0.75 : 1 })}
        >
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text variant="bodyStrong">{ex.name}</Text>
            <Text variant="caption" tone="muted">{[ex.custom ? t("screens:train.libraryList.yours") : null, countedIn(ex), musclesWorked(ex).primary.join(", "), equipmentLabel(ex.equipment)].filter(Boolean).join(" · ")}</Text>
          </View>
          {picking ? <Plus size={18} color={c.accentText} /> : <ChevronRight size={18} color={c.textMuted} />}
        </Pressable>
      ))}
    </View>
  );
}

function FilterRow<T extends string>({ label, options, value, onChange }: { label: string; options: ReadonlyArray<{ id: T; label: string }>; value: T | "all"; onChange: (v: T | "all") => void }) {
  return (
    <View style={{ gap: space.xs }} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Text variant="label" tone="muted">{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        <Chip label={t("screens:train.libraryList.all")} selected={value === "all"} onPress={() => onChange("all")} />
        {options.map((o) => <Chip key={o.id} label={o.label} selected={value === o.id} onPress={() => onChange(value === o.id ? "all" : o.id)} />)}
      </ScrollView>
    </View>
  );
}
