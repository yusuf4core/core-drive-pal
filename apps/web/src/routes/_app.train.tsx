import { DiscoveryCollections } from "@/components/fc/DiscoveryCollections";
import { feedbackAdjustment } from "@4core/core/session-feedback";
import { userAge } from "@/lib/fc/store";
import { WhyThisPlan } from "@/components/fc/TrainingPlan";
import type { TailoredPlan } from "@4core/core/training-plan";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { FirstRunTip, InfoButton } from "@/components/fc/Help";
import { MoreHorizontalIcon, PrIcon, ShareIcon, StrengthIcon } from "@/components/fc/icons";
import { Chip, EmptyState, F, PageHeader, SegmentedControl, Sheet, Tag, body, card, grid } from "@/components/fc/ui";
import { TrainTogetherSheet } from "@/components/fc/SocialSheets";
import { StartCardioSheet } from "@/components/fc/StartCardioSheet";
import { Button } from "@/components/ui/button";
import { todayKey } from "@4core/core/data";
import { PROGRAMMES, dayLabelToWeekday, est1RM, getWeekSchedule, programmeById, weekdayNumber } from "@4core/core/programmes";
import { demoCardioForAccount, isCardioDay, workoutRouteForDay } from "@4core/core/cardio-entry";
import { pageHead } from "@4core/core/head";
import { bestLiftLabel, fmtInt, loadLabel, sessionDisplayName } from "@4core/core/simple";
import { isUnder16, useDemo } from "@/lib/fc/store";

export const Route = createFileRoute("/_app/train")({
  head: pageHead("Training", "Your plan, workout history and lift progress without the clutter."),
  component: Train,
});

type Segment = "plan" | "history" | "progress";
const CARDIO_SYNCED = [{ id: "cardio-1", dayLabel: "Wed", title: "Run · 6.2 km · 34 min", source: "Apple Health", load: "moderate" as const }];
const MAIN_LIFTS = [
  { id: "back-squat", label: "Back Squat" },
  { id: "bench-press", label: "Bench Press" },
  { id: "rdl", label: "Romanian Deadlift" },
  { id: "ohp", label: "Overhead Press" },
];

function Train() {
  const nav = useNavigate();
  const s = useDemo();
  const savedSeg = s.tabState["/train"]?.segment as Segment | undefined;
  const [segment, setSegmentState] = useState<Segment>(savedSeg ?? "plan");
  const setSegment = (nextSeg: Segment) => {
    setSegmentState(nextSeg);
    s.setTabState("/train", { segment: nextSeg });
  };
  const [progOpen, setProgOpen] = useState(false);
  const [cardioOpen, setCardioOpen] = useState(false);
  const demoCardio = demoCardioForAccount(s.email);
  const [sessionMenuOpen, setSessionMenuOpen] = useState(false);
  const [trainTogetherOpen, setTrainTogetherOpen] = useState(false);
  const [liftId, setLiftId] = useState("back-squat");
  const prog = programmeById(s.programmeId, s.generatedProgramme);
  const under16 = isUnder16(s.dob);
  const simple = !s.advancedStats;
  const activeTrainTogether = s.social.trainTogether.find((t) => t.status === "active");
  const schedule = getWeekSchedule(prog, s.workoutLog, s.programmeWeek);
  const extraDemoCardio = demoCardio && !schedule.items.some((i) => i.day.id === demoCardio.id) ? demoCardio : null;
  const todayWd = weekdayNumber();
  const weekItems = [
    ...schedule.items,
    ...(extraDemoCardio
      ? [{
          day: extraDemoCardio,
          weekday: dayLabelToWeekday(extraDemoCardio.dayLabel),
          isToday: dayLabelToWeekday(extraDemoCardio.dayLabel) === todayWd,
          isPast: dayLabelToWeekday(extraDemoCardio.dayLabel) < todayWd,
          isFuture: dayLabelToWeekday(extraDemoCardio.dayLabel) > todayWd,
          done: s.workoutLog.some((w) => w.dayId === extraDemoCardio.id && w.week === s.programmeWeek),
        }]
      : []),
  ].sort((a, b) => a.weekday - b.weekday);
  const weekDoneCount = weekItems.filter((i) => i.done).length;
  const tailoredPlan = s.generatedProgramme && "muscleSets" in s.generatedProgramme ? (s.generatedProgramme as TailoredPlan) : null;
  const nextDay = schedule.todaySession ?? schedule.nextSession;
  const isRestToday = !schedule.todaySession;
  const todayDone = Boolean(schedule.todaySession && schedule.items.find((i) => i.day.id === schedule.todaySession?.id)?.done);
  const isDeload = s.programmeWeek % prog.deloadEvery === 0;
  const history = [...s.workoutLog].sort((a, b) => b.date.localeCompare(a.date));
  const sessionTime = s.sessionTimes[nextDay.id] ?? s.usualTrainingTime;
  const nextTitle = sessionDisplayName(nextDay.id, nextDay.title, simple);
  const todayStr = todayKey();
  const activeTweak = s.workoutTweaks[nextDay.id]?.date === todayStr ? s.workoutTweaks[nextDay.id] : null;
  const restLogged = s.restDaysLogged.includes(todayStr);
  const relatedFeedback = (s.sessionFeedback ?? []).filter(f => f.dayId === nextDay.id);
  const lastExercise = [...s.workoutLog].reverse().find(w => w.dayId === nextDay.id)?.exercises[0];
  const feedbackNote = lastExercise && relatedFeedback.length ? feedbackAdjustment(lastExercise, relatedFeedback, userAge(s.dob), s.equipmentOwned).note : null;

  const liftTrend = s.workoutLog.map((workout) => {
    const exercise = workout.exercises.find((e) => e.exerciseId === liftId);
    if (!exercise || exercise.sets.length === 0) return null;
    const best = Math.max(...exercise.sets.map((set) => est1RM(set.weightKg, set.reps)));
    return { label: `W${workout.week}`, date: workout.date, val: best };
  }).filter((item): item is { label: string; date: string; val: number } => item !== null && item.val > 0);

  const weeksMap = new Map<number, number>();
  for (const workout of s.workoutLog) weeksMap.set(workout.week, (weeksMap.get(workout.week) ?? 0) + workout.volumeKg);
  const weeklyVol = [...weeksMap.entries()].sort((a, b) => a[0] - b[0]).map(([week, vol]) => ({ label: `W${week}`, vol }));
  const maxVol = Math.max(...weeklyVol.map((item) => item.vol), 5000);

  const prList = MAIN_LIFTS.map((lift) => {
    let best1rm = 0;
    let bestSet = "";
    for (const workout of s.workoutLog) {
      for (const exercise of workout.exercises) {
        if (exercise.exerciseId !== lift.id) continue;
        for (const set of exercise.sets) {
          const estimate = est1RM(set.weightKg, set.reps);
          if (estimate > best1rm) {
            best1rm = estimate;
            bestSet = `${set.weightKg}kg x ${set.reps}`;
          }
        }
      }
    }
    return { ...lift, best1rm, bestSet };
  }).filter((item) => item.best1rm > 0);
  const selectedLift = MAIN_LIFTS.find((l) => l.id === liftId) ?? MAIN_LIFTS[0]!;
  const liftStalled = liftTrend.length >= 2 && liftTrend[liftTrend.length - 1]!.val <= liftTrend[liftTrend.length - 2]!.val;

  return (
    <div className="fc-page" style={{ background: "var(--fc-bg)" }}>
      <PageHeader title="Training" />
      <SegmentedControl ariaLabel="Training sections" value={segment} onChange={setSegment} options={[{ id: "plan", label: "Plan" }, { id: "history", label: "History" }, { id: "progress", label: "Progress" }]} />
      <div style={body}>
        <div key={segment} className="fc-seg-panel" style={{ maxWidth: 1040, margin: "0 auto" }}>
          {segment === "plan" && (
            <div className="fc-card-grid" style={grid}>
              {isRestToday ? <section className="fc-hero-card" style={{ ...card, gridColumn: "1 / -1" }} aria-label="Rest day card">
                <span style={F.label}>Today · Rest day</span>
                <h2 style={{ ...F.title, fontSize: 28, margin: 0 }}>Time to recover</h2>
                <p style={{ margin: 0 }}>Keep meals steady, drink water and aim for 8 hours of sleep. Try gentle mobility or a light walk if you feel like moving.</p>
                {feedbackNote && <p>{feedbackNote}</p>}
                <p style={F.sub}>Next: {nextTitle}, {({ Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday", Sun: "Sunday" } as Record<string, string>)[nextDay.dayLabel]} {sessionTime}</p>
                <Button className="fc-btn" disabled={restLogged} onClick={() => { s.logRestDay(); toast.success("Rest day logged"); }}>{restLogged ? "Rest day logged" : "Log rest day"}</Button>
                <Button className="fc-btn-secondary" onClick={() => nav({ to: workoutRouteForDay(nextDay), params: { dayId: nextDay.id } })}>Start anyway</Button>
              </section> : <>              <section className="fc-hero-card" style={{ ...card, background: "#000000", color: "#ffffff", gridColumn: "1 / -1" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <span style={{ ...F.bebas, color: "#d8bfff" }}>{todayDone ? "Today · Done" : "Today's session"}</span>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, color: "#d8d8d8" }}>
                      <input
                        aria-label="Session time"
                        type="time"
                        value={sessionTime}
                        onChange={(e) => {
                          s.setSessionTime(nextDay.id, e.target.value);
                          toast.success(`Session time set to ${e.target.value}`);
                        }}
                        style={{ height: 44, borderRadius: "var(--fc-radius-inner)", border: "1px solid rgba(255,255,255,0.24)", background: "#181818", color: "#ffffff", padding: "0 8px", ...F.ocr }}
                      />
                    </label>
                    <Chip color="#d8d8d8">{nextDay.estMinutes} min · {loadLabel(nextDay.load, simple)}</Chip>
                    <button
                      type="button"
                      aria-label="Session options"
                      onClick={() => setSessionMenuOpen(true)}
                      style={{ width: 44, height: 44, minHeight: 44, borderRadius: "var(--fc-radius-pill)", border: "1px solid rgba(255,255,255,0.24)", background: "transparent", color: "#ffffff", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
                    >
                      <MoreHorizontalIcon size={20} color="#ffffff" />
                    </button>
                  </div>
                </div>
                <h2 style={{ ...F.title, fontSize: 32, lineHeight: 1.08, margin: 0 }}>{nextTitle}</h2>
                {feedbackNote && <p>{feedbackNote}</p>}
                {activeTweak && (
                  <div style={{ background: "rgba(155,92,255,0.2)", border: "1px solid #9b5cff", borderRadius: "var(--fc-radius-inner)", padding: "10px 12px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14, color: "#ffffff" }}>Coach tweak: {activeTweak.title}</div>
                      <div style={{ fontSize: 14, color: "#e8e8e8" }}>{activeTweak.detail}</div>
                    </div>
                    <button type="button" onClick={() => s.clearWorkoutTweak(nextDay.id)} style={{ minHeight: 48, padding: "0 10px", borderRadius: "var(--fc-radius-pill)", border: "1px solid rgba(255,255,255,0.35)", background: "transparent", color: "#ffffff", fontSize: 13, fontWeight: 600 }}>Reset</button>
                  </div>
                )}
                <div style={{ display: "flex", flexDirection: "column", gap: 8, ...F.body, color: "#e8e8e8" }}>
                  {nextDay.exercises.slice(0, 3).map((exercise) => <div key={exercise.id} style={{ display: "flex", justifyContent: "space-between", gap: 12 }}><span>{exercise.name}</span><span style={{ ...F.ocr, color: "#d8d8d8", whiteSpace: "nowrap" }}>{exercise.sets} x {exercise.reps}</span></div>)}
                  {nextDay.exercises.length > 3 && <span style={F.subDark}>+ {nextDay.exercises.length - 3} more in session preview</span>}
                </div>
                {!simple && isDeload && <p style={{ ...F.body, fontSize: 14, color: "#d8d8d8", margin: 0 }}>Deload: drop load 20 to 30% and stay crisp.</p>}
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <Button className="fc-btn-light" onClick={() => nav({ to: workoutRouteForDay(nextDay), params: { dayId: nextDay.id } })}>Start</Button>
                </div>
              </section>
</>}
              <section style={{ ...card, gridColumn: "1 / -1", padding: 16, gap: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h2 style={{ ...F.bebas, margin: 0 }}>This week</h2>
                  <span style={{ ...F.ocr, color: "var(--fc-text-muted)" }}>{weekDoneCount} / {weekItems.length} done</span>
                </div>
                {weekItems.map(({ day, done, isToday }) => {
                  const dayTitle = sessionDisplayName(day.id, day.title, simple);
                  const cardio = isCardioDay(day);
                  return (
                    <div key={day.id} style={{ display: "flex", gap: 12, padding: "12px 10px", borderRadius: "var(--fc-radius-inner)", background: isToday ? "var(--fc-accent-soft)" : "var(--fc-surface-2)", alignItems: "center" }}>
                      <span style={{ ...F.bebas, width: 40, color: done || isToday ? "var(--fc-accent-text)" : "var(--fc-text-muted)" }}>{day.dayLabel}</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 16 }}>{dayTitle}{isToday ? " · Today" : ""}</div>
                        <div style={F.sub}>{cardio ? `Outdoor · ${day.estMinutes} min` : `${day.exercises.length} exercises · ${day.estMinutes} min`}</div>
                      </div>
                      {done ? <Chip color="#5802ae">Done</Chip> : <button className="fc-btn-secondary" style={{ minHeight: 44, height: 44, padding: "0 14px", fontSize: 14, border: 0, background: "var(--fc-surface)" }} onClick={() => nav({ to: workoutRouteForDay(day), params: { dayId: day.id } })}>Start</button>}
                    </div>
                  );
                })}
              </section>

              <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", padding: "4px 2px" }}>
                <span style={{ ...F.sub, display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <StrengthIcon size={16} />
                  Week {s.programmeWeek}{!simple && isDeload ? " · Deload" : ""} · {prog.name}
                  {!simple && isDeload && <InfoButton termId="deload" />}
                </span>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <Link to="/library" className="fc-btn-secondary" style={{ minHeight: 44, height: 44, fontSize: 14, padding: "0 14px", border: 0 }}>Library</Link>
                  <button className="fc-btn-secondary" style={{ minHeight: 44, height: 44, fontSize: 14, padding: "0 14px", border: 0 }} onClick={() => setProgOpen(true)}>Switch programme</button>
                </div>
              </div>

              <div className="fc-train-actions" style={{ gridColumn: "1 / -1" }}>
                <Button className="fc-btn-secondary" onClick={() => setCardioOpen(true)}>Start cardio</Button>
                <WhyThisPlan plan={tailoredPlan} />
              </div>

              <div style={{ gridColumn: "1 / -1" }}>
                <FirstRunTip id="tip-train" text="Tap Start to log sets, or check Progress for your best lifts." />
                <DiscoveryCollections kind="exercise" />
              </div>
            </div>
          )}

          {segment === "history" && (
            <div className="fc-card-grid" style={grid}>
              <section style={{ ...card, gridColumn: "1 / -1", padding: 16, gap: 8 }}>
                <h2 style={{ ...F.bebas, margin: "0 0 4px" }}>Past workouts</h2>
                {history.length === 0 ? <EmptyState title="No workouts yet" message="Finish your first session and it will land here." action={<button className="fc-btn" onClick={() => setSegment("plan")}>View plan</button>} /> : history.map((workout) => (
                  <div key={workout.id} style={{ padding: "12px 10px", borderRadius: "var(--fc-radius-inner)", background: "var(--fc-surface-2)", display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 16 }}>{sessionDisplayName(workout.dayId, workout.title, simple)}</div>
                      <div style={F.sub}>{workout.date} · Week {workout.week} · {workout.durationMin} min</div><div className="fc-plan-stack">{workout.exercises.map(e=><Link key={e.exerciseId} to="/exercise/$id" params={{id:e.exerciseId}}>{e.name}</Link>)}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      {!simple && <div style={{ ...F.num, fontSize: 20 }}>{fmtInt(workout.volumeKg)} kg</div>}
                      <div style={F.sub}>{workout.prs.length === 1 ? "1 new PR" : workout.prs.length > 1 ? `${workout.prs.length} new PRs` : "Session logged"}</div>
                      <Link to="/share/$workoutId" params={{ workoutId: workout.id }} className="fc-btn-secondary" style={{ minHeight: 44, height: 44, marginTop: 8, padding: "0 12px", fontSize: 14 }}><ShareIcon size={16} />Share</Link>
                    </div>
                  </div>
                ))}
              </section>
              <section style={{ ...card, gridColumn: "1 / -1" }}>
                <h2 style={{ ...F.bebas, margin: 0 }}>Synced cardio</h2>
                {(s.apps.apple || s.apps.strava) ? CARDIO_SYNCED.map((cardio) => (
                  <div key={cardio.id} style={{ display: "flex", gap: 12, alignItems: "center" }}>
                    <span style={{ ...F.bebas, width: 40, color: "var(--fc-accent-text)" }}>{cardio.dayLabel}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 16 }}>{cardio.title}</div>
                      <div style={F.sub}>Synced via {s.apps.strava ? "Strava" : cardio.source}</div>
                    </div>
                    <Tag>{cardio.load}</Tag>
                  </div>
                )) : <EmptyState title="No synced cardio" message="Connect Apple Health or Strava to bring sessions into your week." action={<button className="fc-btn-secondary" onClick={() => nav({ to: "/profile", search: { view: "apps" } })}>Connect apps</button>} />}
              </section>
            </div>
          )}

          {segment === "progress" && (
            <div className="fc-card-grid" style={grid}>
              <section style={card}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <h2 style={{ ...F.bebas, margin: 0 }}>{bestLiftLabel(simple)}</h2>
                    {!simple && <InfoButton termId="1rm" />}
                  </div>
                  {liftStalled && <Chip color="#b84400">Plateau</Chip>}
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {MAIN_LIFTS.map((lift) => <button key={lift.id} aria-pressed={liftId === lift.id} className="fc-btn-secondary" onClick={() => setLiftId(lift.id)} style={{ minHeight: 44, height: 44, padding: "0 12px", fontSize: 14, background: liftId === lift.id ? "#5802ae" : "var(--fc-surface)", color: liftId === lift.id ? "#ffffff" : "var(--fc-text)", borderColor: liftId === lift.id ? "#5802ae" : "var(--fc-border-strong)" }}>{lift.label.split(" ")[0]}</button>)}
                </div>
                {liftTrend.length === 0 ? <EmptyState title="No lift data yet" message="Log this lift to see your estimated 1RM trend." /> : <div style={{ height: 150, display: "flex", alignItems: "flex-end", gap: 12 }}>{liftTrend.map((point, i) => {
                  const max = Math.max(...liftTrend.map((item) => item.val), 60);
                  return <div key={`${point.date}-${i}`} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, height: "100%", justifyContent: "flex-end" }}><span style={F.ocr}>{point.val}kg</span><div style={{ width: "100%", height: `${Math.max(12, (point.val / max) * 80)}%`, background: i === liftTrend.length - 1 ? "var(--fc-accent-text)" : "var(--fc-bar)", borderRadius: "var(--fc-radius-detail) var(--fc-radius-detail) 0 0" }} /><span style={{ ...F.ocr, color: "var(--fc-text-muted)" }}>{point.label}</span></div>;
                })}</div>}
              </section>

              {!simple && (
                <section style={card}>
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <h2 style={{ ...F.bebas, margin: 0 }}>Weekly volume</h2>
                    <InfoButton termId="volume" />
                  </div>
                  {weeklyVol.length === 0 ? <EmptyState title="No volume yet" message="Your weekly training volume will build here." /> : <div style={{ height: 150, display: "flex", alignItems: "flex-end", gap: 14 }}>{weeklyVol.map((week, i) => <div key={week.label} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, height: "100%", justifyContent: "flex-end" }}><span style={F.ocr}>{(week.vol / 1000).toFixed(1)}t</span><div style={{ width: "100%", height: `${Math.max(12, (week.vol / maxVol) * 80)}%`, background: i === weeklyVol.length - 1 ? "var(--fc-accent-text)" : "var(--fc-bar)", borderRadius: "var(--fc-radius-detail) var(--fc-radius-detail) 0 0" }} /><span style={{ ...F.ocr, color: "var(--fc-text-muted)" }}>{week.label}</span></div>)}</div>}
                </section>
              )}

              <section style={{ ...card, gridColumn: "1 / -1" }}>
                <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <PrIcon size={18} color="var(--fc-accent-text)" />
                  <h2 style={{ ...F.bebas, margin: 0 }}>Personal records</h2>
                  {!simple && <InfoButton termId="pr" />}
                </div>
                {prList.length === 0 ? <EmptyState title="No PRs yet" message="Complete a main lift and your best lifts will appear here." /> : <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 200px), 1fr))", gap: 12 }}>{prList.map((pr) => <div key={pr.id} style={{ background: "var(--fc-surface-2)", borderRadius: "var(--fc-radius-inner)", padding: 16 }}><div style={{ fontWeight: 700, fontSize: 16 }}>{pr.label}</div><div style={{ ...F.num, fontSize: 28, color: "var(--fc-accent-text)", marginTop: 6 }}>{pr.best1rm} kg</div><div style={{ ...F.sub, marginTop: 4 }}>{simple ? `Best set ${pr.bestSet}` : `Est. 1RM · best ${pr.bestSet}`}</div></div>)}</div>}
              </section>
            </div>
          )}
        </div>
      </div>

      <Sheet open={progOpen} onClose={() => setProgOpen(false)} title="Choose programme">
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {PROGRAMMES.map((programme) => (
            <button key={programme.id} aria-pressed={s.programmeId === programme.id} onClick={() => { s.setProgramme(programme.id, programme.id === s.programmeId ? s.programmeWeek : 1); setProgOpen(false); toast.success("Programme updated"); }} style={{ textAlign: "left", padding: 16, borderRadius: "var(--fc-radius-inner)", border: s.programmeId === programme.id ? "2px solid var(--fc-accent-text)" : "1px solid var(--fc-border)", background: s.programmeId === programme.id ? "var(--fc-accent-soft)" : "var(--fc-surface)", color: "var(--fc-text)", display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}><span style={{ fontWeight: 700, fontSize: 16 }}>{programme.name}</span><Tag>{programme.daysPerWeek}d/wk</Tag></div>
              <span style={F.sub}>{programme.summary}</span>
            </button>
          ))}
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <span style={F.bebas}>Current week</span>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button aria-label="Previous week" onClick={() => s.setProgramme(s.programmeId, Math.max(1, s.programmeWeek - 1))} style={{ width: 44, height: 44, borderRadius: "var(--fc-radius-pill)", border: "1px solid var(--fc-border-strong)", background: "var(--fc-surface)", color: "var(--fc-text)", fontSize: 18 }}>-</button>
            <span style={{ ...F.ocr, width: 36, textAlign: "center" }}>W{s.programmeWeek}</span>
            <button aria-label="Next week" onClick={() => s.setProgramme(s.programmeId, Math.min(12, s.programmeWeek + 1))} style={{ width: 44, height: 44, borderRadius: "var(--fc-radius-pill)", border: "1px solid var(--fc-border-strong)", background: "var(--fc-surface)", color: "var(--fc-text)", fontSize: 18 }}>+</button>
          </div>
        </div>
      </Sheet>
      <StartCardioSheet open={cardioOpen} onClose={() => setCardioOpen(false)} />
      <Sheet open={sessionMenuOpen} onClose={() => setSessionMenuOpen(false)} title={nextTitle}>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {!under16 && (
            <button
              type="button"
              className="fc-btn-secondary"
              style={{ border: 0, background: "var(--fc-surface-2)" }}
              onClick={() => { setSessionMenuOpen(false); setTrainTogetherOpen(true); }}
            >
              {activeTrainTogether ? `Training with ${activeTrainTogether.friendName.split(" ")[0]}` : "Train together"}
            </button>
          )}
          <button
            type="button"
            className="fc-btn-secondary"
            style={{ border: 0, background: "var(--fc-surface-2)" }}
            onClick={() => { setSessionMenuOpen(false); void nav({ to: workoutRouteForDay(nextDay), params: { dayId: nextDay.id } }); }}
          >
            Preview exercises
          </button>
        </div>
      </Sheet>
      <TrainTogetherSheet
        open={trainTogetherOpen}
        sessionId={nextDay.id}
        sessionTitle={nextDay.title}
        onClose={() => setTrainTogetherOpen(false)}
      />
    </div>
  );
}
