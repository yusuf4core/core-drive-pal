// Export to a spreadsheet: the member's own workouts, or food and water, as a CSV file through the share sheet.
// Open to every member, under 18s included. The file is made on this phone; nothing is uploaded.
import type { ExportKind, ExportRange } from "@4core/core/csv";
import { useState } from "react";
import { ExportView, type ExportStatus } from "@/components/export/ExportView";
import { shareCsv } from "@/lib/csv-export";
import { haptic } from "@/lib/haptics";
import { useUnits } from "@/lib/prefs";

export default function ExportScreen() {
  const units = useUnits();
  const [kind, setKind] = useState<ExportKind>("workouts");
  const [range, setRange] = useState<ExportRange>("all");
  const [status, setStatus] = useState<ExportStatus>({ kind: "idle" });

  const pick = <T,>(set: (v: T) => void) => (value: T) => {
    haptic.selection();
    set(value);
    setStatus({ kind: "idle" });
  };

  const run = async () => {
    if (status.kind === "busy") return;
    setStatus({ kind: "busy", stage: "reading" });
    try {
      const result = await shareCsv(kind, range, units, (stage) => setStatus({ kind: "busy", stage }));
      if (result.rows === 0) return setStatus({ kind: "empty" });
      haptic.success();
      setStatus({ kind: "done", rows: result.rows });
    } catch {
      setStatus({ kind: "error" });
    }
  };

  return <ExportView kind={kind} range={range} status={status} onKind={pick(setKind)} onRange={pick(setRange)} onExport={() => void run()} />;
}
