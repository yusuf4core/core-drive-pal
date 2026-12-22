// The Export to a spreadsheet screen as a view: what to export, the dates, one Export button and one status line.
// The screen (settings/export) and the development preview (dev/export) both draw it.
import { emptyLine, importNoteLines, type ExportKind, type ExportRange, type ImportNotes } from "@4core/core/csv";
import { formatNumber } from "@4core/core/i18n";
import { router } from "expo-router";
import { useEffect } from "react";
import { AccessibilityInfo, Platform, View } from "react-native";
import type { ExportStage } from "@/lib/csv-export";
import { t } from "@/lib/i18n";
import { Button, ChevronLeft, Header, IconButton, ListGroup, ListRow, Screen, space, Text, useColours } from "@/ui";

export type ExportStatus =
  | { kind: "idle" }
  | { kind: "busy"; stage: ExportStage }
  | { kind: "done"; rows: number }
  /** leftOut: Strava workouts left out, so the line can say they were all Strava's. */
  | { kind: "empty"; leftOut: number }
  | { kind: "error" }
  | { kind: "shareFailed" }
  | { kind: "tooMany" };

const KINDS: ReadonlyArray<{ value: ExportKind; label: () => string }> = [
  { value: "workouts", label: () => t("export:screen.workouts") },
  { value: "food", label: () => t("export:screen.foodAndWater") },
];
const RANGES: ReadonlyArray<{ value: ExportRange; label: () => string }> = [
  { value: "all", label: () => t("export:screen.allTime") },
  { value: "year", label: () => t("export:screen.thisYear") },
  { value: "30d", label: () => t("export:screen.last30Days") },
];

function statusLine(status: ExportStatus, kind: ExportKind, range: ExportRange): string | null {
  switch (status.kind) {
    case "busy":
      if (status.stage === "making") return t("export:screen.making");
      return kind === "workouts" ? t("export:screen.gettingWorkouts") : t("export:screen.gettingFood");
    case "done":
      // The share sheet doesn't say whether anything was sent, so this says only what is true: the file was made.
      return t("export:screen.ready", { count: status.rows, rows: formatNumber(status.rows) });
    case "empty":
      return emptyLine(kind, range, status.leftOut);
    case "error":
      return t("export:screen.failed");
    case "shareFailed":
      return t("export:screen.shareFailed");
    case "tooMany":
      return t("export:screen.tooMany");
    default:
      return null;
  }
}

type Props = {
  kind: ExportKind;
  range: ExportRange;
  status: ExportStatus;
  /** Which import notes apply to this member, or null while that is not known yet (nothing shows). */
  notes: ImportNotes | null;
  onKind: (kind: ExportKind) => void;
  onRange: (range: ExportRange) => void;
  onExport: () => void;
};

export function ExportView({ kind, range, status, notes, onKind, onRange, onExport }: Props) {
  const c = useColours();
  const busy = status.kind === "busy";
  const line = statusLine(status, kind, range);
  const failed = status.kind === "error" || status.kind === "shareFailed" || status.kind === "tooMany";
  const noteLines = kind === "workouts" && notes ? importNoteLines(notes) : [];

  // Android reads the live region below; iOS has no live regions, so the line is announced as it changes. Queued, so
  // it waits for VoiceOver to read the button it returns to when the share sheet closes, rather than being cut off.
  useEffect(() => {
    if (line && Platform.OS === "ios") AccessibilityInfo.announceForAccessibilityWithOptions(line, { queue: true });
  }, [line]);

  return (
    <Screen header={<Header title={t("export:screen.title")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("export:screen.back")} onPress={() => router.back()} />} />}>
      <View style={{ gap: space.xs, paddingHorizontal: space.xs }}>
        <Text variant="body" tone="muted">{t("export:screen.intro")}</Text>
        <Text variant="body" tone="muted">{t("export:screen.introWhere")}</Text>
        <Text variant="body" tone="muted">{t("export:screen.introPrivate")}</Text>
      </View>

      <ListGroup title={t("export:screen.what")}>
        {KINDS.map((k) => (
          <ListRow key={k.value} label={k.label()} selected={kind === k.value} disabled={busy} onPress={() => onKind(k.value)} />
        ))}
      </ListGroup>

      <ListGroup title={t("export:screen.dates")}>
        {RANGES.map((r) => (
          <ListRow key={r.value} label={r.label()} selected={range === r.value} disabled={busy} onPress={() => onRange(r.value)} />
        ))}
      </ListGroup>

      <View style={{ gap: space.sm }}>
        {/* The status sits above the button, so it shows beside the button the member just pressed. */}
        <View accessibilityLiveRegion="polite" style={{ minHeight: 20, paddingHorizontal: space.xs }}>
          {line ? <Text variant="caption" tone={failed ? "danger" : "muted"} align="center" selectable={failed}>{line}</Text> : null}
        </View>
        <Button label={kind === "workouts" ? t("export:screen.exportWorkouts") : t("export:screen.exportFood")} onPress={onExport} loading={busy} disabled={busy} />
      </View>

      {/* Below everything, so these arriving once the connected apps load move nothing above them. */}
      {noteLines.length > 0 ? (
        <View style={{ gap: space.xs, paddingHorizontal: space.xs }}>
          {noteLines.map((note) => (
            <Text key={note} variant="caption" tone="muted">{note}</Text>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
