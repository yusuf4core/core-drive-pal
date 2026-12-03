import { PostWorkoutSheet } from "@/components/fc/WorkoutFeed";
import { Button } from "@/components/ui/button";
import { ConnectPrompt } from "@/components/fc/SmartShortcuts";
import { SessionFeedbackCard } from "@/components/fc/SessionFeedback";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import "../designs/4core-styles.css";
import { FourSplash } from "@/components/fc/Brand";
import { CardioRouteMap } from "@/components/fc/CardioRouteMap";
import { ConfettiBurst } from "@/components/fc/Feedback";
import { HexRing } from "@/components/fc/HexCores";
import { AppleHealthIcon, BackIcon, CheckIcon, PauseIcon, PlayIcon, ShareIcon, StopIcon, TimerIcon } from "@/components/fc/icons";
import { F } from "@/components/fc/ui";
import { todayKey } from "@4core/core/data";
import { pageHead } from "@4core/core/head";
import { dayById } from "@4core/core/programmes";
import { quickCardioPlan } from "@4core/core/cardio-entry";
import { fmtInt, sessionDisplayName } from "@4core/core/simple";
import { useDemo, useHydrated } from "@/lib/fc/store";
import {
  buildCardioSummary,
  cardioPlanForDay,
  cardioPrs,
  formatDuration,
  formatPace,
  intervalState,
  paceSecondsPerKm,
  pauseSessionTimer,
  resumeSessionTimer,
  simulatedDistanceKm,
  simulateLiveCardio,
  speedKmh,
  startSessionTimer,
  timerElapsedSeconds,
  type SessionTimer,
} from "@4core/core/tracking";

export const Route = createFileRoute("/cardio/$dayId")({
  head: pageHead("Cardio", "Track time, distance, pace, heart rate and your outdoor route."),
  component: CardioTracker,
});

const IDLE_TIMER: SessionTimer = { running: false, startedAtMs: null, accumulatedMs: 0 };
const ZONE_COLOURS = ["#4cc3ff", "#3dd6b5", "#ff9f43", "#f26b1d", "#eb0448"];

function CardioTracker() {
  const { dayId } = Route.useParams();
  const nav = useNavigate();
  const hydrated = useHydrated();
  const s = useDemo();
  const match = dayById(dayId, s.generatedProgramme);
  const quickPlan = quickCardioPlan(dayId);
  const plan = quickPlan ?? (match ? cardioPlanForDay(match.day) : null);
  const appleConnected = Boolean(quickPlan) || s.apps.apple;
  const [timer, setTimer] = useState<SessionTimer>(IDLE_TIMER);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [postOpen, setPostOpen] = useState(false);
  const [finished, setFinished] = useState<{ id: string; summary: ReturnType<typeof buildCardioSummary>; prs: string[]; performanceBefore: number } | null>(null);
  const started = timer.running || timer.accumulatedMs > 0;
  const elapsedSec = timerElapsedSeconds(timer, nowMs);
  const distanceKm = plan ? Math.min(plan.targetDistanceKm, simulatedDistanceKm(elapsedSec, plan.targetDistanceKm)) : 0;
  const live = simulateLiveCardio(elapsedSec, distanceKm, appleConnected);
  const intervals = plan ? intervalState(plan, elapsedSec) : null;
  const displayTitle = quickPlan?.title ?? (match ? sessionDisplayName(match.day.id, match.day.title, !s.advancedStats) : "Cardio");

  useEffect(() => {
    if (!timer.running) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [timer.running]);

  useEffect(() => { const undo = () => setFinished(null); window.addEventListener("fc-log-undone", undo); return () => window.removeEventListener("fc-log-undone", undo); }, []);

  if (!hydrated) return <FourSplash />;
  if (!plan) {
    return (
      <div className="fourcore-design" style={{ padding: 32, background: "var(--fc-bg)", color: "var(--fc-text)" }}>
        <h1 style={F.title}>Session not found.</h1>
        <button className="fc-btn" onClick={() => void nav({ to: "/train" })}>Back to Training</button>
      </div>
    );
  }

  const startPause = () => {
    setNowMs(Date.now());
    setTimer((current) => current.running ? pauseSessionTimer(current, Date.now()) : resumeSessionTimer(current, Date.now()));
    if (!started) toast.success("Cardio started");
  };

  const demoAddKm = () => {
    const secondsPerKm = plan.targetDistanceKm >= 15 ? 240 : 300;
    const currentElapsed = timerElapsedSeconds(timer, Date.now());
    const added = Math.min(secondsPerKm, Math.max(0, plan.targetDistanceKm * secondsPerKm - currentElapsed));
    setTimer((current) => ({ ...current, accumulatedMs: current.accumulatedMs + added * 1000 }));
    setNowMs(Date.now());
    toast.success("Demo: moved forward by 1 km");
  };

  const finish = () => {
    if (elapsedSec < 1) {
      toast.error("Start the timer before finishing");
      return;
    }
    const paused = pauseSessionTimer(timer, Date.now());
    setTimer(paused);
    const finalSeconds = timerElapsedSeconds(paused, Date.now());
    const summary = buildCardioSummary({ plan, durationSec: finalSeconds, distanceKm, appleConnected });
    const prs = cardioPrs(s.workoutLog, summary);
    const performanceBefore = s.workoutLog.some((workout) => workout.date === todayKey()) ? 100 : 0;
    s.logWorkout({
      date: todayKey(),
      week: s.programmeWeek,
      programmeId: match?.programme.id ?? s.programmeId,
      dayId,
      title: plan.title,
      durationMin: Math.max(1, Math.round(finalSeconds / 60)),
      volumeKg: 0,
      prs,
      exercises: [],
      cardio: summary,
    });
    const id = useDemo.getState().workoutLog[useDemo.getState().workoutLog.length - 1]?.id ?? "demo-jake-run";
    setFinished({ id, summary, prs, performanceBefore });
  };


  if (finished) {
    const { summary } = finished;
    return (
      <div className="fourcore-design" style={{ minHeight: "100dvh", background: "var(--fc-bg)", color: "var(--fc-text)", paddingBottom: 32 }}>
        <ConfettiBurst triggerKey={finished.id} size={finished.prs.length > 0 ? "big" : "small"} />
        <main className="fc-page" style={{ maxWidth: 560, margin: "0 auto", padding: "max(24px, env(safe-area-inset-top)) 16px 32px", display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <HexRing core="performance" percent={100} size={64} closed />
            <div><div style={{ ...F.label, color: "var(--fc-accent-text)" }}>Performance core closed</div><div style={F.sub}>{finished.performanceBefore}% to 100%</div></div>
          </div>
          <div>
            <span style={{ ...F.label, color: "var(--fc-accent-text)" }}>Session complete</span>
            <h1 style={{ ...F.title, fontSize: 38, margin: "6px 0" }}>{displayTitle} done.</h1>
            <p style={{ ...F.sub, margin: 0 }}>{summary.source === "Apple Health" ? "Apple Health metrics included." : "Manual session metrics."}</p>
          </div>
          <section style={{ background: "var(--fc-surface)", borderRadius: "var(--fc-radius-card)", padding: 16, display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 16 }}>
            <Metric label="Distance" value={`${summary.distanceKm.toFixed(2)} km`} />
            <Metric label="Time" value={formatDuration(summary.durationSec)} />
            <Metric label="Average pace" value={formatPace(summary.avgPaceSecKm)} />
            <Metric label="Calories" value={`${fmtInt(summary.calories)} kcal`} />
            <Metric label="Average heart rate" value={summary.avgHr ? `${summary.avgHr} bpm` : "Not connected"} />
            <Metric label="Max heart rate" value={summary.maxHr ? `${summary.maxHr} bpm` : "Not connected"} />
            <Metric label="Steps" value={fmtInt(summary.steps)} />
            <Metric label="Performance" value="100% closed" />
          </section>
          <section style={{ background: "var(--fc-surface)", borderRadius: "var(--fc-radius-card)", padding: 16 }}>
            <h2 style={{ ...F.title, fontSize: 20, margin: "0 0 12px" }}>Heart rate zones</h2>
            <div style={{ display: "flex", height: 16, borderRadius: "var(--fc-radius-pill)", overflow: "hidden", gap: 2 }} aria-label="Heart rate zone minutes">
              {summary.heartRateZones.map((minutes, idx) => <span key={idx} style={{ flex: Math.max(1, minutes), background: ZONE_COLOURS[idx] }} title={`Zone ${idx + 1}: ${minutes} min`} />)}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginTop: 10, ...F.sub, fontSize: 13 }}>
              {summary.heartRateZones.map((minutes, idx) => <span key={idx}>Z{idx + 1} {minutes}m</span>)}
            </div>
          </section>
          <section style={{ background: "var(--fc-surface)", borderRadius: "var(--fc-radius-card)", padding: 16 }}>
            <h2 style={{ ...F.title, fontSize: 20, margin: "0 0 12px" }}>Splits per km</h2>
            {summary.splits.length === 0 ? <p style={{ ...F.sub, margin: 0 }}>Splits appear after your first full kilometre.</p> : summary.splits.map((split) => (
              <div key={split.km} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", ...F.data, fontSize: 14 }}><span>{split.km} km</span><strong>{formatDuration(split.timeSec)} · {formatPace(split.paceSecKm)}</strong></div>
            ))}
          </section>
          {finished.prs.length > 0 && <section style={{ background: "var(--fc-accent-soft)", borderRadius: "var(--fc-radius-card)", padding: 16 }}><span style={{ ...F.label, color: "var(--fc-accent-text)" }}>New personal bests</span>{finished.prs.map((pr) => <div key={pr} style={{ fontWeight: 700, marginTop: 8 }}>{pr}</div>)}</section>}
          <ConnectPrompt kind="health" />
          <SessionFeedbackCard workout={s.workoutLog.find(w => w.id === finished.id) ?? null} />
          <PostWorkoutSheet workout={s.workoutLog.find(w=>w.id===finished.id)??null} open={postOpen} onClose={()=>setPostOpen(false)}/>
          <Button className="fc-btn" onClick={()=>setPostOpen(true)}>Post to feed</Button>
          <button className="fc-btn" onClick={() => void nav({ to: "/share/$workoutId", params: { workoutId: finished.id } })}><ShareIcon size={20} />Share workout</button>
          <button className="fc-btn-secondary" onClick={() => void nav({ to: "/train" })}>Back to Training</button>
        </main>
      </div>
    );
  }

  return (
    <div className="fourcore-design" style={{ minHeight: "100dvh", background: "var(--fc-bg)", color: "var(--fc-text)", paddingBottom: 32 }}>
      <header style={{ background: "#000000", color: "#ffffff", padding: "8px 12px", paddingTop: "max(8px, env(safe-area-inset-top))" }}>
        <div style={{ maxWidth: 560, margin: "0 auto", display: "flex", alignItems: "center", gap: 8 }}>
          <button aria-label="Back to Training" onClick={() => void nav({ to: "/train" })} style={{ width: 44, height: 44, border: 0, borderRadius: "var(--fc-radius-pill)", background: "transparent", color: "#ffffff" }}><BackIcon size={22} color="#ffffff" /></button>
          <div><h1 style={{ ...F.title, fontSize: 22, margin: 0 }}>{displayTitle}</h1><div style={{ ...F.subDark, fontSize: 13 }}>{plan.targetDistanceKm} km target{plan.trackingType === "intervals" ? ` · ${plan.rounds} rounds` : ""}</div></div>
        </div>
      </header>
      <main className="fc-page" style={{ maxWidth: 560, margin: "0 auto", padding: 16, display: "flex", flexDirection: "column", gap: 16 }}>
        <section style={{ background: "var(--fc-surface)", borderRadius: "var(--fc-radius-card)", padding: 20, textAlign: "center" }}>
          <span style={{ ...F.label, color: timer.running ? "var(--fc-accent-text)" : "var(--fc-text-muted)" }}>{timer.running ? "Session running" : started ? "Paused" : "Ready"}</span>
          <div style={{ ...F.hero, fontSize: "clamp(64px, 19vw, 88px)", margin: "10px 0", fontVariantNumeric: "tabular-nums" }} aria-live="off">{formatDuration(elapsedSec)}</div>
          {intervals && plan.trackingType === "intervals" && (
            <div style={{ background: "var(--fc-accent-soft)", borderRadius: "var(--fc-radius-inner)", padding: 12, marginBottom: 16 }}>
              <strong style={{ fontSize: 18 }}>Round {intervals.round} of {plan.rounds} · {intervals.phase === "done" ? "Complete" : intervals.phase === "work" ? "Work" : "Rest"}</strong>
              <div style={{ ...F.num, fontSize: 28, marginTop: 4 }}>{intervals.phase === "done" ? "Done" : formatDuration(intervals.remainingSec)}</div>
            </div>
          )}
          <div style={{ display: "grid", gridTemplateColumns: timer.running ? "1fr auto" : "1fr", gap: 10, alignItems: "center" }}>
            <button className="fc-btn" style={{ minHeight: 64, fontSize: 20 }} onClick={startPause}>
              {timer.running ? <PauseIcon size={24} /> : <PlayIcon size={24} />}{timer.running ? "Pause" : started ? "Resume" : "Start"}
            </button>
            {started && <button className="fc-btn-secondary" aria-label="Finish cardio session" style={{ minHeight: 64, padding: "0 18px" }} onClick={finish}><StopIcon size={20} /><span>Finish</span></button>}
          </div>
          {started && <button className="fc-btn-secondary" style={{ marginTop: 10, border: 0, background: "transparent", minHeight: 44, fontSize: 14 }} onClick={demoAddKm}>Demo: add 1 km</button>}
        </section>

        <section style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 10 }}>
          <LiveMetric label="Distance" value={distanceKm.toFixed(2)} unit="km" />
          <LiveMetric label="Pace" value={formatPace(paceSecondsPerKm(elapsedSec, distanceKm)).replace(" /km", "")} unit={`${speedKmh(elapsedSec, distanceKm)} km/h`} />
          <LiveMetric label="Heart rate" value={live.heartRate ? String(live.heartRate) : "--"} unit="bpm" />
          <LiveMetric label="Steps" value={fmtInt(live.steps)} unit={`${fmtInt(live.calories)} kcal`} />
        </section>

        <section style={{ background: "var(--fc-surface)", borderRadius: "var(--fc-radius-card)", padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <AppleHealthIcon size={30} color="#eb0448" />
            <div style={{ flex: 1 }}><strong style={{ fontSize: 16 }}>Apple Health</strong><div style={F.sub}>{appleConnected ? "Simulated live heart rate and steps" : "Connect for simulated live heart rate and steps"}</div></div>
            {!appleConnected && <button className="fc-btn-secondary" style={{ minHeight: 44, height: 44, padding: "0 12px", fontSize: 14 }} onClick={() => { s.set({ apps: { ...s.apps, apple: true } }); toast.success("Apple Health connected"); }}>Connect</button>}
          </div>
          {appleConnected && <span style={{ ...F.label, color: "var(--fc-accent-text)", display: "inline-flex", alignItems: "center", gap: 6 }}><CheckIcon size={16} />Connected on this iPhone demo</span>}
        </section>

        {plan.outdoor && <section style={{ display: "flex", flexDirection: "column", gap: 8 }}><div style={{ display: "flex", alignItems: "center", gap: 8 }}><TimerIcon size={18} color="var(--fc-accent-text)" /><h2 style={{ ...F.title, fontSize: 20, margin: 0 }}>Your route</h2></div><CardioRouteMap progress={distanceKm / plan.targetDistanceKm} /></section>}
      </main>
    </div>
  );
}

function LiveMetric({ label, value, unit }: { label: string; value: string; unit: string }) {
  return <div style={{ background: "var(--fc-surface)", borderRadius: "var(--fc-radius-card)", padding: 14 }}><span style={F.sub}>{label}</span><div style={{ ...F.num, fontSize: 28, marginTop: 4 }}>{value}</div><div style={{ ...F.sub, fontSize: 13 }}>{unit}</div></div>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div><span style={F.sub}>{label}</span><div style={{ ...F.num, fontSize: 22, marginTop: 4 }}>{value}</div></div>;
}
