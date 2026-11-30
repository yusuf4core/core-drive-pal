import { useMemo, useState } from "react";
import { ExerciseFigure, ExerciseHowToSheet } from "./ExerciseFigure";
import { SearchIcon } from "./icons";
import { Chip, F, Sheet } from "./ui";
import {
  EQUIPMENT_TYPES,
  EXERCISE_TYPES,
  MUSCLE_GROUPS,
  MUSCLE_LABELS,
  filterExercises,
  smartSwapAlternatives,
  type EquipmentType,
  type Exercise,
  type ExerciseType,
  type MuscleGroup,
} from "@/lib/fc/exercises";
import { useDemo } from "@/lib/fc/store";

export function ExerciseBrowser({
  onPick,
  pickLabel = "Select",
}: {
  onPick?: ((exercise: Exercise) => void) | undefined;
  pickLabel?: string | undefined;
}) {
  const s = useDemo();
  const [query, setQuery] = useState("");
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup | "all">("all");
  const [equipment, setEquipment] = useState<EquipmentType | "all">("all");
  const [type, setType] = useState<ExerciseType | "all">("all");
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [howTo, setHowTo] = useState<Exercise | null>(null);

  const list = useMemo(
    () =>
      filterExercises({
        query,
        muscleGroup,
        equipment,
        type,
        ownedOnly,
        ownedEquipment: s.equipmentOwned,
      }),
    [query, muscleGroup, equipment, type, ownedOnly, s.equipmentOwned],
  );

  const pillStyle = (active: boolean) => ({
    minHeight: 44,
    padding: "0 12px",
    borderRadius: 999,
    border: active ? "1px solid #5802ae" : "1px solid var(--fc-border-strong)",
    background: active ? "#5802ae" : "var(--fc-surface)",
    color: active ? "#ffffff" : "var(--fc-text)",
    fontSize: 13,
    fontWeight: 600,
    whiteSpace: "nowrap" as const,
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <label style={{ position: "relative", display: "block" }}>
        <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: "var(--fc-text-muted)", display: "inline-flex" }}>
          <SearchIcon size={18} />
        </span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search 150+ exercises..."
          aria-label="Search exercises"
          style={{
            width: "100%",
            height: 48,
            padding: "0 14px 0 42px",
            borderRadius: 10,
            border: "1px solid var(--fc-border-strong)",
            background: "var(--fc-input-bg)",
            color: "var(--fc-text)",
            fontSize: 16,
          }}
        />
      </label>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" aria-pressed={ownedOnly} onClick={() => setOwnedOnly((v) => !v)} style={pillStyle(ownedOnly)}>
          Equipment I have
        </button>
        <select
          aria-label="Filter by type"
          value={type}
          onChange={(e) => setType(e.target.value as ExerciseType | "all")}
          style={{ height: 44, borderRadius: 10, border: "1px solid var(--fc-border-strong)", background: "var(--fc-input-bg)", color: "var(--fc-text)", padding: "0 10px", fontSize: 14 }}
        >
          <option value="all">All types</option>
          {EXERCISE_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
        <select
          aria-label="Filter by equipment"
          value={equipment}
          onChange={(e) => setEquipment(e.target.value as EquipmentType | "all")}
          style={{ height: 44, borderRadius: 10, border: "1px solid var(--fc-border-strong)", background: "var(--fc-input-bg)", color: "var(--fc-text)", padding: "0 10px", fontSize: 14 }}
        >
          <option value="all">All equipment</option>
          {EQUIPMENT_TYPES.map((eq) => <option key={eq.id} value={eq.id}>{eq.label}</option>)}
        </select>
      </div>

      <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4 }}>
        <button type="button" aria-pressed={muscleGroup === "all"} onClick={() => setMuscleGroup("all")} style={pillStyle(muscleGroup === "all")}>All muscles</button>
        {MUSCLE_GROUPS.map((m) => (
          <button key={m.id} type="button" aria-pressed={muscleGroup === m.id} onClick={() => setMuscleGroup(m.id)} style={pillStyle(muscleGroup === m.id)}>
            {m.label}
          </button>
        ))}
      </div>

      <div style={{ ...F.sub }}>{list.length} exercises</div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {list.slice(0, 60).map((ex) => (
          <div
            key={ex.id}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: 12,
              borderRadius: 12,
              border: "1px solid var(--fc-border)",
              background: "var(--fc-surface)",
            }}
          >
            <button
              type="button"
              aria-label={`How to do ${ex.name}`}
              onClick={() => setHowTo(ex)}
              style={{ padding: 0, border: 0, background: "transparent", minHeight: 56, flexShrink: 0 }}
            >
              <ExerciseFigure pose={ex.pose} primaryMuscles={ex.primaryMuscles} size={56} animate={false} />
            </button>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 16 }}>{ex.name}</div>
              <div style={{ ...F.sub, fontSize: 13, marginTop: 2 }}>
                {ex.primaryMuscles.map((m) => MUSCLE_LABELS[m]).join(", ")} · {ex.equipment}
              </div>
            </div>
            {onPick ? (
              <button type="button" className="fc-btn" style={{ height: 44, minHeight: 44, padding: "0 14px", fontSize: 14 }} onClick={() => onPick(ex)}>
                {pickLabel}
              </button>
            ) : (
              <button type="button" className="fc-btn-secondary" style={{ height: 44, minHeight: 44, padding: "0 12px", fontSize: 14 }} onClick={() => setHowTo(ex)}>
                How-to
              </button>
            )}
          </div>
        ))}
        {list.length > 60 && (
          <p style={{ ...F.sub, textAlign: "center" }}>Showing first 60 of {list.length}. Filter or search to narrow down.</p>
        )}
      </div>

      <ExerciseHowToSheet exercise={howTo} open={Boolean(howTo)} onClose={() => setHowTo(null)} />
    </div>
  );
}

export function SwapExerciseSheet({
  open,
  currentExerciseId,
  currentName,
  onClose,
  onConfirm,
}: {
  open: boolean;
  currentExerciseId: string;
  currentName: string;
  onClose: () => void;
  onConfirm: (replacement: Exercise, scope: "today" | "plan") => void;
}) {
  const s = useDemo();
  const [mode, setMode] = useState<"smart" | "library">("smart");
  const [pending, setPending] = useState<Exercise | null>(null);
  const smart = useMemo(
    () => smartSwapAlternatives(currentExerciseId, s.equipmentOwned, 6),
    [currentExerciseId, s.equipmentOwned],
  );

  const closeAll = () => {
    setPending(null);
    setMode("smart");
    onClose();
  };

  return (
    <Sheet open={open} onClose={closeAll} title={`Swap ${currentName}`} sidePanel>
      {pending ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, padding: 14, borderRadius: 12, background: "var(--fc-surface-2)" }}>
            <ExerciseFigure pose={pending.pose} primaryMuscles={pending.primaryMuscles} size={64} />
            <div>
              <div style={{ fontWeight: 700, fontSize: 17 }}>{pending.name}</div>
              <div style={F.sub}>{pending.primaryMuscles.map((m) => MUSCLE_LABELS[m]).join(", ")} · {pending.equipment}</div>
            </div>
          </div>
          <p style={{ ...F.body, margin: 0 }}>Your sets and reps carry over, and weight suggestions use {pending.name}'s own history.</p>
          <button
            type="button"
            className="fc-btn"
            onClick={() => {
              onConfirm(pending, "today");
              closeAll();
            }}
          >
            Just today
          </button>
          <button
            type="button"
            className="fc-btn-secondary"
            onClick={() => {
              onConfirm(pending, "plan");
              closeAll();
            }}
          >
            Swap in my plan (future weeks)
          </button>
          <button type="button" className="fc-btn-secondary" style={{ border: 0 }} onClick={() => setPending(null)}>
            Choose a different exercise
          </button>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="fc-seg-track" role="tablist" aria-label="Swap options">
            <button type="button" role="tab" aria-selected={mode === "smart"} className="fc-seg-btn" onClick={() => setMode("smart")}>
              Smart swaps
            </button>
            <button type="button" role="tab" aria-selected={mode === "library"} className="fc-seg-btn" onClick={() => setMode("library")}>
              Browse library
            </button>
          </div>

          {mode === "smart" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <p style={{ ...F.sub, margin: 0 }}>Same movement pattern and primary muscles, matched to your equipment.</p>
              {smart.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => setPending(ex)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: 12,
                    borderRadius: 12,
                    border: "1px solid var(--fc-border)",
                    background: "var(--fc-surface)",
                    color: "var(--fc-text)",
                    textAlign: "left",
                  }}
                >
                  <ExerciseFigure pose={ex.pose} primaryMuscles={ex.primaryMuscles} size={56} animate={false} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 16 }}>{ex.name}</div>
                    <div style={{ ...F.sub, fontSize: 13, marginTop: 2 }}>{ex.primaryMuscles.map((m) => MUSCLE_LABELS[m]).join(", ")}</div>
                  </div>
                  <Chip color="#5802ae">{ex.equipment}</Chip>
                </button>
              ))}
              <button type="button" className="fc-btn-secondary" onClick={() => setMode("library")}>
                Browse full library
              </button>
            </div>
          ) : (
            <ExerciseBrowser onPick={(ex) => setPending(ex)} pickLabel="Swap" />
          )}
        </div>
      )}
    </Sheet>
  );
}