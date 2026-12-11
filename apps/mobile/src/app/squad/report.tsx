import { REPORT_REASONS } from "@4core/core/moderation";
import { router, useLocalSearchParams } from "expo-router";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { showSupport } from "@/components/squad/support";
import { useFriendActions } from "@/data/squad";
import { ListGroup, ListRow, Text, useToast } from "@/ui";

const WHAT = { member: "this member", post: "this post", comment: "this comment" } as const;

export default function ReportScreen() {
  const toast = useToast();
  const { kind, id } = useLocalSearchParams<{ kind: keyof typeof WHAT; id: string }>();
  const { report } = useFriendActions();
  return (
    <SheetScreen title={`Report ${WHAT[kind] ?? ""}`}>
      <Text tone="muted">What’s wrong? They won’t know it was you.</Text>
      <ListGroup>
        {REPORT_REASONS.map((r) => (
          <ListRow
            key={r.id}
            label={r.label}
            onPress={() => {
              if (report.isPending) return;
              report.mutate({ kind, id, reason: r.id }, {
                onSuccess: () => {
                  toast(kind === "member" ? "Thanks. We’ll take a look." : "Thanks. We’ve hidden it and we’ll take a look.");
                  router.back();
                  if (r.id === "self-harm") showSupport();
                },
                onError: () => toast("That didn’t send. Check your connection.", "error"),
              });
            }}
          />
        ))}
      </ListGroup>
    </SheetScreen>
  );
}
