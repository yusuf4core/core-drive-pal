import { t } from "@/lib/i18n";
import { REPORT_REASONS } from "@4core/core/moderation";
import { router, useLocalSearchParams } from "expo-router";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { showSupport } from "@/components/squad/support";
import { useFriendActions } from "@/data/squad";
import { ListGroup, ListRow, Text, useToast } from "@/ui";

const WHAT = { get member() { return t("screens:squad.report.thisMember"); }, get post() { return t("screens:squad.report.thisPost"); }, get comment() { return t("screens:squad.report.thisComment"); } } as const;

export default function ReportScreen() {
  const toast = useToast();
  const { kind, id } = useLocalSearchParams<{ kind: keyof typeof WHAT; id: string }>();
  const { report } = useFriendActions();
  return (
    <SheetScreen title={t("screens:squad.report.report", { value: WHAT[kind] ?? "" })}>
      <Text tone="muted">{t("screens:squad.report.whatSWrongTheyWon")}</Text>
      <ListGroup>
        {REPORT_REASONS.map((r) => (
          <ListRow
            key={r.id}
            label={r.label}
            onPress={() => {
              if (report.isPending) return;
              report.mutate({ kind, id, reason: r.id }, {
                onSuccess: () => {
                  toast(kind === "member" ? t("screens:squad.report.thanksWeLlTakeA") : t("screens:squad.report.thanksWeVeHiddenIt"));
                  router.back();
                  if (r.id === "self-harm") showSupport();
                },
                onError: () => toast(t("errors:squad.report.thatDidnTSendCheck"), "error"),
              });
            }}
          />
        ))}
      </ListGroup>
    </SheetScreen>
  );
}
