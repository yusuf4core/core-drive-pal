import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import "../designs/4core-styles.css";
import { Chip, F, card } from "@/components/fc/ui";
import { todayKey } from "@/lib/fc/data";
import { pageHead } from "@/lib/fc/head";
import {
  dayById,
  est1RM,
  progressionRule,
  type LoggedExercise,
  type LoggedSet,
} from "@/lib/fc/programmes";
import { useDemo, useHydrated } from "@/lib/fc/store";

export const Route = createFileRoute("/workout/$dayId")({
  head: pageHead("Workout", "Log sets, weight, reps and RPE with rest timer and progression cues."),
  component: WorkoutLogger,
});

function WorkoutLogger() {
  const { dayId } = Route.useParams();
  const nav = useNavigate();
  const ok = useHydrated();
  const s = useDemo();

  const match = dayById(dayId);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [restSec, setRestSec] = useState(0);
  const [finished, setFinished] = useState<{ volumeKg: number; durationMin: number; prs: string[]; setsDone: number } | null>(null);

  const findLastSets = (exId: string): LoggedSet[] | null => {
    const prev = [...s.workoutLog]
      .sort((a, b) => b.date.localeCompare(a.date))
      .find((w) => w.exercises.some((e) => e.exerciseId === exId));
    return prev?.exercises.find((e) => e.exerciseId === exId)?.sets ?? null;
  };

  const [exercises, setExercises] = useState<LoggedExercise[]>(() => {
    if (!match) return [];
    return match.day.exercises.map((ex) => {
      const last = findLastSets(ex.id);
      const defW = last?.[0]?.weightKg ?? (ex.isLower ? 80 : 50);
      const defR = last?.[0]?.reps ?? (parseInt(ex.reps, 10) || 8);
      return {
        exerciseId: ex.id,
        name: ex.name,
        isLower: ex.isLower,
        sets: Array.from({ length: ex.sets }, (_, i) => ({
          weightKg: last?.[i]?.weightKg ?? defW,
          reps: last?.[i]?.reps ?? defR,
          rpe: ex.targetRpe,
          done: false,
        })),
      };
    });
  });

  useEffect(() => {
    if (finished) return;
    const t = setInterval(() => setElapsedSec((v) => v + 1), 1000);
    return () => clearInterval(t);
  }, [finished]);

  useEffect(() => {
    if (restSec <= 0) return;
    const t = setInterval(() => setRestSec((v) => Math.max(0, v - 1)), 1000);
    return () => clearInterval(t);
  }, [restSec > 0]);

  if (!ok) return <div className="fourcore-design" style={{ background: "#000" }} />;
  if (!match) {
    return (
      <div className="fourcore-design" style={{ background: "#000", color: "#fff", minHeight: "100dvh", padding: 32 }}>
        <div style={{ maxWidth: 520, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ ...F.big, fontSize: 48 }}>Session not found.</div>
          <button className="fc-btn" onClick={() => nav({ to: "/train" })}>Back to Training</button>
        </div>
      </div>
    );
  }

  const updateSet = (exIdx: number, setIdx: number, patch: Partial<LoggedSet>) => {
    setExercises((prev) =>
      prev.map((ex, i) =>
        i !== exIdx
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((st, j) => (j !== setIdx ? st : { ...st, ...patch })),
            },
      ),
    );
  };

  const toggleDone = (exIdx: number, setIdx: number, defaultRest: number) => {
    const cur = exercises[exIdx]?.sets[setIdx]?.done ?? false;
    updateSet(exIdx, setIdx, { done: !cur });
    if (!cur && defaultRest > 0) setRestSec(defaultRest);
  };

  const addSet = (exIdx: number) => {
    setExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIdx) return ex;
        const last = ex.sets[ex.sets.length - 1] ?? { weightKg: 40, reps: 8, rpe: 8, done: false };
        return { ...ex, sets: [...ex.sets, { ...last, done: false }] };
      }),
    );
  };

  const swapExercise = (exIdx: number) => {
    const tmpl = match.day.exercises.find((t) => t.id === exercises[exIdx]?.exerciseId);
    if (!tmpl || tmpl.alternatives.length === 0) return;
    const pool = [tmpl.name, ...tmpl.alternatives];
    const curIdx = pool.indexOf(exercises[exIdx]!.name);
    const nextName = pool[(curIdx + 1) % pool.length]!;
    setExercises((prev) => prev.map((ex, i) => (i === exIdx ? { ...ex, name: nextName } : ex)));
  };

  const addExtraExercise = () => {
    setExercises((prev) => [
      ...prev,
      {
        exerciseId: `extra-${prev.length}`,
        name: "Core Plank / Cable Crunch",
        isLower: false,
        sets: [
          { weightKg: 20, reps: 12, rpe: 8, done: false },
          { weightKg: 20, reps: 12, rpe: 8, done: false },
        ],
      },
    ]);
  };

  const finishWorkout = () => {
    const completedExercises = exercises
      .map((ex) => ({ ...ex, sets: ex.sets.filter((st) => st.done) }))
      .filter((ex) => ex.sets.length > 0);
    const used = completedExercises.length > 0 ? completedExercises : exercises;
    const volumeKg = used.reduce((tot, ex) => tot + ex.sets.reduce((a, st) => a + st.weightKg * st.reps, 0), 0);
    const setsDone = used.reduce((a, ex) => a + ex.sets.length, 0);
    const durationMin = Math.max(1, Math.round(elapsedSec / 60));

    const prs: string[] = [];
    for (const ex of used) {
      let histBest = 0;
      for (const w of s.workoutLog) {
        for (const pe of w.exercises) {
          if (pe.exerciseId !== ex.exerciseId) continue;
          for (const st of pe.sets) histBest = Math.max(histBest, est1RM(st.weightKg, st.reps));
        }
      }
      let todayBest = 0;
      let todayLabel = "";
      for (const st of ex.sets) {
        const e = est1RM(st.weightKg, st.reps);
        if (e > todayBest) {
          todayBest = e;
          todayLabel = `${ex.name} ${st.weightKg}kg x ${st.reps}`;
        }
      }
      if (todayBest > histBest && todayBest > 0) prs.push(todayLabel);
    }

    s.logWorkout({
      date: todayKey(),
      week: s.programmeWeek,
      programmeId: match.programme.id,
      dayId: match.day.id,
      title: match.day.title,
      durationMin,
      volumeKg,
      prs,
      exercises: used,
    });
    setFinished({ volumeKg, durationMin, prs, setsDone });
  };

  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, "0");
  const ss = String(elapsedSec % 60).padStart(2, "0");

  if (finished) {
    return (
      <div className="fourcore-design" style={{ background: "#000000", color: "#ffffff", minHeight: "100dvh", padding: "clamp(24px, 5vw, 48px)" }}>
        <div className="fc-page" style={{ maxWidth: 540, margin: "0 auto", display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ ...F.bebas, color: "#b68cff" }}>Session complete</div>
          <div style={{ ...F.big, fontSize: "clamp(56px, 14vw, 84px)" }}>Banked.</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
            {[
              ["Volume", `${finished.volumeKg.toLocaleString()} kg`],
              ["Sets", String(finished.setsDone)],
              ["Duration", `${finished.durationMin} min`],
            ].map(([k, v]) => (
              <div key={k} style={{ border: "1px solid rgba(255,255,255,0.16)", borderRadius: 10, padding: 14 }}>
                <div style={{ ...F.ocr, color: "#bfbfbf" }}>{k}</div>
                <div style={{ fontWeight: 800, fontSize: 20, marginTop: 4 }}>{v}</div>
              </div>
            ))}
          </div>
          {finished.prs.length > 0 && (
            <div style={{ background: "#5802ae", borderRadius: 12, padding: 18, display: "flex", flexDirection: "column", gap: 8 }}>
              <span style={F.bebas}>New PRs</span>
              {finished.prs.map((p) => (
                <div key={p} style={{ fontWeight: 700, fontSize: 16 }}>{p}</div>
              ))}
            </div>
          )}
          <button className="fc-btn" onClick={() => nav({ to: "/train" })}>Back to Training</button>
        </div>
      </div>
    );
  }

  return (
    <div className="fourcore-design" style={{ background: "#f5f5f5", minHeight: "100dvh" }}>
      <div style={{ background: "#000000", color: "#ffffff", padding: "20px clamp(16px, 4vw, 40px)", position: "sticky", top: 0, zIndex: 30 }}>
        <div style={{ maxWidth: 760, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div>
            <div style={{ ...F.bebas, color: "#b68cff" }}>Week {s.programmeWeek} · {mm}:{ss}</div>
            <div style={{ ...F.big, fontSize: 34, lineHeight: 0.95 }}>{match.day.title}</div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => nav({ to: "/train" })} style={{ height: 42, padding: "0 14px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.25)", background: "transparent", color: "#ffffff", fontWeight: 600 }}>
              Close
            </button>
            <button className="fc-btn" style={{ height: 42, padding: "0 18px", fontSize: 14 }} onClick={finishWorkout}>
              Finish
            </button>
          </div>
        </div>
      </div>

      {restSec > 0 && (
        <div style={{ background: "#5802ae", color: "#ffffff", padding: "12px 20px" }}>
          <div style={{ maxWidth: 760, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <span style={{ ...F.ocr, fontSize: 13 }}>Rest timer · {Math.floor(restSec / 60)}:{String(restSec % 60).padStart(2, "0")}</span>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setRestSec((v) => v + 30)} style={{ height: 32, padding: "0 10px", borderRadius: 6, border: "1px solid rgba(255,255,255,0.4)", background: "transparent", color: "#ffffff", fontSize: 12 }}>+30s</button>
              <button onClick={() => setRestSec(0)} style={{ height: 32, padding: "0 10px", borderRadius: 6, border: 0, background: "#ffffff", color: "#000000", fontSize: 12, fontWeight: 700 }}>Skip</button>
            </div>
          </div>
        </div>
      )}

      <div style={{ maxWidth: 760, margin: "0 auto", padding: "20px clamp(16px, 4vw, 40px) 60px", display: "flex", flexDirection: "column", gap: 16 }}>
        {exercises.map((ex, exIdx) => {
          const tmpl = match.day.exercises.find((t) => t.id === ex.exerciseId);
          const lastSets = findLastSets(ex.exerciseId);
          const lastTop = lastSets?.[0];
          const rule = tmpl ? progressionRule(tmpl, lastSets, s.programmeWeek) : "";
          return (
            <div key={`${ex.exerciseId}-${exIdx}`} style={card}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 18 }}>{ex.name}</div>
                  <div style={{ ...F.ocr, color: "#4a4a4a", marginTop: 4 }}>
                    {lastTop ? `Last time: ${lastTop.weightKg}kg x ${lastTop.reps} @ RPE ${lastTop.rpe}` : "First time logged"}
                  </div>
                </div>
                {tmpl && tmpl.alternatives.length > 0 && (
                  <button onClick={() => swapExercise(exIdx)} style={{ height: 34, padding: "0 10px", borderRadius: 6, border: "1px solid rgba(0,0,0,0.16)", background: "#ffffff", fontSize: 12, fontWeight: 600 }}>
                    Swap
                  </button>
                )}
              </div>
              {rule && <Chip color="#5802ae" style={{ alignSelf: "flex-start", whiteSpace: "normal" }}>{rule}</Chip>}
              <div style={{ display: "grid", gridTemplateColumns: "32px 1fr 1fr 1fr 48px", gap: 8, alignItems: "center", ...F.ocr, color: "#4a4a4a" }}>
                <span>set</span>
                <span>kg</span>
                <span>reps</span>
                <span>rpe</span>
                <span>done</span>
              </div>
              {ex.sets.map((st, setIdx) => (
                <div key={setIdx} style={{ display: "grid", gridTemplateColumns: "32px 1fr 1fr 1fr 48px", gap: 8, alignItems: "center" }}>
                  <span style={{ ...F.ocr, color: "#4a4a4a" }}>{setIdx + 1}</span>
                  <input
                    aria-label={`${ex.name} set ${setIdx + 1} weight`}
                    inputMode="decimal"
                    value={st.weightKg}
                    onChange={(e) => updateSet(exIdx, setIdx, { weightKg: parseFloat(e.target.value) || 0 })}
                    style={{ height: 42, width: "100%", borderRadius: 8, border: "1px solid rgba(0,0,0,0.16)", textAlign: "center", fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 14 }}
                  />
                  <input
                    aria-label={`${ex.name} set ${setIdx + 1} reps`}
                    inputMode="numeric"
                    value={st.reps}
                    onChange={(e) => updateSet(exIdx, setIdx, { reps: parseInt(e.target.value, 10) || 0 })}
                    style={{ height: 42, width: "100%", borderRadius: 8, border: "1px solid rgba(0,0,0,0.16)", textAlign: "center", fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 14 }}
                  />
                  <input
                    aria-label={`${ex.name} set ${setIdx + 1} RPE`}
                    inputMode="decimal"
                    value={st.rpe}
                    onChange={(e) => updateSet(exIdx, setIdx, { rpe: parseFloat(e.target.value) || 8 })}
                    style={{ height: 42, width: "100%", borderRadius: 8, border: "1px solid rgba(0,0,0,0.16)", textAlign: "center", fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 14 }}
                  />
                  <button
                    aria-label={`Complete set ${setIdx + 1}`}
                    aria-pressed={st.done}
                    onClick={() => toggleDone(exIdx, setIdx, tmpl?.restSec ?? 90)}
                    style={{
                      height: 42,
                      width: 48,
                      borderRadius: 8,
                      border: st.done ? 0 : "1px solid rgba(0,0,0,0.2)",
                      background: st.done ? "#56d402" : "#ffffff",
                      color: st.done ? "#000000" : "#4a4a4a",
                      fontWeight: 800,
                      fontSize: 16,
                    }}
                  >
                    ✓
                  </button>
                </div>
              ))}
              <button onClick={() => addSet(exIdx)} style={{ alignSelf: "flex-start", height: 36, padding: "0 12px", borderRadius: 8, border: "1px solid rgba(0,0,0,0.16)", background: "#ffffff", fontSize: 13, fontWeight: 600 }}>
                + Add set
              </button>
            </div>
          );
        })}

        <button onClick={addExtraExercise} style={{ height: 48, borderRadius: 8, border: "1px dashed rgba(0,0,0,0.3)", background: "#ffffff", fontWeight: 600, fontSize: 14 }}>
          + Add exercise
        </button>
        <button className="fc-btn" onClick={finishWorkout}>
          Finish workout
        </button>
      </div>
    </div>
  );
}