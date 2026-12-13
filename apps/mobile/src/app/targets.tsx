import { formatLitres } from "@4core/core/cores";
import { fmtInt } from "@4core/core/simple";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { useCalorieChanges } from "@/data/weight";
import { useTodayCores } from "@/data/fuel";
import { useProfile } from "@/data/queries";
import { useFormat } from "@/lib/units";
import { ListGroup, ListRow, Text } from "@/ui";

// Placeholder until targets can be edited: shows today's targets and where they come from.
export default function TargetsSheet() {
  const fmt = useFormat();
  const profile = useProfile();
  const { cores } = useTodayCores();
  const last = useCalorieChanges().data?.at(-1);
  const t = cores?.targets;
  return (
    <SheetScreen title="Daily targets" subtitle={profile.data?.weight_kg ? "Personalised from your profile and goal" : "Starter targets until your profile is complete"}>
      {t ? (
        <ListGroup>
          <ListRow label="Calories" value={`${fmt.energy(t.kcal)}`} />
          <ListRow label="Protein" value={`${fmtInt(t.protein)} g`} />
          <ListRow label="Carbs" value={`${fmtInt(t.carbs)} g`} />
          <ListRow label="Fat" value={`${fmtInt(t.fat)} g`} />
          <ListRow label="Water" value={fmt.liquidTotal(t.waterMl)} />
        </ListGroup>
      ) : null}
      {last ? <Text>{last.message}</Text> : null}
      <Text tone="muted">Your calories adjust to how your body responds after 2 weeks of weigh-ins.</Text>
      <Text tone="muted">Editing your targets is coming soon.</Text>
    </SheetScreen>
  );
}
