import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { CloseIcon, WaterGlassIcon, HeartRateIcon, PointsIcon } from "./icons";
import { Sheet } from "./ui";
import { useDemo, useTodayTotals } from "@/lib/fc/store";
import { getWeekSchedule, programmeById } from "@4core/core/programmes";
import { contextSuggestion } from "@4core/core/shortcuts";
import { captureLogChange, undoLogChange } from "@4core/core/log-undo";

export function ContextShortcut() {
  const s = useDemo(), totals = useTodayTotals(), nav = useNavigate();
  const schedule = getWeekSchedule(programmeById(s.programmeId, s.generatedProgramme), s.workoutLog, s.programmeWeek);
  const suggestion = contextSuggestion({ now: new Date(), log: s.log, workouts: s.workoutLog, trainingDay: !!schedule.todaySession, waterMl: totals.waterMl, waterTargetMl: totals.targets.waterMl, dismissed: s.dismissedTips });
  if (!suggestion || s.activeWorkout) return null;
  const dismiss = () => s.dismissTip(suggestion.id);
  const use = () => { dismiss(); if (suggestion.kind === "water") s.addWater(250); else if (suggestion.kind === "breakfast") for (const food of suggestion.foods ?? []) s.logFood({ kind: "food", name: food.name, servingLabel: food.servingLabel, qty: food.qty, nutrients: food.nutrients, meal: "breakfast", source: "recipe" }); else if (suggestion.workout) { const workout = suggestion.workout; if (!workout.cardio) s.saveActiveWorkout({ dayId: workout.dayId, dayTitle: workout.title, date: new Date().toLocaleDateString("en-CA"), startedAt: Date.now(), elapsedSec: 0, focusExerciseIdx: 0, focusSetIdx: 0, exercises: workout.exercises.map(ex => ({ ...ex, sets: ex.sets.map(set => ({ ...set, done: false })) })) }); void nav({ to: workout.cardio ? "/cardio/$dayId" : "/workout/$dayId", params: { dayId: workout.dayId } }); } };
  return <aside className="fc-context-shortcut"><WaterGlassIcon size={24} /><Button variant="ghost" className="fc-context-action" onClick={use}>{suggestion.title}</Button><Button variant="ghost" size="icon" aria-label="Dismiss suggestion" onClick={dismiss}><CloseIcon size={18} /></Button></aside>;
}

export function LogUndoObserver() {
  useEffect(() => useDemo.subscribe((after, before) => {
    if (!before.onboarded || !after.onboarded || before.email !== after.email || after.log.length - before.log.length > 10) return;
    const change = captureLogChange(before, after);
    if (!change || undoing) return;
    const message = before.waterMl !== after.waterMl ? "Water logged" : after.workoutLog.length > before.workoutLog.length ? "Session logged" : after.restDaysLogged.length > before.restDaysLogged.length ? "Rest day logged" : after.log.length > before.log.length ? "Food logged" : "Log deleted";
    queueMicrotask(() => toast(message, { id: "fc-log-undo", duration: 5000, action: { label: "Undo", onClick: () => { undoing = true; const state = useDemo.getState(), restored = undoLogChange(state, change); state.set({ log: restored.log, waterMl: restored.waterMl, workoutLog: restored.workoutLog, restDaysLogged: restored.restDaysLogged, game: restored.game, xp: restored.xp, streakDays: restored.streakDays, streakLastSecuredDate: restored.streakLastSecuredDate }); undoing = false; window.dispatchEvent(new CustomEvent("fc-log-undone", { detail: { session: before.workoutLog !== after.workoutLog } })); } } }));
  }), []);
  return null;
}
let undoing = false;

export function ConnectPrompt({ kind }: { kind: "health" | "points" }) {
  const s = useDemo(), [open, setOpen] = useState(false);
  const key = `connect-prompt-${kind}`;
  useEffect(() => { if (!s.dismissedTips.includes(key) && (kind === "points" || !s.apps.apple)) { setOpen(true); s.dismissTip(key); } }, []);
  return <Sheet open={open} onClose={() => setOpen(false)} title={kind === "health" ? "Connect Apple Health" : "Your points"}>{kind === "health" ? <><HeartRateIcon size={56} /><p>Connect Apple Health to fill this in automatically.</p><p className="fc-muted">Demo connection. Your real health data is not accessed.</p><Button className="fc-btn" onClick={() => { s.set({ apps: { ...s.apps, apple: true } }); setOpen(false); toast.success("Apple Health connected in demo"); }}>Connect</Button></> : <><PointsIcon size={56} /><p>Scan the code inside a 4Core can to earn 10 points. XP is separate and comes from daily habits.</p><Button className="fc-btn" onClick={() => setOpen(false)}>Got it</Button></>}<Button variant="ghost" onClick={() => setOpen(false)}>Not now</Button></Sheet>;
}