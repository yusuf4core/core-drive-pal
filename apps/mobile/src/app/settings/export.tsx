// Export to a spreadsheet: the member's own workouts, or food and water, as a CSV file through the share sheet.
// Open to every member, under 18s included. The file is made on this phone; nothing is uploaded.
import { ExportTooLargeError } from "@4core/api";
import { importNotes, type ExportKind, type ExportRange } from "@4core/core/csv";
import { useEffect, useRef, useState } from "react";
import { ExportView, type ExportStatus } from "@/components/export/ExportView";
import { useConnectedApps } from "@/data/connections";
import { shareCsv, ShareFailedError } from "@/lib/csv-export";
import { clearExportFiles } from "@/lib/export-files";
import { haptic } from "@/lib/haptics";
import { healthConnectReady } from "@/lib/health-connect";
import { useUnits } from "@/lib/prefs";

export default function ExportScreen() {
  const units = useUnits();
  const apps = useConnectedApps();
  const [kind, setKind] = useState<ExportKind>("workouts");
  const [range, setRange] = useState<ExportRange>("all");
  const [status, setStatus] = useState<ExportStatus>({ kind: "idle" });
  // Leaving the screen mid-export drops the result: no share sheet opens over the next screen.
  const closed = useRef(false);
  useEffect(() => {
    closed.current = false;
    // Earlier export files go as the screen opens, apart from one made in the last few minutes (Android may still be
    // reading it).
    clearExportFiles(false);
    return () => {
      closed.current = true;
    };
  }, []);

  const pick = <T,>(set: (v: T) => void) => (value: T) => {
    haptic.selection();
    set(value);
    setStatus({ kind: "idle" });
  };

  const run = async () => {
    if (status.kind === "busy") return;
    setStatus({ kind: "busy", stage: "reading" });
    try {
      const result = await shareCsv(kind, range, units, (stage) => !closed.current && setStatus({ kind: "busy", stage }), () => closed.current);
      if (!result || closed.current) return;
      if (result.rows === 0) return setStatus({ kind: "empty", leftOut: result.leftOut });
      haptic.success();
      setStatus({ kind: "done", rows: result.rows });
    } catch (e) {
      if (!closed.current) setStatus({ kind: e instanceof ExportTooLargeError ? "tooMany" : e instanceof ShareFailedError ? "shareFailed" : "error" });
    }
  };

  // Null until the connected apps load, so the notes are decided once and never pop in.
  const notes = apps.data ? importNotes(apps.data, { healthConnect: healthConnectReady() }) : apps.isError ? importNotes([]) : null;
  return <ExportView kind={kind} range={range} status={status} notes={notes} onKind={pick(setKind)} onRange={pick(setRange)} onExport={() => void run()} />;
}
