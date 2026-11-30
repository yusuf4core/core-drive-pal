import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { FirstRunTip, InfoButton } from "@/components/fc/Help";
import { PrIcon, StrengthIcon } from "@/components/fc/icons";
import { Chip, EmptyState, F, PageHeader, SegmentedControl, Sheet, Tag, body, card, grid } from "@/components/fc/ui";
import { TrainTogetherSheet } from "@/components/fc/SocialSheets";
import { todayKey } from "@/lib/fc/data";
import { PROGRAMMES, est1RM, programmeById } from "@/lib/fc/programmes";
import { pageHead } from "@/lib/fc/head";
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
  const [trainTogetherOpen, setTrainTogetherOpen] = useState(false);
  const [liftId, setLiftId] = useState("back-squat");
  const prog = programmeById(s.programmeId);
  const under16 = isUnder16(s.dob);
  const activeTrainTogether = s.social.trainTogether.find((t) => t.status === "active");
  const doneIds = new Set(s.workoutLog.filter((w) => w.programmeId === prog.id && w.week === s.programmeWeek).map((w) => w.dayId));
  const nextDay = prog.days.find((d) => !doneIds.has(d.id)) ?? prog.days[0]!;
  const isDeload = s.programmeWeek % prog.deloadEvery === 0;
  const history = [...s.workoutLog].sort((a, b) => b.date.localeCompare(a.date));
  const sessionTime = s.sessionTimes[nextDay.id] ?? s.usualTrainingTime;
  const todayStr = todayKey();
  const activeTweak = s.workoutTweaks[nextDay.id]?.date === todayStr ? s.workoutTweaks[nextDay.id] : null;
  const restLogged = s.restDaysLogged.includes(todayStr);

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
          <div style={{ ...F.sub, marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <StrengthIcon size={16} />
              Week {s.programmeWeek}{isDeload ? " · Deload" : ""} · {prog.name}
              {isDeload && <InfoButton termId="deload" />}
            </span>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Link to="/library" className="fc-btn-secondary" style={{ minHeight: 44, height: 44, fontSize: 14, padding: "0 14px" }}>Exercise library</Link>
              <button className="fc-btn-secondary" style={{ minHeight: 44, height: 44, fontSize: 14, padding: "0 14px" }} onClick={() => setProgOpen(true)}>Switch programme</button>
            </div>
          </div>

          <div style={{ marginBottom: 16 }}>
            <FirstRunTip id="tip-train" text="Start today's session to log sets and reps, or switch to Progress to track your estimated maxes." />
          </div>

          {segment === "plan" && (
            <div className="fc-card-grid" style={grid}>
              <section style={{ ...card, background: "#000000", color: "#ffffff", border: "1px solid rgba(255,255,255,0.14)", gridColumn: "1 / -1" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <span style={{ ...F.bebas, color: "#d8bfff" }}>Today's session</span>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, color: "#d8d8d8" }}>
                      <span style={F.bebas}>Time</span>
                      <input
                        aria-label="Session time"
                        type="time"
                        value={sessionTime}
                        onChange={(e) => {
                          s.setSessionTime(nextDay.id, e.target.value);
                          toast.success(`Session time set to ${e.target.value}`);
                        }}
                        style={{ height: 48, borderRadius: 8, border: "1px solid rgba(255,255,255,0.28)", background: "#181818", color: "#ffffff", padding: "0 8px", ...F.ocr }}
                      />
                    </label>
                    <Chip color="#d8d8d8">{nextDay.estMinutes} min · {nextDay.load} load</Chip>
                  </div>
                </div>
                <h2 style={{ ...F.big, fontSize: 40, lineHeight: 0.95, margin: 0 }}>{nextDay.title}</h2>
                {activeTweak && (
                  <div style={{ background: "rgba(155,92,255,0.2)", border: "1px solid #9b5cff", borderRadius: 10, padding: "10px 12px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14, color: "#ffffff" }}>Coach tweak: {activeTweak.title}</div>
                      <div style={{ fontSize: 14, color: "#e8e8e8" }}>{activeTweak.detail}</div>
                    </div>
                    <button type="button" onClick={() => s.clearWorkoutTweak(nextDay.id)} style={{ minHeight: 48, padding: "0 10px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.35)", background: "transparent", color: "#ffffff", fontSize: 13, fontWeight: 600 }}>Reset</button>
                  </div>
                )}
                <div style={{ display: "flex", flexDirection: "column", gap: 8, ...F.body, color: "#e8e8e8" }}>
                  {nextDay.exercises.slice(0, 3).map((exercise) => <div key={exercise.id} style={{ display: "flex", justifyContent: "space-between", gap: 12 }}><span>{exercise.name}</span><span style={{ ...F.ocr, color: "#d8d8d8", whiteSpace: "nowrap" }}>{exercise.sets} x {exercise.reps}</span></div>)}
                  {nextDay.exercises.length > 3 && <span style={F.subDark}>+ {nextDay.exercises.length - 3} more in session preview</span>}
                </div>
                <p style={{ ...F.body, fontSize: 14, color: "#d8d8d8", margin: 0 }}>{isDeload ? "Deload: drop load 20 to 30% and stay crisp." : "Readiness and your fuelling plan are in the session preview."}</p>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  {!s.isTrainingDay && <button className="fc-btn-light" disabled={restLogged} onClick={() => { s.logRestDay(); toast.success("Rest day logged"); }}>{restLogged ? "Rest day logged" : "Log rest day"}</button>}
                  <button className="fc-btn-light" onClick={() => nav({ to: "/workout/$dayId", params: { dayId: nextDay.id } })}>Start session</button>
                  {!under16 && (
                    <button
                      type="button"
                      onClick={() => setTrainTogetherOpen(true)}
                      style={{ minHeight: 52, padding: "0 18px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.34)", background: "transparent", color: "#ffffff", fontFamily: "var(--fc-font-body)", fontWeight: 700, fontSize: 16 }}
                    >
                      {activeTrainTogether ? `With ${activeTrainTogether.friendName.split(" ")[0]}` : "Train together"}
                    </button>
                  )}
                  <Link
                    to="/coach"
                    search={{ q: `Fuel me for ${nextDay.title} at ${sessionTime} and tell me how to pace it.` }}
                    style={{ minHeight: 52, padding: "0 18px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.34)", background: "transparent", color: "#ffffff", fontFamily: "var(--fc-font-body)", fontWeight: 700, fontSize: 16, display: "inline-flex", alignItems: "center", textDecoration: "none" }}
                  >
                    Ask coach
                  </Link>
                </div>
              </section>

              <section style={{ ...card, gridColumn: "1 / -1", padding: 16, gap: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: 12 }}>
                  <h2 style={{ ...F.bebas, margin: 0 }}>This week</h2>
                  <span style={{ ...F.ocr, color: "var(--fc-text-muted)" }}>{doneIds.size} / {prog.days.length} done</span>
                </div>
                {prog.days.map((day) => {
                  const done = doneIds.has(day.id);
                  return (
                    <div key={day.id} style={{ display: "flex", gap: 12, padding: "16px 0", borderTop: "1px solid var(--fc-border)", alignItems: "center" }}>
                      <span style={{ ...F.bebas, width: 40, color: done ? "var(--fc-accent-text)" : "var(--fc-text-muted)" }}>{day.dayLabel}</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 16 }}>{day.title}</div>
                        <div style={F.sub}>{day.exercises.length} exercises · {day.estMinutes} min</div>
                      </div>
                      {done ? <Chip color="#5802ae">Done</Chip> : <button className="fc-btn-secondary" style={{ minHeight: 44, height: 44, padding: "0 14px", fontSize: 14 }} onClick={() => nav({ to: "/workout/$dayId", params: { dayId: day.id } })}>Start</button>}
                    </div>
                  );
                })}
              </section>
            </div>
          )}

          {segment === "history" && (
            <div className="fc-card-grid" style={grid}>
              <section style={{ ...card, gridColumn: "1 / -1", padding: 16, gap: 0 }}>
                <h2 style={{ ...F.bebas, margin: "0 0 12px" }}>Past workouts</h2>
                {history.length === 0 ? <EmptyState title="No workouts yet" message="Finish your first session and it will land here." action={<button className="fc-btn" onClick={() => setSegment("plan")}>View plan</button>} /> : history.map((workout) => (
                  <div key={workout.id} style={{ padding: "16px 0", borderTop: "1px solid var(--fc-border)", display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 16 }}>{workout.title}</div>
                      <div style={F.sub}>{workout.date} · Week {workout.week} · {workout.durationMin} min</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ ...F.num, fontSize: 20 }}>{workout.volumeKg.toLocaleString()} kg</div>
                      <div style={F.sub}>{workout.prs.length > 0 ? `${workout.prs.length} new PRs` : "Session logged"}</div>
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
                    <h2 style={{ ...F.bebas, margin: 0 }}>Estimated 1RM</h2>
                    <InfoButton termId="1rm" />
                  </div>
                  {liftStalled && <Chip color="#b84400">Plateau</Chip>}
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {MAIN_LIFTS.map((lift) => <button key={lift.id} aria-pressed={liftId === lift.id} className="fc-btn-secondary" onClick={() => setLiftId(lift.id)} style={{ minHeight: 44, height: 44, padding: "0 12px", fontSize: 14, background: liftId === lift.id ? "#5802ae" : "var(--fc-surface)", color: liftId === lift.id ? "#ffffff" : "var(--fc-text)", borderColor: liftId === lift.id ? "#5802ae" : "var(--fc-border-strong)" }}>{lift.label.split(" ")[0]}</button>)}
                </div>
                {liftTrend.length === 0 ? <EmptyState title="No lift data yet" message="Log this lift to see your estimated 1RM trend." /> : <div style={{ height: 150, display: "flex", alignItems: "flex-end", gap: 12 }}>{liftTrend.map((point, i) => {
                  const max = Math.max(...liftTrend.map((item) => item.val), 60);
                  return <div key={`${point.date}-${i}`} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, height: "100%", justifyContent: "flex-end" }}><span style={F.ocr}>{point.val}kg</span><div style={{ width: "100%", height: `${Math.max(12, (point.val / max) * 80)}%`, background: i === liftTrend.length - 1 ? "var(--fc-accent-text)" : "var(--fc-bar)", borderRadius: "3px 3px 0 0" }} /><span style={{ ...F.ocr, color: "var(--fc-text-muted)" }}>{point.label}</span></div>;
                })}</div>}
                {liftTrend.length > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", borderTop: "1px solid var(--fc-border)", paddingTop: 12 }}>
                    <span style={F.sub}>{liftStalled ? `${selectedLift.label} has stalled.` : `Want to push ${selectedLift.label}?`}</span>
                    <Link
                      to="/coach"
                      search={{ q: `My ${selectedLift.label} is sitting around ${liftTrend[liftTrend.length - 1]!.val}kg est 1RM. What should I tweak next session?` }}
                      className="fc-btn-secondary"
                      style={{ minHeight: 44, height: 44, padding: "0 14px", fontSize: 14 }}
                    >
                      Ask coach
                    </Link>
                  </div>
                )}
              </section>

              <section style={card}>
                <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                  <h2 style={{ ...F.bebas, margin: 0 }}>Weekly volume</h2>
                  <InfoButton termId="volume" />
                </div>
                {weeklyVol.length === 0 ? <EmptyState title="No volume yet" message="Your weekly training volume will build here." /> : <div style={{ height: 150, display: "flex", alignItems: "flex-end", gap: 14 }}>{weeklyVol.map((week, i) => <div key={week.label} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, height: "100%", justifyContent: "flex-end" }}><span style={F.ocr}>{(week.vol / 1000).toFixed(1)}t</span><div style={{ width: "100%", height: `${Math.max(12, (week.vol / maxVol) * 80)}%`, background: i === weeklyVol.length - 1 ? "var(--fc-accent-text)" : "var(--fc-bar)", borderRadius: "3px 3px 0 0" }} /><span style={{ ...F.ocr, color: "var(--fc-text-muted)" }}>{week.label}</span></div>)}</div>}
              </section>

              <section style={{ ...card, gridColumn: "1 / -1" }}>
                <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <PrIcon size={18} color="var(--fc-accent-text)" />
                  <h2 style={{ ...F.bebas, margin: 0 }}>Personal records</h2>
                  <InfoButton termId="pr" />
                </div>
                {prList.length === 0 ? <EmptyState title="No PRs yet" message="Complete a main lift and your best estimates will appear here." /> : <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 200px), 1fr))", gap: 12 }}>{prList.map((pr) => <div key={pr.id} style={{ border: "1px solid var(--fc-border)", borderRadius: 12, padding: 16 }}><div style={{ fontWeight: 700, fontSize: 16 }}>{pr.label}</div><div style={{ ...F.num, fontSize: 28, color: "var(--fc-accent-text)", marginTop: 6 }}>{pr.best1rm} kg</div><div style={{ ...F.sub, marginTop: 4 }}>Est. 1RM · best {pr.bestSet}</div></div>)}</div>}
              </section>
            </div>
          )}
        </div>
      </div>

      <Sheet open={progOpen} onClose={() => setProgOpen(false)} title="Choose programme">
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {PROGRAMMES.map((programme) => (
            <button key={programme.id} aria-pressed={s.programmeId === programme.id} onClick={() => { s.setProgramme(programme.id, programme.id === s.programmeId ? s.programmeWeek : 1); setProgOpen(false); toast.success("Programme updated"); }} style={{ textAlign: "left", padding: 16, borderRadius: 12, border: s.programmeId === programme.id ? "2px solid var(--fc-accent-text)" : "1px solid var(--fc-border)", background: s.programmeId === programme.id ? "var(--fc-accent-soft)" : "var(--fc-surface)", color: "var(--fc-text)", display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}><span style={{ fontWeight: 700, fontSize: 16 }}>{programme.name}</span><Tag>{programme.daysPerWeek}d/wk</Tag></div>
              <span style={F.sub}>{programme.summary}</span>
            </button>
          ))}
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <span style={F.bebas}>Current week</span>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button aria-label="Previous week" onClick={() => s.setProgramme(s.programmeId, Math.max(1, s.programmeWeek - 1))} style={{ width: 44, height: 44, borderRadius: 10, border: "1px solid var(--fc-border-strong)", background: "var(--fc-surface)", color: "var(--fc-text)", fontSize: 18 }}>-</button>
            <span style={{ ...F.ocr, width: 36, textAlign: "center" }}>W{s.programmeWeek}</span>
            <button aria-label="Next week" onClick={() => s.setProgramme(s.programmeId, Math.min(12, s.programmeWeek + 1))} style={{ width: 44, height: 44, borderRadius: 10, border: "1px solid var(--fc-border-strong)", background: "var(--fc-surface)", color: "var(--fc-text)", fontSize: 18 }}>+</button>
          </div>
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
