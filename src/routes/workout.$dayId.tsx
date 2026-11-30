import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import "../designs/4core-styles.css";
import { FourSplash } from "@/components/fc/Brand";
import { InfoButton } from "@/components/fc/Help";
import { Chip, F, ProgressRing, card } from "@/components/fc/ui";
import { todayKey } from "@/lib/fc/data";
import { pageHead } from "@/lib/fc/head";
import { buildFuellingPlan, computeReadiness, dayById, est1RM, progressionRule, type LoggedExercise, type LoggedSet } from "@/lib/fc/programmes";
import { isUnder16, useCaffeine, useDemo, useHydrated } from "@/lib/fc/store";

export const Route = createFileRoute("/workout/$dayId")({
  head: pageHead("Workout", "Preview your readiness and fuel, then log sets, weight, reps and RPE."),
  component: WorkoutLogger,
});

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

  const findLastSets = (exerciseId: string): LoggedSet[] | null => {
    const previous = [...s.workoutLog].sort((a, b) => b.date.localeCompare(a.date)).find((workout) => workout.exercises.some((exercise) => exercise.exerciseId === exerciseId));
    return previous?.exercises.find((exercise) => exercise.exerciseId === exerciseId)?.sets ?? null;
  };

  const [exercises, setExercises] = useState<LoggedExercise[]>(() => {
    if (!match) return [];
    return match.day.exercises.map((exercise) => {
      const last = findLastSets(exercise.id);
      const defaultWeight = last?.[0]?.weightKg ?? (exercise.isLower ? 80 : 50);
      const defaultReps = last?.[0]?.reps ?? (parseInt(exercise.reps, 10) || 8);
      return {
        exerciseId: exercise.id,
        name: exercise.name,
        isLower: exercise.isLower,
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
  const swapExercise = (exerciseIndex: number) => {
    const template = match.day.exercises.find((item) => item.id === exercises[exerciseIndex]?.exerciseId);
    if (!template || template.alternatives.length === 0) return;
    const pool = [template.name, ...template.alternatives];
    const currentIndex = pool.indexOf(exercises[exerciseIndex]!.name);
    const nextName = pool[(currentIndex + 1) % pool.length]!;
    setExercises((previous) => previous.map((exercise, i) => i === exerciseIndex ? { ...exercise, name: nextName } : exercise));
  };
  const addExtraExercise = () => {
    setExercises((previous) => [...previous, { exerciseId: `extra-${previous.length}`, name: "Core Plank / Cable Crunch", isLower: false, sets: [{ weightKg: 20, reps: 12, rpe: 8, done: false }, { weightKg: 20, reps: 12, rpe: 8, done: false }] }]);
  };

  const finishWorkout = () => {
    const completed = exercises.map((exercise) => ({ ...exercise, sets: exercise.sets.filter((set) => set.done) })).filter((exercise) => exercise.sets.length > 0);
    const used = completed.length > 0 ? completed : exercises;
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

  if (!started) {
    return (
      <div className="fourcore-design fc-page" style={{ background: "var(--fc-bg)", minHeight: "100dvh" }}>
        <header style={{ background: "#000000", color: "#ffffff", padding: "16px clamp(16px,4vw,40px)" }}><div style={{ maxWidth: 560, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}><div><div style={{ ...F.bebas, color: "#d8bfff" }}>Session preview</div><div style={{ fontWeight: 700, fontSize: 20, marginTop: 4 }}>Week {s.programmeWeek}</div></div><button className="fc-btn-light" style={{ minHeight: 44, height: 44, fontSize: 14 }} onClick={() => nav({ to: "/train" })}>Close</button></div></header>
        <main style={{ maxWidth: 560, margin: "0 auto", padding: "24px 16px 48px", display: "flex", flexDirection: "column", gap: 16 }}>
          <section style={{ ...card, background: "#000000", color: "#ffffff", border: "1px solid rgba(255,255,255,0.14)" }}><Chip color="#d8d8d8" style={{ alignSelf: "flex-start" }}>{match.day.estMinutes} min · {match.day.load} load</Chip><h1 style={{ ...F.big, fontSize: 44, margin: 0 }}>{match.day.title}</h1>{activeTweak && <div style={{ background: "rgba(155,92,255,0.2)", border: "1px solid #9b5cff", borderRadius: 10, padding: "10px 12px" }}><div style={{ fontWeight: 700, fontSize: 14 }}>Coach tweak: {activeTweak.title}</div><div style={{ fontSize: 14, color: "#e8e8e8" }}>{activeTweak.detail}</div></div>}<p style={{ ...F.body, color: "#d8d8d8", margin: 0 }}>{match.day.exercises.length} exercises. Your last performance and progression cues are ready.</p><button className="fc-btn-light" style={{ alignSelf: "flex-start" }} onClick={() => setStarted(true)}>Start workout</button></section>
          <section style={card}><div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><h2 style={{ ...F.bebas, margin: 0 }}>Readiness</h2><InfoButton termId="readiness" /></div><div style={{ display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}><ProgressRing value={readiness.score} display={String(readiness.score)} label={readiness.label} color={readiness.color} /><div style={{ flex: 1, minWidth: 180, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>{[{ label: "Sleep", value: `${s.readiness.sleepHours}h` }, { label: "Resting HR", value: `${s.readiness.restingHr} bpm`, termId: "resting-hr" }, { label: "HRV", value: `${s.readiness.hrvMs} ms`, termId: "hrv" }, { label: "Last load", value: s.readiness.lastLoad }].map((item) => <div key={item.label}><div style={{ ...F.sub, display: "inline-flex", alignItems: "center", gap: 2 }}>{item.label}{item.termId && <InfoButton termId={item.termId} />}</div><div style={{ fontWeight: 700, fontSize: 16, marginTop: 4 }}>{item.value}</div></div>)}</div></div></section>
          <section style={card}><h2 style={{ ...F.bebas, margin: 0 }}>Session fuel</h2><p style={{ ...F.sub, margin: 0 }}>Matched to your training-day targets and caffeine budget.</p><div>{fuelRows.map((row) => <div key={row.label} style={{ padding: "14px 0", borderTop: "1px solid var(--fc-border)" }}><div style={{ ...F.bebas, color: "var(--fc-accent-text)" }}>{row.label}</div><p style={{ ...F.body, margin: "6px 0 0" }}>{row.text}</p></div>)}</div></section>
        </main>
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
      <header style={{ background: "#000000", color: "#ffffff", padding: "16px clamp(16px,4vw,40px)", position: "sticky", top: 0, zIndex: 30 }}><div style={{ maxWidth: 560, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}><div><div style={{ ...F.ocr, color: "#d8d8d8" }}>Week {s.programmeWeek} · {minutes}:{seconds}</div><div style={{ fontWeight: 800, fontSize: 24, marginTop: 4 }}>{match.day.title}</div></div><div style={{ display: "flex", gap: 8 }}><button className="fc-btn-light" style={{ minHeight: 44, height: 44, fontSize: 14 }} onClick={() => nav({ to: "/train" })}>Close</button><button className="fc-btn" style={{ minHeight: 44, height: 44, fontSize: 14 }} onClick={finishWorkout}>Finish</button></div></div></header>
      {restSec > 0 && <div style={{ background: "#5802ae", color: "#ffffff", padding: "12px 20px" }}><div style={{ maxWidth: 560, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}><span style={F.ocr}>Rest · {Math.floor(restSec / 60)}:{String(restSec % 60).padStart(2, "0")}</span><div style={{ display: "flex", gap: 8 }}><button onClick={() => setRestSec((value) => value + 30)} style={{ minHeight: 44, padding: "0 12px", borderRadius: 10, border: "1px solid #ffffff", background: "transparent", color: "#ffffff", fontSize: 14 }}>+30s</button><button onClick={() => setRestSec(0)} style={{ minHeight: 44, padding: "0 12px", borderRadius: 10, border: 0, background: "#ffffff", color: "#000000", fontSize: 14, fontWeight: 700 }}>Skip</button></div></div></div>}

      <main style={{ maxWidth: 560, margin: "0 auto", padding: "20px 16px 60px", display: "flex", flexDirection: "column", gap: 16 }}>
        <details style={{ ...card, padding: 16, gap: 0 }}><summary style={{ cursor: "pointer", fontWeight: 700, fontSize: 16 }}>Readiness {readiness.score} · Session fuel</summary><div style={{ paddingTop: 12 }}><p style={{ ...F.sub, margin: "0 0 12px" }}>{s.readiness.sleepHours}h sleep · {s.readiness.hrvMs}ms HRV · {s.readiness.restingHr} bpm resting HR</p>{fuelRows.map((row) => <div key={row.label} style={{ padding: "10px 0", borderTop: "1px solid var(--fc-border)" }}><strong style={{ fontSize: 14 }}>{row.label}</strong><p style={{ ...F.sub, margin: "4px 0 0" }}>{row.text}</p></div>)}</div></details>
        {exercises.map((exercise, exerciseIndex) => {
          const template = match.day.exercises.find((item) => item.id === exercise.exerciseId);
          const lastSets = findLastSets(exercise.exerciseId);
          const lastTop = lastSets?.[0];
          const rule = template ? progressionRule(template, lastSets, s.programmeWeek) : "";
          return (
            <section key={`${exercise.exerciseId}-${exerciseIndex}`} style={card}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}><div><h2 style={{ fontWeight: 700, fontSize: 18, margin: 0 }}>{exercise.name}</h2><div style={{ ...F.sub, marginTop: 4 }}>{lastTop ? `Last time: ${lastTop.weightKg}kg x ${lastTop.reps} @ RPE ${lastTop.rpe}` : "First time logged"}</div></div>{template && template.alternatives.length > 0 && <button className="fc-btn-secondary" style={{ minHeight: 44, height: 44, padding: "0 12px", fontSize: 14 }} onClick={() => swapExercise(exerciseIndex)}>Swap</button>}</div>
              {rule && <Chip color="#5802ae" style={{ alignSelf: "flex-start", whiteSpace: "normal" }}>{rule}</Chip>}
              <div style={{ display: "grid", gridTemplateColumns: "32px 1fr 1fr 1fr 48px", gap: 8, alignItems: "center", ...F.ocr, color: "var(--fc-text-muted)" }}><span>Set</span><span>kg</span><span>Reps</span><span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 2 }}>RPE<InfoButton termId="rpe" /></span><span>Done</span></div>
              {exercise.sets.map((set, setIndex) => <div key={setIndex} style={{ display: "grid", gridTemplateColumns: "32px 1fr 1fr 1fr 48px", gap: 8, alignItems: "center" }}><span style={{ ...F.ocr, color: "var(--fc-text-muted)" }}>{setIndex + 1}</span>{([{ field: "weightKg" as const, label: "weight", value: set.weightKg, mode: "decimal" as const }, { field: "reps" as const, label: "reps", value: set.reps, mode: "numeric" as const }, { field: "rpe" as const, label: "RPE", value: set.rpe, mode: "decimal" as const }]).map((input) => <input key={input.field} aria-label={`${exercise.name} set ${setIndex + 1} ${input.label}`} inputMode={input.mode} value={input.value} onChange={(event) => updateSet(exerciseIndex, setIndex, { [input.field]: input.field === "reps" ? parseInt(event.target.value, 10) || 0 : parseFloat(event.target.value) || (input.field === "rpe" ? 8 : 0) })} style={{ height: 44, width: "100%", minWidth: 0, borderRadius: 10, border: "1px solid var(--fc-border-strong)", background: "var(--fc-input-bg)", color: "var(--fc-text)", textAlign: "center", ...F.ocr, fontSize: 14 }} />)}<button aria-label={`Complete ${exercise.name} set ${setIndex + 1}`} aria-pressed={set.done} onClick={() => toggleDone(exerciseIndex, setIndex, template?.restSec ?? 90)} style={{ height: 44, width: 48, borderRadius: 10, border: set.done ? 0 : "1px solid var(--fc-border-strong)", background: set.done ? "#5802ae" : "var(--fc-surface)", color: set.done ? "#ffffff" : "var(--fc-text)", fontWeight: 800, fontSize: 16 }}>✓</button></div>)}
              <button className="fc-btn-secondary" style={{ alignSelf: "flex-start", minHeight: 44, height: 44, fontSize: 14 }} onClick={() => addSet(exerciseIndex)}>+ Add set</button>
            </section>
          );
        })}
        <button className="fc-btn-secondary" onClick={addExtraExercise}>+ Add exercise</button>
        <button className="fc-btn" onClick={finishWorkout}>Finish workout</button>
      </main>
    </div>
  );
}
