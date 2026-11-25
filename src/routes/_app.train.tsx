import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AppsList } from "@/components/fc/Apps";
import { Chip, F, PageHeader, Sheet, Tag, Toggle, body, card, grid } from "@/components/fc/ui";
import {
  PROGRAMMES,
  buildFuellingPlan,
  computeReadiness,
  est1RM,
  programmeById,
} from "@/lib/fc/programmes";
import { pageHead } from "@/lib/fc/head";
import { isUnder16, useCaffeine, useDemo } from "@/lib/fc/store";

export const Route = createFileRoute("/_app/train")({
  head: pageHead("Training", "Programmes, live workout logger, readiness dial, fuelling plans and lift progress."),
  component: Train,
});

const CARDIO_SYNCED = [
  { id: "cardio-1", dayLabel: "Wed", title: "Run · 6.2 km · 34 min", source: "Apple Health", load: "moderate" as const },
];

const MAIN_LIFTS = [
  { id: "back-squat", label: "Back Squat" },
  { id: "bench-press", label: "Bench Press" },
  { id: "rdl", label: "Romanian Deadlift" },
  { id: "ohp", label: "Overhead Press" },
];

function ReadinessDial({ score, label, color }: { score: number; label: string; color: string }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const pct = Math.min(1, Math.max(0, score / 100));
  return (
    <div style={{ position: "relative", width: 128, height: 128, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <svg width="128" height="128" viewBox="0 0 128 128" style={{ transform: "rotate(-90deg)" }} aria-hidden>
        <circle cx="64" cy="64" r={r} fill="none" stroke="#e8e8e8" strokeWidth="9" />
        <circle
          cx="64"
          cy="64"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
        />
      </svg>
      <div style={{ position: "absolute", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center" }}>
        <span style={{ ...F.big, fontSize: 40, lineHeight: 0.9 }}>{score}</span>
        <span style={{ ...F.ocr, fontSize: 10, color }}>{label.toLowerCase()}</span>
      </div>
    </div>
  );
}

function Train() {
  const nav = useNavigate();
  const s = useDemo();
  const caffeine = useCaffeine();
  const under16 = isUnder16(s.dob);
  const [progOpen, setProgOpen] = useState(false);
  const [liftId, setLiftId] = useState("back-squat");

  const prog = programmeById(s.programmeId);
  const doneIds = new Set(
    s.workoutLog.filter((w) => w.programmeId === prog.id && w.week === s.programmeWeek).map((w) => w.dayId),
  );
  const nextDay = prog.days.find((d) => !doneIds.has(d.id)) ?? prog.days[0]!;
  const isDeload = s.programmeWeek % prog.deloadEvery === 0;
  const rd = computeReadiness(s.readiness);
  const fuelPlan = buildFuellingPlan(nextDay, s.profile, caffeine, under16);

  // 1RM trend for selected lift across all workouts
  const liftTrend = s.workoutLog
    .map((w) => {
      const ex = w.exercises.find((e) => e.exerciseId === liftId);
      if (!ex || ex.sets.length === 0) return null;
      const best = Math.max(...ex.sets.map((st) => est1RM(st.weightKg, st.reps)));
      return { label: `W${w.week}`, date: w.date, val: best };
    })
    .filter((x): x is { label: string; date: string; val: number } => x !== null && x.val > 0);

  // Weekly volume totals
  const weeksMap = new Map<number, number>();
  for (const w of s.workoutLog) {
    weeksMap.set(w.week, (weeksMap.get(w.week) ?? 0) + w.volumeKg);
  }
  const weeklyVol = [...weeksMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([wk, vol]) => ({ label: `W${wk}`, vol }));
  const maxVol = Math.max(...weeklyVol.map((x) => x.vol), 5000);

  // PR list per main lift
  const prList = MAIN_LIFTS.map((ml) => {
    let best1rm = 0;
    let bestSet = "";
    for (const w of s.workoutLog) {
      for (const ex of w.exercises) {
        if (ex.exerciseId !== ml.id) continue;
        for (const st of ex.sets) {
          const e = est1RM(st.weightKg, st.reps);
          if (e > best1rm) {
            best1rm = e;
            bestSet = `${st.weightKg}kg x ${st.reps}`;
          }
        }
      }
    }
    return { ...ml, best1rm, bestSet };
  }).filter((x) => x.best1rm > 0);

  const line = "1px solid rgba(0, 0, 0, 0.12)";

  return (
    <div className="fc-page" style={{ background: "#f5f5f5" }}>
      <PageHeader
        eyebrow={`Week ${s.programmeWeek}${isDeload ? " · Deload" : ""} · ${prog.name}`}
        title="Training"
        right={
          <button
            onClick={() => setProgOpen(true)}
            style={{ height: 44, padding: "0 16px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.28)", background: "transparent", color: "#ffffff", fontWeight: 600, fontSize: 14 }}
          >
            Switch programme
          </button>
        }
      />

      <div style={body}>
        <div style={grid}>
          <div style={{ ...card, background: "#000000", color: "#ffffff" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <span style={{ ...F.bebas, color: "#b68cff" }}>Today's session</span>
              <Chip color="#bfbfbf">{nextDay.estMinutes} min · {nextDay.load} load</Chip>
            </div>
            <div style={{ ...F.big, fontSize: 40, lineHeight: 0.92 }}>{nextDay.title}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 14, color: "#e8e8e8" }}>
              {nextDay.exercises.map((ex) => (
                <div key={ex.id} style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                  <span>{ex.name}</span>
                  <span style={{ ...F.ocr, color: "#bfbfbf" }}>{ex.sets} x {ex.reps} · RPE {ex.targetRpe}</span>
                </div>
              ))}
            </div>
            <div style={{ fontSize: 13, color: "#bfbfbf", lineHeight: 1.45 }}>
              {isDeload ? "Deload week: drop load 20 to 30% and stay crisp." : "Add 2.5kg upper or 5kg lower once all reps hit at RPE 8 or under."}
            </div>
            <button
              className="fc-btn"
              onClick={() => nav({ to: "/workout/$dayId", params: { dayId: nextDay.id } })}
            >
              Start session
            </button>
          </div>

          <div style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <span style={F.bebas}>Daily readiness</span>
              <span style={{ ...F.ocr, color: "#4a4a4a" }}>{s.apps.apple ? "apple health" : "manual demo"}</span>
            </div>
            <div style={{ display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
              <ReadinessDial score={rd.score} label={rd.label} color={rd.color} />
              <div style={{ flex: "1 1 160px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                {[
                  ["Sleep", `${s.readiness.sleepHours}h`],
                  ["Resting HR", `${s.readiness.restingHr} bpm`],
                  ["HRV", `${s.readiness.hrvMs} ms`],
                  ["Last load", s.readiness.lastLoad],
                ].map(([k, v]) => (
                  <div key={k} style={{ border: "1px solid rgba(0,0,0,0.1)", borderRadius: 8, padding: "8px 10px" }}>
                    <div style={{ ...F.ocr, fontSize: 10, color: "#4a4a4a" }}>{k}</div>
                    <div style={{ fontWeight: 700, fontSize: 15, marginTop: 2 }}>{v}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div style={{ ...card, gridColumn: "1 / -1" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <span style={F.bebas}>Fuelling plan · {nextDay.title}</span>
              <Chip color="#5802ae">tied to training-day targets</Chip>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 12 }}>
              {[
                { k: "Pre (60-90 min)", v: fuelPlan.pre },
                { k: "4Core window (30-45 min)", v: fuelPlan.canNote },
                { k: "Intra-session", v: fuelPlan.intra },
                { k: "Post (within 2h)", v: fuelPlan.post },
              ].map((row) => (
                <div key={row.k} style={{ border: "1px solid rgba(0,0,0,0.1)", borderRadius: 10, padding: 14, display: "flex", flexDirection: "column", gap: 6 }}>
                  <span style={{ ...F.bebas, fontSize: 13, color: "#5802ae" }}>{row.k}</span>
                  <span style={{ fontSize: 14, lineHeight: 1.45, color: "#000000" }}>{row.v}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ ...card, padding: "8px 24px 16px", gap: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 0 8px" }}>
              <span style={F.bebas}>This week · Week {s.programmeWeek}</span>
              <span style={{ ...F.ocr, color: "#4a4a4a" }}>{doneIds.size} / {prog.days.length} done</span>
            </div>
            {prog.days.map((d) => {
              const done = doneIds.has(d.id);
              return (
                <div key={d.id} style={{ display: "flex", gap: 14, padding: "14px 0", borderTop: line, alignItems: "center" }}>
                  <div style={{ width: 42, fontFamily: "'Bebas Neue', Impact, sans-serif", fontSize: 15, letterSpacing: "0.14em", color: done ? "#56d402" : "#4a4a4a" }}>
                    {d.dayLabel}
                  </div>
                  <div style={{ flex: "1 1 0%", minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>{d.title}</div>
                    <div style={{ fontSize: 12, color: "#4a4a4a" }}>{d.exercises.length} exercises · {d.estMinutes} min</div>
                  </div>
                  {done ? (
                    <Chip color="#56d402">done</Chip>
                  ) : (
                    <button
                      onClick={() => nav({ to: "/workout/$dayId", params: { dayId: d.id } })}
                      style={{ height: 36, padding: "0 12px", borderRadius: 8, border: "1px solid #000000", background: "#ffffff", fontWeight: 600, fontSize: 13 }}
                    >
                      Start
                    </button>
                  )}
                </div>
              );
            })}
            {(s.apps.apple || s.apps.strava) &&
              CARDIO_SYNCED.map((c) => (
                <div key={c.id} style={{ display: "flex", gap: 14, padding: "14px 0", borderTop: line, alignItems: "center" }}>
                  <div style={{ width: 42, fontFamily: "'Bebas Neue', Impact, sans-serif", fontSize: 15, letterSpacing: "0.14em", color: "#5802ae" }}>
                    {c.dayLabel}
                  </div>
                  <div style={{ flex: "1 1 0%", minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>{c.title}</div>
                    <div style={{ fontSize: 12, color: "#5802ae" }}>Synced via {s.apps.strava ? "Strava" : c.source}</div>
                  </div>
                  <Tag>{c.load}</Tag>
                </div>
              ))}
          </div>

          <div style={{ ...card, padding: "8px 24px 8px", gap: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 0 8px", gap: 12 }}>
              <span style={F.bebas}>Connected apps</span>
              {s.apps.apple && (
                <span style={{ display: "flex", alignItems: "center", gap: 8, ...F.ocr, color: "#4a4a4a" }}>
                  apple health <Toggle on={s.apps.apple} onChange={(v) => s.set({ apps: { ...s.apps, apple: v } })} label="Apple Health sync" />
                </span>
              )}
            </div>
            <AppsList />
          </div>

          <div style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={F.bebas}>Est. 1RM trend</span>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {MAIN_LIFTS.map((l) => (
                  <button
                    key={l.id}
                    onClick={() => setLiftId(l.id)}
                    style={{
                      height: 30,
                      padding: "0 8px",
                      borderRadius: 6,
                      border: "1px solid rgba(0,0,0,0.16)",
                      background: liftId === l.id ? "#000000" : "#ffffff",
                      color: liftId === l.id ? "#ffffff" : "#000000",
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                  >
                    {l.label.split(" ")[0]}
                  </button>
                ))}
              </div>
            </div>
            {liftTrend.length > 0 ? (
              <>
                <div style={{ height: 130, display: "flex", alignItems: "flex-end", gap: 12 }}>
                  {liftTrend.map((pt, i) => {
                    const max1 = Math.max(...liftTrend.map((x) => x.val), 60);
                    return (
                      <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, height: "100%", justifyContent: "flex-end" }}>
                        <span style={{ ...F.ocr, fontSize: 10 }}>{pt.val}kg</span>
                        <div style={{ width: "100%", height: `${Math.max(12, (pt.val / max1) * 85)}%`, background: i === liftTrend.length - 1 ? "#5802ae" : "#000000", borderRadius: "3px 3px 0 0" }} />
                        <span style={{ ...F.ocr, fontSize: 10, color: "#4a4a4a" }}>{pt.label}</span>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div style={{ fontSize: 14, color: "#4a4a4a" }}>Log this lift to see your 1RM trend.</div>
            )}
          </div>

          <div style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={F.bebas}>Weekly volume</span>
              <span style={{ ...F.ocr, color: "#4a4a4a" }}>kg lifted</span>
            </div>
            <div style={{ height: 130, display: "flex", alignItems: "flex-end", gap: 14 }}>
              {weeklyVol.map((w, i) => (
                <div key={w.label} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, height: "100%", justifyContent: "flex-end" }}>
                  <span style={{ ...F.ocr, fontSize: 10 }}>{(w.vol / 1000).toFixed(1)}t</span>
                  <div style={{ width: "100%", height: `${Math.max(12, (w.vol / maxVol) * 85)}%`, background: i === weeklyVol.length - 1 ? "#5802ae" : "#000000", borderRadius: "3px 3px 0 0" }} />
                  <span style={{ ...F.ocr, fontSize: 10, color: "#4a4a4a" }}>{w.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ ...card, gridColumn: "1 / -1" }}>
            <span style={F.bebas}>Personal records</span>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 200px), 1fr))", gap: 12 }}>
              {prList.map((pr) => (
                <div key={pr.id} style={{ border: "1px solid rgba(0,0,0,0.1)", borderRadius: 10, padding: 14, display: "flex", flexDirection: "column", gap: 4 }}>
                  <span style={{ fontWeight: 700, fontSize: 15 }}>{pr.label}</span>
                  <span style={{ ...F.big, fontSize: 34, lineHeight: 0.95, color: "#5802ae" }}>{pr.best1rm}KG</span>
                  <span style={{ ...F.ocr, fontSize: 11, color: "#4a4a4a" }}>est 1RM · best {pr.bestSet}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <Sheet open={progOpen} onClose={() => setProgOpen(false)} title="Choose programme">
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {PROGRAMMES.map((p) => (
            <button
              key={p.id}
              aria-pressed={s.programmeId === p.id}
              onClick={() => { s.setProgramme(p.id, p.id === s.programmeId ? s.programmeWeek : 1); setProgOpen(false); }}
              style={{
                textAlign: "left",
                padding: 14,
                borderRadius: 10,
                border: s.programmeId === p.id ? "2px solid #5802ae" : "1px solid rgba(0,0,0,0.14)",
                background: s.programmeId === p.id ? "#f5eeff" : "#ffffff",
                display: "flex",
                flexDirection: "column",
                gap: 4,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <span style={{ fontWeight: 700, fontSize: 15 }}>{p.name}</span>
                <Tag>{p.daysPerWeek}d/wk</Tag>
              </div>
              <span style={{ fontSize: 13, color: "#4a4a4a", lineHeight: 1.4 }}>{p.summary}</span>
            </button>
          ))}
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: 6 }}>
          <span style={{ ...F.bebas, fontSize: 14 }}>Current week</span>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button onClick={() => s.setProgramme(s.programmeId, Math.max(1, s.programmeWeek - 1))} style={{ width: 40, height: 40, borderRadius: 8, border: "1px solid rgba(0,0,0,0.18)", background: "#ffffff", fontSize: 18 }}>-</button>
            <span style={{ fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 18, width: 32, textAlign: "center" }}>W{s.programmeWeek}</span>
            <button onClick={() => s.setProgramme(s.programmeId, Math.min(12, s.programmeWeek + 1))} style={{ width: 40, height: 40, borderRadius: 8, border: "1px solid rgba(0,0,0,0.18)", background: "#ffffff", fontSize: 18 }}>+</button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
