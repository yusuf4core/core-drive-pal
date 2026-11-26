import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { CoachLabel } from "./Coach";
import { Chip, F, card } from "./ui";
import { ICONS, todayKey } from "@/lib/fc/data";
import { buildCoachContext, buildRulesBriefing } from "@/lib/fc/coach-context";
import { generateBriefingServer } from "@/lib/fc/coach.functions";
import { isUnder16, useDemo, useTodayTotals, userAge } from "@/lib/fc/store";

export function DailyBriefingCard({ showCoachLink = false, compact = false }: { showCoachLink?: boolean; compact?: boolean }) {
  const s = useDemo();
  const { total, from4Core, waterMl, targets } = useTodayTotals();
  const runBriefing = useServerFn(generateBriefingServer);
  const [loading, setLoading] = useState(false);

  const ctx = buildCoachContext({
    name: s.name,
    age: userAge(s.dob),
    under16: isUnder16(s.dob),
    profile: s.profile,
    isTrainingDay: s.isTrainingDay,
    targets,
    today: total,
    from4Core,
    waterMl,
    weekHistory: s.weekHistory,
    programmeId: s.programmeId,
    programmeWeek: s.programmeWeek,
    readiness: s.readiness,
    workoutLog: s.workoutLog,
  });

  const today = todayKey();
  const cached = s.dailyBriefing && s.dailyBriefing.date === today ? s.dailyBriefing : null;
  const rulesFallback = buildRulesBriefing(ctx);

  const refresh = async () => {
    if (s.offline) {
      s.setDailyBriefing({ date: today, bullets: rulesFallback, source: "rules" });
      return;
    }
    setLoading(true);
    try {
      const res = await runBriefing({ data: { context: ctx } });
      if (res.bullets && res.bullets.length >= 3) {
        s.setDailyBriefing({ date: today, bullets: res.bullets.slice(0, 3), source: "ai" });
      } else {
        s.setDailyBriefing({ date: today, bullets: rulesFallback, source: "rules" });
      }
    } catch {
      s.setDailyBriefing({ date: today, bullets: rulesFallback, source: "rules" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!cached && !loading) void refresh();
  }, [today]);

  const bullets = cached?.bullets ?? rulesFallback;
  const source = cached?.source ?? "rules";

  if (compact) {
    return (
      <section style={{ ...card, gap: 12 }} aria-label="Coach briefing">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <CoachLabel icon={ICONS.coach} label="Coach briefing" />
          <span style={{ ...F.bebas, color: "#4a4a4a" }}>{loading ? "Updating" : source === "ai" ? "AI" : "Rules"}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {bullets.slice(0, 2).map((bullet, i) => (
            <p key={i} title={bullet} style={{ ...F.body, margin: 0, color: "#222222", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{bullet}</p>
          ))}
        </div>
        {showCoachLink && <Link to="/coach" className="fc-btn-secondary" style={{ alignSelf: "flex-start", minHeight: 48, height: 48 }}>Ask coach</Link>}
      </section>
    );
  }

  return (
    <div style={{ ...card, background: "#000000", color: "#ffffff" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <CoachLabel icon={ICONS.coach} label="Daily briefing" dark />
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Chip color={source === "ai" ? "#d8bfff" : "#d8d8d8"}>{loading ? "Updating" : source === "ai" ? "AI briefing" : "Rules briefing"}</Chip>
          <button onClick={() => void refresh()} disabled={loading} style={{ minHeight: 44, padding: "0 12px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.35)", background: "transparent", color: "#ffffff", fontSize: 14, fontWeight: 600 }}>Refresh</button>
        </div>
      </div>
      <ul style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 8, ...F.body, color: "#e8e8e8" }}>
        {bullets.map((bullet, i) => <li key={i}>{bullet}</li>)}
      </ul>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <span style={{ ...F.subDark }}>Guidance, not medical advice.</span>
        {showCoachLink && <Link to="/coach" className="fc-btn-light" style={{ minHeight: 48, height: 48 }}>Ask coach</Link>}
      </div>
    </div>
  );
}
