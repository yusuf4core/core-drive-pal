// Development only: the Diet setting (X10 stage 1) as members would see it, whatever FEATURES.dietSetting says, with
// made-up values. Nothing here touches an account: the save is kept in this screen's memory, and “Make the next save
// fail” is a switch in memory too. Open fourcore://dev/diet in a development build; ?view=row shows the Nutrition
// settings row, ?diet=vegan starts on a choice (default: Not set), ?fail=1 starts with the next save failing.
import { t } from "@/lib/i18n";
import { DIET_IDS, dietRowValue, effectiveDiet } from "@4core/core/diet";
import type { DietType } from "@4core/core/goals";
import { mealIdeas } from "@4core/core/meal-ideas";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { DietPicker } from "@/components/diet/DietPicker";
import { ChevronLeft, Header, IconButton, ListGroup, ListRow, Screen, space, Text, useColours } from "@/ui";

export default function DietPreview() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Preview />;
}

function Preview() {
  const c = useColours();
  const params = useLocalSearchParams<{ view?: string; diet?: string; fail?: string }>();
  const [view, setView] = useState(params.view === "row" ? "row" : "picker");
  const [saved, setSaved] = useState<string | null>((DIET_IDS as readonly string[]).includes(params.diet ?? "") ? params.diet! : null);
  const [failNext, setFailNext] = useState(params.fail === "1");

  // In memory only, after a short wait like a real save.
  const save = async (diet: DietType) => {
    await new Promise((r) => setTimeout(r, 400));
    if (failNext) {
      setFailNext(false);
      throw new Error("preview");
    }
    setSaved(diet);
  };
  const ideas = mealIdeas(null, effectiveDiet(saved));

  return (
    <Screen header={<Header title={view === "row" ? t("screens:settings.nutrition.nutrition") : t("diet:title")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("diet:back")} onPress={() => (view === "picker" && params.view === "row" ? setView("row") : router.back())} />} />}>
      <Text variant="caption" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("diet:preview.note")}</Text>
      {view === "row" ? (
        <ListGroup title={t("diet:preview.nutritionRow")}>
          <ListRow label={t("screens:settings.nutrition.howYourBodyResponds")} detail={t("screens:settings.nutrition.whereYourEnergyStarts")} />
          <ListRow label={t("screens:body.settingsRow")} detail={t("screens:body.settingsRowDetail")} />
          <ListRow label={t("diet:title")} value={dietRowValue(saved)} onPress={() => setView("picker")} />
        </ListGroup>
      ) : (
        <>
          <DietPicker value={saved} onSave={save} />
          <ListGroup title={t("diet:preview.picker")}>
            <ListRow label={t("diet:preview.failNextSave")} toggle={{ value: failNext, onChange: setFailNext }} />
          </ListGroup>
          <ListGroup title={t("diet:preview.ideasFor")}>
            {ideas.foods.map((f) => <ListRow key={f.id} label={f.name} detail={f.brand} />)}
          </ListGroup>
        </>
      )}
    </Screen>
  );
}
