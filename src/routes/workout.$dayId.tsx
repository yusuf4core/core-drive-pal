import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import "../designs/4core-styles.css";
import { FourSplash } from "@/components/fc/Brand";
import { ExerciseFigure, ExerciseHowToSheet } from "@/components/fc/ExerciseFigure";
import { ExerciseBrowser, SwapExerciseSheet } from "@/components/fc/ExerciseLibrarySheet";
import { InfoButton } from "@/components/fc/Help";
import { CloseIcon, TimerIcon } from "@/components/fc/icons";
import { Chip, F, ProgressRing, Sheet, card } from "@/components/fc/ui";
import { todayKey } from "@/lib/fc/data";
import { exerciseById, findExerciseByName, type Exercise } from "@/lib/fc/exercises";
import { pageHead } from "@/lib/fc/head";
import { buildFuellingPlan, computeReadiness, dayById, est1RM, progressionRule, type LoggedExercise, type LoggedSet } from "@/lib/fc/programmes";
import { effortLabel, fmtInt, loadLabel, recoveryStatus, sessionDisplayName } from "@/lib/fc/simple";
import { isUnder16, useCaffeine, useDemo, useHydrated } from "@/lib/fc/store";

export const Route = createFileRoute("/workout/$dayId")({
  head: pageHead("Workout", "Preview your readiness and fuel, then log sets, weight, reps and RPE."),
  component: WorkoutLogger,
});

type ActiveExercise = LoggedExercise & {
  slotIndex?: number | undefined;
  note?: string | undefined;
};

function resolveExerciseMeta(exerciseId: string, name: string): Exercise | undefined {
  return exerciseById(exerciseId) ?? findExerciseByName(name);
}

function WorkoutLogger() {
  const { dayId } = Route.useParams();
  const nav = useNavigate();
  const hydrated = useHydrated();
  const s = useDemo();
  const caffeine = useCaffeine();
  const match = dayById(dayId);
  const [started, setStarted] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [restSec, setRestSec] = useState(0);
  const [finished, setFinished] = useState<{ volumeKg: number; durationMin: number; prs: string[]; setsDone: number } | null>(null);
  const [howTo, setHowTo] = useState<Exercise | null>(null);
  const [swapIdx, setSwapIdx] = useState<number | null>(null);
  const [menuIdx, setMenuIdx] = useState<number | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [noteEditIdx, setNoteEditIdx] = useState<number | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  const findLastSets = (exerciseId: string): LoggedSet[] | null => {
    const previous = [...s.workoutLog].sort((a, b) => b.date.localeCompare(a.date)).find((workout) => workout.exercises.some((exercise) => exercise.exerciseId === exerciseId));
    return previous?.exercises.find((exercise) => exercise.exerciseId === exerciseId)?.sets ?? null;
  };

  const [exercises, setExercises] = useState<ActiveExercise[]>(() => {
    if (!match) return [];
    return match.day.exercises.map((exercise, slotIndex) => {
      const swappedId = s.planSwaps?.[`${match.day.id}:${slotIndex}`];
      const swappedMeta = swappedId ? exerciseById(swappedId) : undefined;
      const effectiveId = swappedMeta?.id ?? exercise.id;
      const effectiveName = swappedMeta?.name ?? exercise.name;
      const effectiveLower = swappedMeta?.isLower ?? exercise.isLower;
      const last = findLastSets(effectiveId);
      const defaultWeight = last?.[0]?.weightKg ?? (effectiveLower ? 80 : 50);
      const defaultReps = last?.[0]?.reps ?? (parseInt(exercise.reps, 10) || 8);
      return {
        slotIndex,
        exerciseId: effectiveId,
        name: effectiveName,
        isLower: effectiveLower,
        sets: Array.from({ length: exercise.sets }, (_, index) => ({ weightKg: last?.[index]?.weightKg ?? defaultWeight, reps: last?.[index]?.reps ?? defaultReps, rpe: exercise.targetRpe, done: false })),
      };
    });
  });

  useEffect(() => {
    if (!hydrated || !started || finished) return;
    const timer = setInterval(() => setElapsedSec((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [hydrated, started, finished]);
  useEffect(() => {
    if (restSec <= 0) return;
    const timer = setInterval(() => setRestSec((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [restSec > 0]);

  if (!hydrated) return <FourSplash />;
  if (!match) {
    return <div className="fourcore-design" style={{ background: "#000000", color: "#ffffff", minHeight: "100dvh", padding: 32 }}><div style={{ maxWidth: 520, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}><div style={{ ...F.big, fontSize: 48 }}>Session not found.</div><button className="fc-btn" onClick={() => nav({ to: "/train" })}>Back to Training</button></div></div>;
  }

  const readiness = computeReadiness(s.readiness);
  const fuelPlan = buildFuellingPlan(match.day, s.profile, caffeine, isUnder16(s.dob));
  const activeTweak = s.workoutTweaks[match.day.id]?.date === todayKey() ? s.workoutTweaks[match.day.id] : null;
  const isDeload = s.programmeWeek % match.programme.deloadEvery === 0;
  const liveVolumeKg = exercises.reduce(
    (tot, ex) => tot + ex.sets.filter((st) => st.done).reduce((sum, st) => sum + st.weightKg * st.reps, 0),
    0,
  );

  const updateSet = (exerciseIndex: number, setIndex: number, patch: Partial<LoggedSet>) => {
    setExercises((previous) => previous.map((exercise, i) => i !== exerciseIndex ? exercise : { ...exercise, sets: exercise.sets.map((set, j) => j !== setIndex ? set : { ...set, ...patch }) }));
  };
  const toggleDone = (exerciseIndex: number, setIndex: number, defaultRest: number) => {
    const current = exercises[exerciseIndex]?.sets[setIndex]?.done ?? false;
    updateSet(exerciseIndex, setIndex, { done: !current });
    if (!current && defaultRest > 0) setRestSec(defaultRest);
  };
  const addSet = (exerciseIndex: number) => {
    setExercises((previous) => previous.map((exercise, i) => {
      if (i !== exerciseIndex) return exercise;
      const last = exercise.sets[exercise.sets.length - 1] ?? { weightKg: 40, reps: 8, rpe: 8, done: false };
      return { ...exercise, sets: [...exercise.sets, { ...last, done: false }] };
    }));
  };

  const deleteSet = (exerciseIndex: number, setIndex: number) => {
    const removed = exercises[exerciseIndex]?.sets[setIndex];
    if (!removed) return;
    setExercises((previous) =>
      previous.map((ex, i) => (i !== exerciseIndex ? ex : { ...ex, sets: ex.sets.filter((_, j) => j !== setIndex) })),
    );
    toast("Set deleted", {
      duration: 5000,
      action: {
        label: "Undo",
        onClick: () => {
          setExercises((previous) =>
            previous.map((ex, i) => {
              if (i !== exerciseIndex) return ex;
              const next = [...ex.sets];
              next.splice(Math.min(setIndex, next.length), 0, removed);
              return { ...ex, sets: next };
            }),
          );
        },
      },
    });
  };

  const deleteExercise = (exerciseIndex: number) => {
    const removed = exercises[exerciseIndex];
    if (!removed) return;
    setMenuIdx(null);
    setExercises((previous) => previous.filter((_, i) => i !== exerciseIndex));
    toast(`Removed ${removed.name}`, {
      duration: 5000,
      action: {
        label: "Undo",
        onClick: () => {
          setExercises((previous) => {
            const next = [...previous];
            next.splice(Math.min(exerciseIndex, next.length), 0, removed);
            return next;
          });
        },
      },
    });
  };

  const moveExercise = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= exercises.length || fromIndex === toIndex) return;
    setExercises((previous) => {
      const next = [...previous];
      const [moved] = next.splice(fromIndex, 1);
      if (moved) next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const applySwap = (exerciseIndex: number, replacement: Exercise, scope: "today" | "plan") => {
    const current = exercises[exerciseIndex];
    if (!current) return;
    const history = findLastSets(replacement.id);
    const fallbackWeight = replacement.equipment === "bodyweight" ? 0 : replacement.isLower ? 60 : 30;
    setExercises((previous) =>
      previous.map((ex, i) => {
        if (i !== exerciseIndex) return ex;
        return {
          ...ex,
          exerciseId: replacement.id,
          name: replacement.name,
          isLower: replacement.isLower,
          sets: ex.sets.map((st, idx) => ({
            ...st,
            weightKg: history?.[idx]?.weightKg ?? history?.[0]?.weightKg ?? fallbackWeight,
            done: false,
          })),
        };
      }),
    );
    if (scope === "plan" && current.slotIndex !== undefined) {
      s.setPlanSwap(match.day.id, current.slotIndex, replacement.id);
      toast.success(`Swapped to ${replacement.name} in your plan`);
    } else {
      toast.success(`Swapped to ${replacement.name} for today`);
    }
  };

  const addExerciseFromLibrary = (ex: Exercise) => {
    const last = findLastSets(ex.id);
    const defaultWeight = last?.[0]?.weightKg ?? (ex.equipment === "bodyweight" ? 0 : ex.isLower ? 60 : 30);
    const defaultReps = last?.[0]?.reps ?? 10;
    setExercises((previous) => [
      ...previous,
      {
        exerciseId: ex.id,
        name: ex.name,
        isLower: ex.isLower,
        sets: Array.from({ length: 3 }, (_, idx) => ({
          weightKg: last?.[idx]?.weightKg ?? defaultWeight,
          reps: last?.[idx]?.reps ?? defaultReps,
          rpe: 8,
          done: false,
        })),
      },
    ]);
    setAddOpen(false);
    toast.success(`Added ${ex.name}`);
  };

  const finishWorkout = () => {
    const completed = exercises.map((exercise) => ({ ...exercise, sets: exercise.sets.filter((set) => set.done) })).filter((exercise) => exercise.sets.length > 0);
    const used = (completed.length > 0 ? completed : exercises).map(({ exerciseId, name, isLower, sets }) => ({ exerciseId, name, isLower, sets }));
    const volumeKg = used.reduce((total, exercise) => total + exercise.sets.reduce((sum, set) => sum + set.weightKg * set.reps, 0), 0);
    const setsDone = used.reduce((total, exercise) => total + exercise.sets.length, 0);
    const durationMin = Math.max(1, Math.round(elapsedSec / 60));
    const prs: string[] = [];
    for (const exercise of used) {
      let historicBest = 0;
      for (const workout of s.workoutLog) for (const previous of workout.exercises) if (previous.exerciseId === exercise.exerciseId) for (const set of previous.sets) historicBest = Math.max(historicBest, est1RM(set.weightKg, set.reps));
      let todayBest = 0;
      let todayLabel = "";
      for (const set of exercise.sets) {
        const estimate = est1RM(set.weightKg, set.reps);
        if (estimate > todayBest) {
          todayBest = estimate;
          todayLabel = `${exercise.name} ${set.weightKg}kg x ${set.reps}`;
        }
      }
      if (todayBest > historicBest && todayBest > 0) prs.push(todayLabel);
    }
    s.logWorkout({ date: todayKey(), week: s.programmeWeek, programmeId: match.programme.id, dayId: match.day.id, title: match.day.title, durationMin, volumeKg, prs, exercises: used });
    setFinished({ volumeKg, durationMin, prs, setsDone });
    toast.success("Workout logged");
  };

  const minutes = String(Math.floor(elapsedSec / 60)).padStart(2, "0");
  const seconds = String(elapsedSec % 60).padStart(2, "0");
  const fuelRows = [{ label: "Pre · 60 to 90 min", text: fuelPlan.pre }, { label: "Can · 30 to 45 min", text: fuelPlan.canNote }, { label: "During", text: fuelPlan.intra }, { label: "Post · within 2h", text: fuelPlan.post }];
  const simple = !s.advancedStats;
  const displayTitle = sessionDisplayName(match.day.id, match.day.title, simple);
  const recWord = recoveryStatus(readiness.score);

  if (!started) {
    return (
      <div className="fourcore-design fc-page" style={{ background: "var(--fc-bg)", minHeight: "100dvh" }}>
        <header style={{ background: "#000000", color: "#ffffff", padding: "16px clamp(16px,4vw,40px)" }}><div style={{ maxWidth: 560, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}><div><div style={{ ...F.bebas, color: "#d8bfff" }}>Session preview</div><div style={{ fontWeight: 700, fontSize: 20, marginTop: 4 }}>Week {s.programmeWeek}{!simple && isDeload ? " · Deload" : ""}</div></div><button className="fc-btn-light" style={{ minHeight: 44, height: 44, fontSize: 14 }} onClick={() => nav({ to: "/train" })}>Close</button></div></header>
        <main style={{ maxWidth: 560, margin: "0 auto", padding: "24px 16px 48px", display: "flex", flexDirection: "column", gap: 16 }}>
          <section style={{ ...card, background: "#000000", color: "#ffffff" }}><Chip color="#d8d8d8" style={{ alignSelf: "flex-start" }}>{match.day.estMinutes} min · {loadLabel(match.day.load, simple)}</Chip><h1 style={{ ...F.big, fontSize: 40, margin: 0 }}>{displayTitle}</h1>{activeTweak && <div style={{ background: "rgba(155,92,255,0.2)", border: "1px solid #9b5cff", borderRadius: 10, padding: "10px 12px" }}><div style={{ fontWeight: 700, fontSize: 14 }}>Coach tweak: {activeTweak.title}</div><div style={{ fontSize: 14, color: "#e8e8e8" }}>{activeTweak.detail}</div></div>}<p style={{ ...F.body, color: "#d8d8d8", margin: 0 }}>{exercises.length} exercises. Tap any figure for form cues and muscles worked.</p><div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><button className="fc-btn-light" onClick={() => setStarted(true)}>Start</button><Link to="/library" className="fc-btn-secondary" style={{ background: "transparent", color: "#ffffff", borderColor: "rgba(255,255,255,0.34)" }}>Library</Link></div></section>
          <section style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <h2 style={{ ...F.bebas, margin: 0 }}>Exercises in this session</h2>
              {!simple && <span style={{ display: "inline-flex", alignItems: "center", gap: 2, ...F.sub }}>Tempo<InfoButton termId="tempo" /> Supersets<InfoButton termId="supersets" /></span>}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {exercises.map((ex, idx) => {
                const meta = resolveExerciseMeta(ex.exerciseId, ex.name);
                return (
                  <div key={`${ex.exerciseId}-${idx}`} style={{ display: "flex", alignItems: "center", gap: 12, paddingTop: idx === 0 ? 0 : 10, borderTop: idx === 0 ? 0 : "1px solid var(--fc-border)" }}>
                    <button
                      type="button"
                      aria-label={`How to do ${ex.name}`}
                      onClick={() => meta && setHowTo(meta)}
                      style={{ padding: 0, border: 0, background: "transparent", minHeight: 56, flexShrink: 0 }}
                    >
                      <ExerciseFigure pose={meta?.pose ?? "squat"} primaryMuscles={meta?.primaryMuscles ?? ["quads"]} size={56} />
                    </button>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 16 }}>{ex.name}</div>
                      <div style={F.sub}>{ex.sets.length} sets · {ex.sets[0]?.reps ?? 8} reps{simple ? "" : ` · RPE ${ex.sets[0]?.rpe ?? 8}`}</div>
                    </div>
                    <button type="button" className="fc-btn-secondary" style={{ height: 44, minHeight: 44, padding: "0 12px", fontSize: 14 }} onClick={() => setSwapIdx(idx)}>
                      Swap
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
          <section style={card}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><h2 style={{ ...F.bebas, margin: 0 }}>{simple ? `Recovery: ${recWord}` : "Readiness"}</h2>{!simple && <InfoButton termId="readiness" />}</div>
            {simple ? (
              <p style={{ ...F.sub, margin: 0 }}>{s.readiness.sleepHours}h sleep · ready for a {loadLabel(match.day.load, true).toLowerCase()}.</p>
            ) : (
              <div style={{ display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}><ProgressRing value={readiness.score} display={String(readiness.score)} label={readiness.label} color={readiness.color} /><div style={{ flex: 1, minWidth: 180, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>{[{ label: "Sleep", value: `${s.readiness.sleepHours}h` }, { label: "Resting HR", value: `${s.readiness.restingHr} bpm`, termId: "resting-hr" }, { label: "HRV", value: `${s.readiness.hrvMs} ms`, termId: "hrv" }, { label: "Last load", value: s.readiness.lastLoad }].map((item) => <div key={item.label}><div style={{ ...F.sub, display: "inline-flex", alignItems: "center", gap: 2 }}>{item.label}{item.termId && <InfoButton termId={item.termId} />}</div><div style={{ fontWeight: 700, fontSize: 16, marginTop: 4 }}>{item.value}</div></div>)}</div></div>
            )}
          </section>
          <section style={card}><h2 style={{ ...F.bebas, margin: 0 }}>Session fuel</h2><p style={{ ...F.sub, margin: 0 }}>Matched to your training-day targets and caffeine budget.</p><div>{fuelRows.map((row) => <div key={row.label} style={{ padding: "14px 0", borderTop: "1px solid var(--fc-border)" }}><div style={{ ...F.bebas, color: "var(--fc-accent-text)" }}>{row.label}</div><p style={{ ...F.body, margin: "6px 0 0" }}>{row.text}</p></div>)}</div></section>
        </main>
        <ExerciseHowToSheet exercise={howTo} open={Boolean(howTo)} onClose={() => setHowTo(null)} />
        <SwapExerciseSheet
          open={swapIdx !== null}
          currentExerciseId={swapIdx !== null ? (exercises[swapIdx]?.exerciseId ?? "") : ""}
          currentName={swapIdx !== null ? (exercises[swapIdx]?.name ?? "") : ""}
          onClose={() => setSwapIdx(null)}
          onConfirm={(rep, scope) => {
            if (swapIdx !== null) applySwap(swapIdx, rep, scope);
          }}
        />
      </div>
    );
  }

  if (finished) {
    return (
      <div className="fourcore-design" style={{ background: "#000000", color: "#ffffff", minHeight: "100dvh", padding: "clamp(24px,5vw,48px)" }}><div className="fc-page" style={{ maxWidth: 540, margin: "0 auto", display: "flex", flexDirection: "column", gap: 24 }}><div style={{ ...F.bebas, color: "#d8bfff" }}>Session complete</div><div style={{ ...F.big, fontSize: "clamp(56px,14vw,80px)" }}>Banked.</div><div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12 }}>{[{ label: "Volume", value: `${finished.volumeKg.toLocaleString()} kg` }, { label: "Sets", value: String(finished.setsDone) }, { label: "Duration", value: `${finished.durationMin} min` }].map((item) => <div key={item.label} style={{ border: "1px solid rgba(255,255,255,0.25)", borderRadius: 12, padding: 14 }}><div style={{ ...F.bebas, color: "#d8d8d8" }}>{item.label}</div><div style={{ ...F.num, fontSize: 20, marginTop: 6 }}>{item.value}</div></div>)}</div>{finished.prs.length > 0 && <div style={{ background: "#5802ae", borderRadius: 12, padding: 18 }}><span style={F.bebas}>New PRs</span>{finished.prs.map((pr) => <div key={pr} style={{ fontWeight: 700, fontSize: 16, marginTop: 8 }}>{pr}</div>)}</div>}<button className="fc-btn" onClick={() => nav({ to: "/train" })}>Back to Training</button></div></div>
    );
  }

  return (
    <div className="fourcore-design" style={{ background: "var(--fc-bg)", minHeight: "100dvh" }}>
      <header style={{ background: "#000000", color: "#ffffff", padding: "16px clamp(16px,4vw,40px)", position: "sticky", top: 0, zIndex: 30 }}><div style={{ maxWidth: 560, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}><div><div style={{ ...F.ocr, color: "#d8d8d8", display: "inline-flex", alignItems: "center", gap: 6 }}><TimerIcon size={14} color="#d8d8d8" />Week {s.programmeWeek}{!simple && isDeload ? " · Deload" : ""} · {minutes}:{seconds}</div><div style={{ fontWeight: 800, fontSize: 22, marginTop: 4 }}>{displayTitle}</div></div><div style={{ display: "flex", gap: 8 }}><button className="fc-btn-light" style={{ minHeight: 44, height: 44, fontSize: 14, padding: "0 14px" }} onClick={() => nav({ to: "/train" })}>Close</button><button className="fc-btn" style={{ minHeight: 44, height: 44, fontSize: 14, padding: "0 16px" }} onClick={finishWorkout}>Finish</button></div></div></header>
      {restSec > 0 && <div style={{ background: "#5802ae", color: "#ffffff", padding: "12px 20px" }}><div style={{ maxWidth: 560, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}><span style={{ ...F.ocr, display: "inline-flex", alignItems: "center", gap: 6 }}><TimerIcon size={16} color="#ffffff" />Rest · {Math.floor(restSec / 60)}:{String(restSec % 60).padStart(2, "0")}</span><div style={{ display: "flex", gap: 8 }}><button onClick={() => setRestSec((value) => value + 30)} style={{ minHeight: 44, padding: "0 12px", borderRadius: 10, border: "1px solid #ffffff", background: "transparent", color: "#ffffff", fontSize: 14 }}>+30s</button><button onClick={() => setRestSec(0)} style={{ minHeight: 44, padding: "0 12px", borderRadius: 10, border: 0, background: "#ffffff", color: "#000000", fontSize: 14, fontWeight: 700 }}>Skip</button></div></div></div>}

      <main style={{ maxWidth: 560, margin: "0 auto", padding: "20px 16px 60px", display: "flex", flexDirection: "column", gap: 16 }}>
        {!simple && (
          <div style={{ ...card, flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "12px 14px" }}>
            <span style={{ ...F.sub, display: "inline-flex", alignItems: "center", gap: 4 }}>
              Volume: <strong style={{ color: "var(--fc-text)" }}>{fmtInt(liveVolumeKg)} kg</strong>
              <InfoButton termId="volume" />
            </span>
            <span style={{ ...F.sub, display: "inline-flex", alignItems: "center", gap: 4 }}>
              1RM <InfoButton termId="1rm" />
              Tempo <InfoButton termId="tempo" />
              Supersets <InfoButton termId="supersets" />
              Deload <InfoButton termId="deload" />
            </span>
          </div>
        )}

        <details style={{ ...card, padding: 16, gap: 0 }}><summary style={{ cursor: "pointer", fontWeight: 700, fontSize: 16 }}>{simple ? `Recovery: ${recWord} · Session fuel` : `Readiness ${readiness.score} · Session fuel`}</summary><div style={{ paddingTop: 12 }}><p style={{ ...F.sub, margin: "0 0 12px" }}>{simple ? `${s.readiness.sleepHours}h sleep` : `${s.readiness.sleepHours}h sleep · ${s.readiness.hrvMs}ms HRV · ${s.readiness.restingHr} bpm resting HR`}</p>{fuelRows.map((row) => <div key={row.label} style={{ padding: "10px 0", borderTop: "1px solid var(--fc-border)" }}><strong style={{ fontSize: 14 }}>{row.label}</strong><p style={{ ...F.sub, margin: "4px 0 0" }}>{row.text}</p></div>)}</div></details>
        {exercises.map((exercise, exerciseIndex) => {
          const template = match.day.exercises.find((item) => item.id === exercise.exerciseId);
          const meta = resolveExerciseMeta(exercise.exerciseId, exercise.name);
          const lastSets = findLastSets(exercise.exerciseId);
          const lastTop = lastSets?.[0];
          const rule = template ? progressionRule(template, lastSets, s.programmeWeek) : "";
          const bestToday1rm = Math.max(0, ...exercise.sets.filter((st) => st.done).map((st) => est1RM(st.weightKg, st.reps)));
          return (
            <section
              key={`${exercise.exerciseId}-${exerciseIndex}`}
              draggable
              onDragStart={() => setDragIdx(exerciseIndex)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIdx !== null && dragIdx !== exerciseIndex) moveExercise(dragIdx, exerciseIndex);
                setDragIdx(null);
              }}
              style={card}
            >
              <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                <button
                  type="button"
                  aria-label={`How to do ${exercise.name}`}
                  onClick={() => meta && setHowTo(meta)}
                  style={{ padding: 0, border: 0, background: "transparent", minHeight: 60, flexShrink: 0 }}
                >
                  <ExerciseFigure pose={meta?.pose ?? "squat"} primaryMuscles={meta?.primaryMuscles ?? ["quads"]} size={60} />
                </button>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h2 style={{ fontWeight: 700, fontSize: 18, margin: 0 }}>{exercise.name}</h2>
                  <div style={{ ...F.sub, marginTop: 4 }}>
                    {lastTop ? `Last: ${lastTop.weightKg}kg x ${lastTop.reps}${simple ? "" : ` @ RPE ${lastTop.rpe}`}` : "First time logged"}
                    {!simple && bestToday1rm > 0 ? ` · Est. 1RM ${bestToday1rm}kg` : ""}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`Exercise options for ${exercise.name}`}
                  onClick={() => setMenuIdx(exerciseIndex)}
                  style={{
                    width: 44,
                    height: 44,
                    minHeight: 44,
                    borderRadius: 10,
                    border: "1px solid var(--fc-border-strong)",
                    background: "var(--fc-surface)",
                    color: "var(--fc-text)",
                    fontWeight: 800,
                    fontSize: 18,
                    flexShrink: 0,
                  }}
                >
                  ⋯
                </button>
              </div>
              {(exercise.note || noteEditIdx === exerciseIndex) && (
                <input
                  type="text"
                  aria-label={`Note for ${exercise.name}`}
                  placeholder="Add a note (bench notch, grip, tempo...)"
                  value={exercise.note ?? ""}
                  onChange={(e) => setExercises((prev) => prev.map((ex, i) => (i === exerciseIndex ? { ...ex, note: e.target.value } : ex)))}
                  onBlur={() => setNoteEditIdx(null)}
                  style={{ height: 44, padding: "0 12px", borderRadius: 10, border: "1px solid var(--fc-border-strong)", background: "var(--fc-input-bg)", color: "var(--fc-text)", fontSize: 14 }}
                />
              )}
              {!simple && rule && <Chip color="#5802ae" style={{ alignSelf: "flex-start", whiteSpace: "normal" }}>{rule}</Chip>}
              <div style={{ display: "grid", gridTemplateColumns: "28px 1fr 1fr 1fr 44px 36px", gap: 6, alignItems: "center", ...F.ocr, color: "var(--fc-text-muted)" }}>
                <span>Set</span><span>kg</span><span>Reps</span>
                <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 2 }}>{effortLabel(simple)}{!simple && <InfoButton termId="rpe" />}</span>
                <span>Done</span><span aria-hidden="true" />
              </div>
              {exercise.sets.map((set, setIndex) => (
                <div
                  key={setIndex}
                  onTouchStart={(e) => {
                    const t = e.touches[0];
                    if (t) swipeStart.current = { x: t.clientX, y: t.clientY };
                  }}
                  onTouchEnd={(e) => {
                    const start = swipeStart.current;
                    const end = e.changedTouches[0];
                    swipeStart.current = null;
                    if (!start || !end) return;
                    const dx = end.clientX - start.x;
                    const dy = Math.abs(end.clientY - start.y);
                    if (dx < -64 && dy < 40) deleteSet(exerciseIndex, setIndex);
                  }}
                  style={{ display: "grid", gridTemplateColumns: "28px 1fr 1fr 1fr 44px 36px", gap: 6, alignItems: "center" }}
                >
                  <span style={{ ...F.ocr, color: "var(--fc-text-muted)" }}>{setIndex + 1}</span>
                  {([
                    { field: "weightKg" as const, label: "weight", value: set.weightKg, mode: "decimal" as const },
                    { field: "reps" as const, label: "reps", value: set.reps, mode: "numeric" as const },
                    { field: "rpe" as const, label: "RPE", value: set.rpe, mode: "decimal" as const },
                  ]).map((input) => (
                    <input
                      key={input.field}
                      aria-label={`${exercise.name} set ${setIndex + 1} ${input.label}`}
                      inputMode={input.mode}
                      value={input.value}
                      onChange={(event) => updateSet(exerciseIndex, setIndex, { [input.field]: input.field === "reps" ? parseInt(event.target.value, 10) || 0 : parseFloat(event.target.value) || (input.field === "rpe" ? 8 : 0) })}
                      style={{ height: 44, width: "100%", minWidth: 0, borderRadius: 10, border: "1px solid var(--fc-border-strong)", background: "var(--fc-input-bg)", color: "var(--fc-text)", textAlign: "center", ...F.ocr, fontSize: 14 }}
                    />
                  ))}
                  <button
                    type="button"
                    aria-label={`Complete ${exercise.name} set ${setIndex + 1}`}
                    aria-pressed={set.done}
                    onClick={() => toggleDone(exerciseIndex, setIndex, template?.restSec ?? 90)}
                    style={{ height: 44, width: 44, borderRadius: 10, border: set.done ? 0 : "1px solid var(--fc-border-strong)", background: set.done ? "#5802ae" : "var(--fc-surface)", color: set.done ? "#ffffff" : "var(--fc-text)", fontWeight: 800, fontSize: 16 }}
                  >
                    ✓
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${exercise.name} set ${setIndex + 1}`}
                    onClick={() => deleteSet(exerciseIndex, setIndex)}
                    style={{ height: 44, width: 36, minHeight: 44, borderRadius: 10, border: 0, background: "transparent", color: "var(--fc-text-muted)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
                  >
                    <CloseIcon size={16} />
                  </button>
                </div>
              ))}
              <button className="fc-btn-secondary" style={{ alignSelf: "flex-start", minHeight: 44, height: 44, fontSize: 14 }} onClick={() => addSet(exerciseIndex)}>+ Add set</button>
            </section>
          );
        })}
        <button type="button" className="fc-btn-secondary" onClick={() => setAddOpen(true)}>+ Add exercise</button>
        <button className="fc-btn" onClick={finishWorkout}>Finish workout</button>
      </main>

      <Sheet open={menuIdx !== null} onClose={() => setMenuIdx(null)} title={menuIdx !== null ? (exercises[menuIdx]?.name ?? "Options") : "Options"}>
        {menuIdx !== null && exercises[menuIdx] && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <button
              type="button"
              className="fc-btn-secondary"
              onClick={() => {
                const idx = menuIdx;
                setMenuIdx(null);
                setSwapIdx(idx);
              }}
            >
              Swap exercise
            </button>
            <button
              type="button"
              className="fc-btn-secondary"
              onClick={() => {
                addSet(menuIdx);
                setMenuIdx(null);
              }}
            >
              Add set
            </button>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <button
                type="button"
                className="fc-btn-secondary"
                disabled={menuIdx === 0}
                onClick={() => {
                  moveExercise(menuIdx, menuIdx - 1);
                  setMenuIdx(Math.max(0, menuIdx - 1));
                }}
              >
                Move up
              </button>
              <button
                type="button"
                className="fc-btn-secondary"
                disabled={menuIdx === exercises.length - 1}
                onClick={() => {
                  moveExercise(menuIdx, menuIdx + 1);
                  setMenuIdx(Math.min(exercises.length - 1, menuIdx + 1));
                }}
              >
                Move down
              </button>
            </div>
            <button
              type="button"
              className="fc-btn-secondary"
              onClick={() => {
                setNoteEditIdx(menuIdx);
                setMenuIdx(null);
              }}
            >
              {exercises[menuIdx]?.note ? "Edit note" : "Add note"}
            </button>
            <button
              type="button"
              className="fc-btn-secondary"
              onClick={() => {
                setMenuIdx(null);
                setAddOpen(true);
              }}
            >
              Add exercise from library
            </button>
            <button
              type="button"
              className="fc-btn-secondary"
              style={{ color: "var(--fc-danger)", borderColor: "var(--fc-danger)" }}
              onClick={() => deleteExercise(menuIdx)}
            >
              Delete exercise
            </button>
          </div>
        )}
      </Sheet>

      <ExerciseHowToSheet exercise={howTo} open={Boolean(howTo)} onClose={() => setHowTo(null)} />

      <SwapExerciseSheet
        open={swapIdx !== null}
        currentExerciseId={swapIdx !== null ? (exercises[swapIdx]?.exerciseId ?? "") : ""}
        currentName={swapIdx !== null ? (exercises[swapIdx]?.name ?? "") : ""}
        onClose={() => setSwapIdx(null)}
        onConfirm={(rep, scope) => {
          if (swapIdx !== null) applySwap(swapIdx, rep, scope);
        }}
      />

      <Sheet open={addOpen} onClose={() => setAddOpen(false)} title="Add exercise" sidePanel>
        <ExerciseBrowser onPick={addExerciseFromLibrary} pickLabel="Add" />
      </Sheet>
    </div>
  );
}
