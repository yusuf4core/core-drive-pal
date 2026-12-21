// Development only: every state of Export to a spreadsheet, to check light, dark and the largest text size.
// Open fourcore://dev/export?state=idle (or reading, making, done, empty, error)&kind=workouts (or food).
// Export here changes nothing and shares nothing.
import type { ExportKind, ExportRange } from "@4core/core/csv";
import { Redirect, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ExportView, type ExportStatus } from "@/components/export/ExportView";

const STATES: Record<string, ExportStatus> = {
  idle: { kind: "idle" },
  reading: { kind: "busy", stage: "reading" },
  making: { kind: "busy", stage: "making" },
  done: { kind: "done", rows: 214 },
  empty: { kind: "empty" },
  error: { kind: "error" },
};

export default function ExportPreview() {
  const params = useLocalSearchParams<{ state?: string; kind?: string }>();
  if (!__DEV__) return <Redirect href="/" />;
  // Keyed, so opening the link again with other parameters starts that state afresh.
  return <Preview key={`${params.state ?? "idle"}-${params.kind ?? "workouts"}`} state={params.state ?? "idle"} startKind={params.kind === "food" ? "food" : "workouts"} />;
}

function Preview({ state, startKind }: { state: string; startKind: ExportKind }) {
  const [kind, setKind] = useState<ExportKind>(startKind);
  const [range, setRange] = useState<ExportRange>("all");
  const [status, setStatus] = useState<ExportStatus>(STATES[state] ?? { kind: "idle" });
  return <ExportView kind={kind} range={range} status={status} onKind={setKind} onRange={setRange} onExport={() => setStatus({ kind: "done", rows: 214 })} />;
}
