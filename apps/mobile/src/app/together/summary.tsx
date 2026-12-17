// After a session: one card with everyone's time, distance and their activity's own measure, then the joint share card.
import { t } from "@/lib/i18n";
import { trainedWithLabel, type SummaryRow } from "@4core/core/together";
import { router, useLocalSearchParams } from "expo-router";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { SummaryCard } from "@/components/together/SummaryCard";
import { useTogetherMembers } from "@/data/together";
import { summaryRows } from "@/components/together/rows";
import { Button } from "@/ui";

export default function TogetherSummary() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const members = useTogetherMembers(id).data ?? [];
  const rows: SummaryRow[] = summaryRows(members);
  const others = members.filter((m) => !m.me);
  const label = others.length ? trainedWithLabel(others.map((m) => m.firstName), others.length) : null;
  return (
    <SheetScreen title={t("screens:together.summary.sessionSummary")} footer={<Button label={t("screens:together.summary.share")} onPress={() => router.push({ pathname: "/share/together", params: { id } })} disabled={!members.length} />}>
      <SummaryCard rows={rows} label={label} />
    </SheetScreen>
  );
}
