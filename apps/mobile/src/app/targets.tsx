import { formatLitres } from "@4core/core/cores";
import { fmtInt } from "@4core/core/simple";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { useTodayCores } from "@/data/fuel";
import { useProfile } from "@/data/queries";
import { ListGroup, ListRow, Text } from "@/ui";

// Placeholder until targets can be edited: shows today's targets and where they come from.
export default function TargetsSheet() {
  const profile = useProfile();
  const { cores } = useTodayCores();
  const t = cores?.targets;
  return (
    <SheetScreen title="Daily targets" subtitle={profile.data?.weight_kg ? "Personalised from your profile and goal" : "Starter targets until your profile is complete"}>
      {t ? (
        <ListGroup>
          <ListRow label="Calories" value={`${fmtInt(t.kcal)} kcal`} />
          <ListRow label="Protein" value={`${fmtInt(t.protein)} g`} />
          <ListRow label="Carbs" value={`${fmtInt(t.carbs)} g`} />
          <ListRow label="Fat" value={`${fmtInt(t.fat)} g`} />
          <ListRow label="Water" value={`${formatLitres(t.waterMl)} L`} />
        </ListGroup>
      ) : null}
      <Text tone="muted">Editing your targets is coming soon.</Text>
    </SheetScreen>
  );
}
