import { t as tx } from "@/lib/i18n";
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
    <SheetScreen title={tx("screens:app.targets.dailyTargets")} subtitle={profile.data?.weight_kg ? tx("screens:app.targets.personalisedFromYourProfileAnd") : tx("screens:app.targets.starterTargetsUntilYourProfile")}>
      {t ? (
        <ListGroup>
          <ListRow label={tx("screens:app.targets.calories")} value={`${fmt.energy(t.kcal)}`} />
          <ListRow label={tx("screens:app.targets.protein")} value={`${fmtInt(t.protein)} g`} />
          <ListRow label={tx("screens:app.targets.carbs")} value={`${fmtInt(t.carbs)} g`} />
          <ListRow label={tx("screens:app.targets.fat")} value={`${fmtInt(t.fat)} g`} />
          <ListRow label={tx("screens:app.targets.water")} value={fmt.liquidTotal(t.waterMl)} />
        </ListGroup>
      ) : null}
      {last ? <Text>{last.message}</Text> : null}
      <Text tone="muted">{tx("screens:app.targets.yourCaloriesAdjustToHow")}</Text>
      <Text tone="muted">{tx("screens:app.targets.editingYourTargetsIsComing")}</Text>
    </SheetScreen>
  );
}
