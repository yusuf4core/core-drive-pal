import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "./ui";
import { useDemo } from "@/lib/fc/store";
import type { WorkoutEntry } from "@4core/core/programmes";
import { canonicalExerciseId } from "@4core/core/exercises";
import { makeSessionFeedback, recommendationDay, type SessionFeeling } from "@4core/core/session-feedback";
import { todayKey } from "@4core/core/data";

export function SessionFeedbackCard({ workout }: { workout: WorkoutEntry | null }) {
  const s = useDemo();
  const [pain, setPain] = useState(false);
  const [painId, setPainId] = useState("");
  if (!workout) return null;
  const existing = s.sessionFeedback?.find(f => f.workoutId === workout.id);
  const save = (feeling: SessionFeeling) => s.set({ sessionFeedback: [...(s.sessionFeedback ?? []).filter(f => f.workoutId !== workout.id), makeSessionFeedback(workout, feeling, pain ? painId || canonicalExerciseId(workout.exercises[0]?.exerciseId ?? "", workout.exercises[0]?.name ?? "") : undefined)] });
  return <section className="fc-feedback-card" aria-label="Session feedback"><h2>How did that feel?</h2>{existing ? <p>Thanks. Your next session will reflect that.</p> : <><div className="fc-choice-row"><Button className="fc-btn-secondary" onClick={() => save("easy")}>Too easy</Button><Button className="fc-btn-secondary" onClick={() => save("right")}>Just right</Button><Button className="fc-btn-secondary" onClick={() => save("hard")}>Too hard</Button></div><Button className="fc-btn-secondary" aria-pressed={pain} onClick={() => setPain(!pain)}>Any pain?</Button>{pain && <><p>Stop anything that hurts. Pick the exercise and try a gentler swap.</p>{workout.exercises.length > 0 && <select className="fc-field" aria-label="Painful exercise" value={painId} onChange={e => setPainId(e.target.value)}><option value="">Choose an exercise</option>{workout.exercises.map(ex => <option key={ex.exerciseId} value={canonicalExerciseId(ex.exerciseId, ex.name)}>{ex.name}</option>)}</select>}<p className="fc-muted">If pain persists, ask a qualified professional.</p></>}</>}</section>;
}

export function RecommendationQuestion({ day, onDone }: { day: 7 | 30; onDone: () => void }) {
  const s = useDemo();
  const [score, setScore] = useState<number | null>(null), [comment, setComment] = useState("");
  return <div className="fc-feedback-stack"><h3>How likely are you to recommend 4Core to a friend?</h3><div className="fc-score-grid" role="group" aria-label="Recommendation score">{Array.from({ length: 11 }, (_, n) => <Button key={n} className={score === n ? "fc-btn" : "fc-btn-secondary"} aria-pressed={score === n} onClick={() => setScore(n)}>{n}</Button>)}</div><p className="fc-muted">0, not likely · 10, very likely</p><label>What's one thing we could do better?<textarea className="fc-field" rows={3} maxLength={500} value={comment} onChange={e => setComment(e.target.value)} /></label><Button className="fc-btn" disabled={score === null} onClick={() => { if (score === null) return; s.set({ feedbackList: [...(s.feedbackList ?? []), { id: `recommend-${Date.now()}`, kind: "recommendation", day, score, comment: comment.trim(), date: todayKey() }], answeredCheckins: [...(s.answeredCheckins ?? []), day] }); onDone(); }}>Send feedback</Button><Button variant="ghost" onClick={() => { s.set({ answeredCheckins: [...(s.answeredCheckins ?? []), day] }); onDone(); }}>Not now</Button></div>;
}

export function FeedbackCheckins() {
  const s = useDemo();
  const [question, setQuestion] = useState<7 | 30 | null>(null), [food, setFood] = useState<string | null>(null);
  const lastLog = useRef(s.log), lastWater = useRef(s.waterMl), lastWorkouts = useRef(s.workoutLog);
  useEffect(() => {
    const added = s.log.find(l => !lastLog.current.some(old => old.id === l.id));
    const changed = !!added || s.waterMl !== lastWater.current || s.workoutLog !== lastWorkouts.current;
    lastLog.current = s.log; lastWater.current = s.waterMl; lastWorkouts.current = s.workoutLog;
    if (!changed || !s.onboarded || s.activeWorkout) return;
    const day = recommendationDay(s.startedDate ?? Object.keys(s.game.streakCalendar).sort()[0] ?? todayKey(), s.answeredCheckins ?? []);
    const timer = window.setTimeout(() => { if (day) setQuestion(day); else if (added && ["photo", "barcode"].includes(added.source) && s.log.filter(l => ["photo", "barcode"].includes(l.source)).length % 3 === 1) setFood(added.name); }, 600);
    return () => window.clearTimeout(timer);
  }, [s.log, s.waterMl, s.workoutLog]);
  return <><Sheet open={question !== null} title="A quick check-in" onClose={() => setQuestion(null)}>{question && <RecommendationQuestion day={question} onDone={() => setQuestion(null)} />}</Sheet><Sheet open={food !== null} title="Was this right?" onClose={() => setFood(null)}><p>{food}</p><div className="fc-choice-row">{[true, false].map(correct => <Button key={String(correct)} className="fc-btn-secondary" onClick={() => { s.set({ feedbackList: [...(s.feedbackList ?? []), { id: `food-${Date.now()}`, kind: "food", date: todayKey(), comment: "", correct, foodName: food ?? "" }] }); setFood(null); }}>{correct ? "Yes, spot on" : "Not quite"}</Button>)}</div></Sheet></>;
}

export function AdminFeedbackPanel() {
  const s = useDemo(), [demoDay, setDemoDay] = useState<7 | 30 | null>(null);
  return <div className="fc-feedback-stack"><h2>Feedback</h2><p className="fc-muted">On this device only.</p><div className="fc-choice-row"><Button className="fc-btn-secondary" onClick={() => setDemoDay(7)}>Day 7 check-in</Button><Button className="fc-btn-secondary" onClick={() => setDemoDay(30)}>Day 30 check-in</Button></div><div className="fc-grouped-list">{(s.feedbackList ?? []).length === 0 ? <p>No feedback yet.</p> : [...(s.feedbackList ?? [])].reverse().map(f => <article className="fc-grouped-row" key={f.id}><div><strong>{f.kind === "recommendation" ? `Day ${f.day} · ${f.score} of 10` : `${f.foodName} · ${f.correct ? "Correct" : "Needs work"}`}</strong><p>{f.comment || "No extra comment"}</p><small>{f.date}</small></div></article>)}</div><Sheet open={demoDay !== null} title="A quick check-in" onClose={() => setDemoDay(null)}>{demoDay && <RecommendationQuestion day={demoDay} onDone={() => setDemoDay(null)} />}</Sheet></div>;
}