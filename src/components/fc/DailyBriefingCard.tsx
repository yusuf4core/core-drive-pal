import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { CoachLabel } from "./Coach";
import { Chip, card } from "./ui";
import { ICONS, todayKey } from "@/lib/fc/data";
import { buildCoachContext, buildRulesBriefing } from "@/lib/fc/coach-context";
import { generateBriefingServer } from "@/lib/fc/coach.functions";
import { isUnder16, useDemo, useTodayTotals, userAge } from "@/lib/fc/store";

export function DailyBriefingCard({ showCoachLink = false }: { showCoachLink?: boolean }) {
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
    if (!cached && !loading) {
      void refresh();
    }
  }, [today]);

  const bullets = cached?.bullets ?? rulesFallback;
  const source = cached?.source ?? "rules";

  return (
    <div style={{ ...card, background: "#000000", color: "#ffffff" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <CoachLabel icon={ICONS.coach} label="Daily briefing" dark />
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Chip color={source === "ai" ? "#b68cff" : "#bfbfbf"}>
            {loading ? "updating..." : source === "ai" ? "ai briefing" : "rules briefing"}
          </Chip>
          <button
            onClick={() => void refresh()}
            disabled={loading}
            style={{ height: 32, padding: "0 10px", borderRadius: 6, border: "1px solid rgba(255,255,255,0.22)", background: "transparent", color: "#ffffff", fontSize: 12, fontWeight: 600 }}
          >
            Refresh
          </button>
        </div>
      </div>
      <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 8, fontSize: 14, lineHeight: 1.5, color: "#e8e8e8" }}>
        {bullets.map((b, i) => (
          <li key={i}>{b}</li>
        ))}
      </ul>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", paddingTop: 4 }}>
        <span style={{ fontSize: 12, color: "#bfbfbf" }}>Guidance, not medical advice.</span>
        {showCoachLink && (
          <Link to="/coach" style={{ color: "#b68cff", fontWeight: 600, fontSize: 14, textDecoration: "none" }}>
            Ask Coach →
          </Link>
        )}
      </div>
    </div>
  );
}