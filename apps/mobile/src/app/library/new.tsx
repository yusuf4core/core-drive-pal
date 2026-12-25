import { t } from "@/lib/i18n";
import { isUniqueViolation, memberMessage } from "@4core/api";
import { CUSTOM_KINDS, customKindHint, cuesFromText, equipmentForKind, MAX_CUES, validateCustomExercise, type CustomExerciseErrors, type CustomExerciseKind } from "@4core/core/custom-exercises";
import { EQUIPMENT_TYPES, exerciseById, type EquipmentType } from "@4core/core/exercises";
import { MUSCLE_REGIONS, PRIMARY_WEIGHT, REGION_LABELS, type MuscleRegion } from "@4core/core/muscle-regions";
import { addPlanExercise } from "@4core/core/plan-editor";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { SectionLabel, SheetScreen } from "@/components/fuel/SheetScreen";
import { useSaveCustomExercise } from "@/data/library";
import { useUnits } from "@/lib/prefs";
import { haptic } from "@/lib/haptics";
import { updateDraft } from "@/lib/plan-draft";
import { Button, Chip, space, Text, TextField, useToast } from "@/ui";


/** Create or edit a custom exercise. Private to the member. */
export default function CustomExerciseSheet() {
  const toast = useToast();
  const { id, addTo } = useLocalSearchParams<{ id?: string; addTo?: string }>();
  const editing = id ? exerciseById(id) : undefined;
  const save = useSaveCustomExercise();
  const weightUnit = useUnits().weight;
  const [name, setName] = useState(editing?.name ?? "");
  const [primary, setPrimary] = useState<MuscleRegion[]>(editing?.regions?.filter((r) => r.weight >= PRIMARY_WEIGHT).map((r) => r.region) ?? []);
  const [secondary, setSecondary] = useState<MuscleRegion[]>(editing?.regions?.filter((r) => r.weight < PRIMARY_WEIGHT).map((r) => r.region) ?? []);
  const [equipment, setEquipment] = useState<EquipmentType>(editing?.equipment ?? "dumbbell");
  const [kind, setKind] = useState<CustomExerciseKind>(
    !editing ? "weight_reps" : editing.unit === "metres" ? "distance" : editing.assisted ? "assisted" : editing.trackingType === "bodyweight" ? "bodyweight" : editing.trackingType === "time" ? "time" : "weight_reps",
  );
  const [cues, setCues] = useState((editing?.cues ?? []).join("\n"));
  const [errors, setErrors] = useState<CustomExerciseErrors>({});

  const toggle = (list: MuscleRegion[], set: (l: MuscleRegion[]) => void, z: MuscleRegion) => set(list.includes(z) ? list.filter((x) => x !== z) : [...list, z]);

  const submit = () => {
    const input = { name, primaryMuscles: primary, secondaryMuscles: secondary.filter((z) => !primary.includes(z)), equipment, kind, cues: cuesFromText(cues) };
    const found = validateCustomExercise(input, editing?.id);
    setErrors(found);
    if (Object.keys(found).length) return haptic.warning();
    save.mutate(
      { input, ...(editing ? { id: editing.id } : {}) },
      {
        onSuccess: (ex) => {
          haptic.success();
          toast(editing ? t("screens:library.new.exerciseSaved") : t("screens:library.new.addedToYourLibrary", { name: ex.name }));
          if (addTo) {
            updateDraft((p) => addPlanExercise(p, addTo, ex));
            router.dismiss(2);
          } else router.back();
        },
        onError: (e) => toast(isUniqueViolation(e) ? t("errors:library.new.youHaveAnExerciseWith") : memberMessage(e, t("errors:library.new.couldNotSaveCheckYour")), "error"),
      },
    );
  };

  return (
    <SheetScreen title={editing ? t("screens:library.new.editExercise") : t("screens:library.new.newExercise")} subtitle={t("screens:library.new.onlyYouCanSeeIt")} footer={<Button label={editing ? t("screens:library.new.save") : t("screens:library.new.createExercise")} loading={save.isPending} onPress={submit} />}>
      <TextField label={t("screens:library.new.name")} value={name} onChangeText={setName} placeholder={t("screens:library.new.forExampleSledPush")} maxLength={60} error={errors.name ?? null} returnKeyType="done" />

      <View style={{ gap: space.sm }}>
        <SectionLabel>{t("screens:library.new.howYouLogIt")}</SectionLabel>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {CUSTOM_KINDS.map((k) => <Chip key={k.id} label={k.label} selected={kind === k.id} onPress={() => { setKind(k.id); setEquipment((e) => equipmentForKind(k.id, e)); }} />)}
        </View>
        <Text variant="caption" tone="muted">{customKindHint(kind, weightUnit)}</Text>
      </View>

      <View style={{ gap: space.sm }}>
        <SectionLabel>{t("screens:library.new.equipment")}</SectionLabel>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {EQUIPMENT_TYPES.map((e) => <Chip key={e.id} label={e.label} selected={equipment === e.id} onPress={() => setEquipment(e.id)} />)}
        </View>
      </View>

      <View style={{ gap: space.sm }}>
        <SectionLabel>{t("screens:library.new.mainMuscles")}</SectionLabel>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {MUSCLE_REGIONS.map((z) => <Chip key={z} label={REGION_LABELS[z]} selected={primary.includes(z)} onPress={() => toggle(primary, setPrimary, z)} />)}
        </View>
        {errors.primaryMuscles ? <Text variant="caption" tone="danger">{errors.primaryMuscles}</Text> : null}
      </View>

      <View style={{ gap: space.sm }}>
        <SectionLabel right={<Text variant="caption" tone="muted">{t("screens:library.new.countsHalf")}</Text>}>{t("screens:library.new.alsoWorks")}</SectionLabel>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {MUSCLE_REGIONS.filter((z) => !primary.includes(z)).map((z) => <Chip key={z} label={REGION_LABELS[z]} selected={secondary.includes(z)} onPress={() => toggle(secondary, setSecondary, z)} />)}
        </View>
        {errors.secondaryMuscles ? <Text variant="caption" tone="danger">{errors.secondaryMuscles}</Text> : null}
      </View>

      <TextField
        label={t("screens:library.new.yourCues")}
        hint={t("screens:library.new.optionalOnePerLineUp", { MAX_CUES })}
        value={cues}
        onChangeText={setCues}
        placeholder={t("screens:library.new.forExampleKeepYourHips")}
        multiline
        style={{ minHeight: 96, textAlignVertical: "top" }}
      />
    </SheetScreen>
  );
}
