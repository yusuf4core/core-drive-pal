// Development only: every state of Export to a spreadsheet, to check light, dark and the largest text size.
// Open fourcore://dev/export?state=idle (or reading, making, done, empty, onlyStrava, error, shareFailed, tooMany)
// &kind=workouts (or food)&range=all (or year, 30d)&notes=strava,googleHealth,healthConnect (the apps linked; none
// by default). Export here changes nothing and shares nothing.
import type { ExportKind, ExportRange, ImportNotes } from "@4core/core/csv";
import { Redirect, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ExportView, type ExportStatus } from "@/components/export/ExportView";

const STATES: Record<string, ExportStatus> = {
  idle: { kind: "idle" },
  reading: { kind: "busy", stage: "reading" },
  making: { kind: "busy", stage: "making" },
  done: { kind: "done", rows: 1214 },
  empty: { kind: "empty", leftOut: 0 },
  onlyStrava: { kind: "empty", leftOut: 3 },
  error: { kind: "error" },
  shareFailed: { kind: "shareFailed" },
  tooMany: { kind: "tooMany" },
};

export default function ExportPreview() {
  const params = useLocalSearchParams<{ state?: string; kind?: string; range?: string; notes?: string }>();
  if (!__DEV__) return <Redirect href="/" />;
  const range: ExportRange = params.range === "year" || params.range === "30d" ? params.range : "all";
  const notes = (params.notes ?? "").split(",");
  // Keyed, so opening the link again with other parameters starts that state afresh.
  return (
    <Preview
      key={JSON.stringify(params)}
      state={params.state ?? "idle"}
      startKind={params.kind === "food" ? "food" : "workouts"}
      startRange={range}
      notes={{ strava: notes.includes("strava"), googleHealth: notes.includes("googleHealth"), healthConnect: notes.includes("healthConnect") }}
    />
  );
}

function Preview({ state, startKind, startRange, notes }: { state: string; startKind: ExportKind; startRange: ExportRange; notes: ImportNotes }) {
  const [kind, setKind] = useState<ExportKind>(startKind);
  const [range, setRange] = useState<ExportRange>(startRange);
  const [status, setStatus] = useState<ExportStatus>(STATES[state] ?? { kind: "idle" });
  return <ExportView kind={kind} range={range} status={status} notes={notes} onKind={setKind} onRange={setRange} onExport={() => setStatus({ kind: "done", rows: 1214 })} />;
}
