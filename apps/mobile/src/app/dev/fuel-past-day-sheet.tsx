// Development only: the tops of the two log sheets while Fuel is on yesterday (FEATURES.fuelPastDay), drawn as the real
// sheets draw them, with made-up days. Open fourcore://dev/fuel-past-day?view=yesterday first, then this route's link:
// it opens as a sheet over that made-up Fuel. Nothing reads or writes the account: the search fields are not editable,
// and every button only shows “Preview: nothing saved”.
//   food     Fuel's own Add on yesterday: the food sheet with its “Adding to yesterday” tag
//   plusLog  + Log opened from Fuel on yesterday: “Adding to today”, with “Add to yesterday instead”
//   plusLogFood  the food sheet opened from that + Log: it adds to today, and its tag says so
import { logToLabel, mealHint, plusLogPill } from "@4core/core/fuel-past-day";
import { slotLabel, slotOf } from "@4core/core/fuel";
import type { MealType } from "@4core/core/log";
import { Redirect, useLocalSearchParams } from "expo-router";
import { Search } from "lucide-react-native";
import { useState } from "react";
import { TextInput, View } from "react-native";
import { LogDayTagView, PlusLogDayLine } from "@/components/fuel/DaySelector";
import { MealChips } from "@/components/fuel/MealChips";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { t } from "@/lib/i18n";
import { fonts, radius, SegmentedControl, space, Text, useColours, useToast } from "@/ui";

const TODAY = "2026-12-22";
const YESTERDAY = "2026-12-21";

export default function FuelPastDaySheetPreview() {
  const { view } = useLocalSearchParams<{ view?: string }>();
  if (!__DEV__) return <Redirect href="/" />;
  return view === "plusLog" ? <PlusLogTop /> : view === "plusLogFood" ? <FoodTop day={TODAY} viaPlusLog /> : <FoodTop day={YESTERDAY} />;
}

function FoodTop({ day, viaPlusLog = false }: { day: string; viaPlusLog?: boolean }) {
  const [tab, setTab] = useState<"search" | "quick" | "saved">("search");
  const [meal, setMeal] = useState<MealType>("lunch");
  const label = logToLabel(day, TODAY, "add", viaPlusLog);
  const hint = mealHint(day, TODAY);
  return (
    <SheetScreen title={t("screens:log.food.addTo", { label: slotLabel(slotOf(meal)) })}>
      {label ? <LogDayTagView label={label} /> : null}
      <SegmentedControl options={[{ value: "search", label: t("screens:log.food.search") }, { value: "quick", label: t("screens:log.food.quickAdd") }, { value: "saved", label: t("screens:log.food.saved") }]} value={tab} onChange={setTab} />
      <MealChips value={meal} onChange={setMeal} />
      {hint ? <Text variant="caption" tone="muted">{hint}</Text> : null}
      <SearchField label={t("screens:log.food.searchFood")} placeholder={t("screens:log.food.searchChickenPretTescoOats")} />
    </SheetScreen>
  );
}

function PlusLogTop() {
  const toast = useToast();
  const pill = plusLogPill(YESTERDAY, true, TODAY);
  return (
    <SheetScreen title={t("screens:log.index.log")}>
      {pill ? <PlusLogDayLine text={pill.text} action={pill.action} onPress={() => toast(t("fuelPastDay:preview.nothingSaved"))} /> : null}
      <SearchField label={t("screens:log.index.searchEverything")} placeholder={t("screens:log.index.foodSavedMealsOrExercises")} />
    </SheetScreen>
  );
}

/** The sheets' search field as they draw it, not editable here. */
function SearchField({ label, placeholder }: { label: string; placeholder: string }) {
  const c = useColours();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 48, borderRadius: radius.inner, backgroundColor: c.surface2, paddingHorizontal: space.md }}>
      <Search size={18} color={c.textMuted} />
      <TextInput accessibilityLabel={label} placeholder={placeholder} placeholderTextColor={c.textMuted} editable={false} style={{ flex: 1, color: c.text, fontFamily: fonts.body, fontSize: 16, paddingVertical: space.md }} />
    </View>
  );
}
