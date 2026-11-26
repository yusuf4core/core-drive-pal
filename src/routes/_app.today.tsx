import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { FourMark } from "@/components/fc/Brand";
import { DailyBriefingCard } from "@/components/fc/DailyBriefingCard";
import { FoodSearchSheet } from "@/components/fc/FoodSearchSheet";
import { F, PageHeader, ProgressRing, body, card } from "@/components/fc/ui";
import { useCoachContext } from "@/lib/fc/coach-context";
import { claimableList, longDate, nextReward } from "@/lib/fc/data";
import { pageHead } from "@/lib/fc/head";
import { formatCountdown, getTargetedOffers } from "@/lib/fc/offers";
import { computeReadiness } from "@/lib/fc/programmes";
import { isUnder16, useDemo, userAge } from "@/lib/fc/store";

export const Route = createFileRoute("/_app/today")({
  head: pageHead("Your day", "Your next action, daily fuel, training, recovery and coaching at a glance."),
  component: Today,
});

function greetingText(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function Today() {
  const s = useDemo();
  const nav = useNavigate();
  const ctx = useCoachContext();
  const [foodOpen, setFoodOpen] = useState(false);
  const proteinLeft = ctx.remaining.protein;
  const kcalPct = Math.round((ctx.consumed.kcal / ctx.target.kcal) * 100);
  const ready = claimableList(s.points, s.claimed, s.foundersClaimed)[0];
  const next = nextReward(s.points, s.foundersClaimed);
  const readiness = computeReadiness(s.readiness);
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 7);
  const cutKey = cutoff.toISOString().slice(0, 10);
  const sessionsThisWeek = s.workoutLog.filter((w) => w.date >= cutKey).length;
  const offers = getTargetedOffers({
    points: s.points,
    foundersClaimed: s.foundersClaimed,
    scans: s.scans,
    log: s.log,
    workoutLog: s.workoutLog,
    age: userAge(s.dob),
    dob: s.dob,
    marketingConsent: s.consents.marketing,
    redeemedIds: s.redeemedOffers,
  });
  const topOffer = offers.find((o) => o.status === "active");
  const firstName = s.name.split(" ")[0] ?? s.name;
  const under16 = isUnder16(s.dob);

  let nextUp: { eyebrow: string; title: string; copy: string; cta: string; action: () => void; coachPrompt: string } = {
    eyebrow: "Keep going",
    title: "Keep your streak moving.",
    copy: `${next.remaining} points to ${next.title}. One scan moves you closer.`,
    cta: "Scan a can",
    action: () => void nav({ to: "/scan" }),
    coachPrompt: `How should I finish my fuel and training today to stay on track for ${next.title}?`,
  };
  if (s.profilePersonalised && proteinLeft >= 30) {
    nextUp = {
      eyebrow: "Fuel gap",
      title: `${proteinLeft}g protein to go.`,
      copy: "Log dinner and close the gap without guessing.",
      cta: "Log food",
      action: () => setFoodOpen(true),
      coachPrompt: `I have ${ctx.remaining.kcal} kcal and ${proteinLeft}g protein left today. What should I eat next?`,
    };
  }
  if (s.profilePersonalised && s.isTrainingDay) {
    const timeText = ctx.sessions.nextSessionTime ? ` at ${ctx.sessions.nextSessionTime}` : "";
    nextUp = {
      eyebrow: ctx.sessions.nextSessionTime ? `Next up · ${ctx.sessions.nextSessionTime}` : "Next up",
      title: ctx.sessions.nextSessionTitle,
      copy: under16
        ? `${ctx.sessions.nextSessionMinutes} min. Choose a non-stim can and bring water.`
        : `${ctx.sessions.nextSessionMinutes} min. Time your meal 90 min before and your can 30 to 45 min before you start.`,
      cta: "Start session",
      action: () => void nav({ to: "/workout/$dayId", params: { dayId: ctx.sessions.nextSessionId } }),
      coachPrompt: `Fuel me for ${ctx.sessions.nextSessionTitle}${timeText}.`,
    };
  }
  if (!s.profilePersonalised) {
    nextUp = {
      eyebrow: "One quick setup",
      title: "Make your targets yours.",
      copy: "Add your body stats, training days and diet. It takes a minute.",
      cta: "Personalise targets",
      action: () => void nav({ to: "/profile", search: { view: "goals" } }),
      coachPrompt: "Help me set my daily calorie and protein targets.",
    };
  }
  if (s.profilePersonalised && ready) {
    nextUp = {
      eyebrow: "Reward ready",
      title: ready.title,
      copy: `Your ${s.points} points unlocked it. Claiming costs nothing.`,
      cta: "Claim reward",
      action: () => void nav({ to: "/claim/$points", params: { points: String(ready.at) } }),
      coachPrompt: `I just unlocked ${ready.title}. Which 4Core can fits my routine best?`,
    };
  }

  return (
    <div className="fc-page" style={{ background: "var(--fc-bg)" }}>
      <PageHeader title="Your day" />
      <div style={{ ...body, paddingBottom: 24 }}>
        <div style={{ maxWidth: 1040, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ ...F.sub, display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <span>{greetingText()}, {firstName}.</span>
            <span>{longDate()}</span>
          </div>

          <section style={{ ...card, background: "#000000", color: "#ffffff", border: "1px solid rgba(255,255,255,0.14)", gap: 12, position: "relative", overflow: "hidden" }} aria-labelledby="next-up-title">
            <FourMark size={180} color="#ffffff" style={{ position: "absolute", right: -16, bottom: -22, opacity: 0.09, pointerEvents: "none" }} />
            <span style={{ ...F.bebas, color: "#d8bfff", position: "relative" }}>{nextUp.eyebrow}</span>
            <h2 id="next-up-title" style={{ margin: 0, fontFamily: "'Coolvetica Compressed', Impact, sans-serif", fontWeight: 900, textTransform: "uppercase", fontSize: "clamp(32px, 8vw, 44px)", lineHeight: 0.95, position: "relative" }}>{nextUp.title}</h2>
            <p style={{ margin: 0, ...F.body, color: "#e8e8e8", maxWidth: "52ch", position: "relative" }}>{nextUp.copy}</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", position: "relative" }}>
              <button className="fc-btn-light" onClick={nextUp.action}>{nextUp.cta}</button>
              <Link
                to="/coach"
                search={{ q: nextUp.coachPrompt }}
                style={{ minHeight: 52, padding: "0 18px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.34)", background: "transparent", color: "#ffffff", fontFamily: "'Inter Display', Inter, sans-serif", fontWeight: 700, fontSize: 16, display: "inline-flex", alignItems: "center", textDecoration: "none" }}
              >
                Ask coach
              </Link>
            </div>
          </section>

          <section style={{ ...card, padding: 16 }} aria-label="Daily progress">
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
              <Link to="/intake" aria-label={`Fuel ${kcalPct} percent of calorie target`} style={{ color: "inherit", textDecoration: "none", minHeight: 112, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <ProgressRing value={kcalPct} display={`${kcalPct}%`} label="Fuel" />
              </Link>
              <Link to="/train" aria-label={`Training ${ctx.sessions.doneThisWeek} of ${ctx.sessions.plannedThisWeek} sessions this week`} style={{ color: "inherit", textDecoration: "none", minHeight: 112, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <ProgressRing value={(ctx.sessions.doneThisWeek / ctx.sessions.plannedThisWeek) * 100} display={`${ctx.sessions.doneThisWeek}/${ctx.sessions.plannedThisWeek}`} label="Training" color="var(--fc-accent-text)" />
              </Link>
              <Link to="/train" aria-label={`Recovery readiness ${readiness.score} out of 100`} style={{ color: "inherit", textDecoration: "none", minHeight: 112, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <ProgressRing value={readiness.score} display={String(readiness.score)} label="Recovery" color={readiness.color} />
              </Link>
            </div>
            <div style={{ ...F.ocr, textAlign: "center", color: "var(--fc-text-muted)" }}>{ctx.consumed.kcal} / {ctx.target.kcal} kcal · {ctx.consumed.protein} / {ctx.target.protein}g P · {sessionsThisWeek} sessions in 7 days</div>
          </section>

          <DailyBriefingCard compact showCoachLink />

          {topOffer && (
            <Link to="/offers" style={{ ...card, background: "#5802ae", color: "#ffffff", textDecoration: "none", gap: 8, minHeight: 48 }} aria-label={`Offer: ${topOffer.title}`}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <span style={F.bebas}>For you</span>
                <span style={{ ...F.ocr, color: "#ffffff" }}>{formatCountdown(topOffer.expiresAt)}</span>
              </div>
              <strong style={{ fontSize: 18, lineHeight: 1.3, color: "#ffffff" }}>{topOffer.title}</strong>
              <span style={{ ...F.subDark, color: "#f0e8fa" }}>{topOffer.value} · View offer</span>
            </Link>
          )}
        </div>
      </div>
      <FoodSearchSheet open={foodOpen} onClose={() => setFoodOpen(false)} initialMeal="dinner" />
    </div>
  );
}
