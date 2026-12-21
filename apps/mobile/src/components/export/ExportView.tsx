// The Export to a spreadsheet screen as a view: what to export, the dates, one Export button and one status line.
// The screen (settings/export) and the development preview (dev/export) both draw it.
import type { ExportKind, ExportRange } from "@4core/core/csv";
import { router } from "expo-router";
import { View } from "react-native";
import type { ExportStage } from "@/lib/csv-export";
import { t } from "@/lib/i18n";
import { Button, ChevronLeft, Header, IconButton, ListGroup, ListRow, Screen, space, Text, useColours } from "@/ui";

export type ExportStatus = { kind: "idle" } | { kind: "busy"; stage: ExportStage } | { kind: "done"; rows: number } | { kind: "empty" } | { kind: "error" };

const KINDS: ReadonlyArray<{ value: ExportKind; label: () => string }> = [
  { value: "workouts", label: () => t("export:screen.workouts") },
  { value: "food", label: () => t("export:screen.foodAndWater") },
];
const RANGES: ReadonlyArray<{ value: ExportRange; label: () => string }> = [
  { value: "all", label: () => t("export:screen.allTime") },
  { value: "year", label: () => t("export:screen.thisYear") },
  { value: "30d", label: () => t("export:screen.last30Days") },
];

function statusLine(status: ExportStatus, kind: ExportKind): string | null {
  switch (status.kind) {
    case "busy":
      if (status.stage === "making") return t("export:screen.making");
      return kind === "workouts" ? t("export:screen.gettingWorkouts") : t("export:screen.gettingFood");
    case "done":
      return t("export:screen.ready", { count: status.rows });
    case "empty":
      return t("export:screen.nothing");
    case "error":
      return t("export:screen.failed");
    default:
      return null;
  }
}

type Props = {
  kind: ExportKind;
  range: ExportRange;
  status: ExportStatus;
  onKind: (kind: ExportKind) => void;
  onRange: (range: ExportRange) => void;
  onExport: () => void;
};

export function ExportView({ kind, range, status, onKind, onRange, onExport }: Props) {
  const c = useColours();
  const busy = status.kind === "busy";
  const line = statusLine(status, kind);
  return (
    <Screen header={<Header title={t("export:screen.title")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("export:screen.back")} onPress={() => router.back()} />} />}>
      <Text variant="body" tone="muted" style={{ paddingHorizontal: space.xs }}>{t("export:screen.intro")}</Text>

      <ListGroup title={t("export:screen.what")}>
        {KINDS.map((k) => (
          <ListRow key={k.value} label={k.label()} selected={kind === k.value} onPress={busy ? undefined : () => onKind(k.value)} />
        ))}
      </ListGroup>
      {kind === "workouts" ? (
        <View style={{ gap: space.xs, paddingHorizontal: space.xs }}>
          <Text variant="caption" tone="muted">{t("export:screen.strava")}</Text>
          <Text variant="caption" tone="muted">{t("export:screen.imports")}</Text>
        </View>
      ) : null}

      <ListGroup title={t("export:screen.dates")}>
        {RANGES.map((r) => (
          <ListRow key={r.value} label={r.label()} selected={range === r.value} onPress={busy ? undefined : () => onRange(r.value)} />
        ))}
      </ListGroup>

      <View style={{ gap: space.sm }}>
        <Button label={t("export:screen.export")} onPress={onExport} loading={busy} disabled={busy} />
        {/* Read out as it changes: the stage while the file is made, then the result or what went wrong. */}
        <View accessibilityLiveRegion="polite" style={{ minHeight: 20, paddingHorizontal: space.xs }}>
          {line ? <Text variant="caption" tone={status.kind === "error" ? "danger" : "muted"} align="center" selectable={status.kind === "error"}>{line}</Text> : null}
        </View>
      </View>
    </Screen>
  );
}
