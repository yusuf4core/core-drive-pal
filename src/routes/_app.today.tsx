import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { FourMark } from "@/components/fc/Brand";
import { DailyBriefingCard } from "@/components/fc/DailyBriefingCard";
import { FoodSearchSheet } from "@/components/fc/FoodSearchSheet";
import { F, PageHeader, ProgressRing, body, card } from "@/components/fc/ui";
import { claimableList, longDate, nextReward } from "@/lib/fc/data";
import { pageHead } from "@/lib/fc/head";
import { formatCountdown, getTargetedOffers } from "@/lib/fc/offers";
import { computeReadiness, programmeById } from "@/lib/fc/programmes";
import { isUnder16, useDemo, useTodayTotals, userAge } from "@/lib/fc/store";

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
  const fuel = useTodayTotals();
  const [foodOpen, setFoodOpen] = useState(false);
  const proteinLeft = Math.max(0, Math.round(fuel.targets.protein - fuel.total.protein));
  const kcalPct = Math.round((fuel.total.kcal / fuel.targets.kcal) * 100);
  const ready = claimableList(s.points, s.claimed, s.foundersClaimed)[0];
  const next = nextReward(s.points, s.foundersClaimed);
  const readiness = computeReadiness(s.readiness);
  const prog = programmeById(s.programmeId);
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 7);
  const cutKey = cutoff.toISOString().slice(0, 10);
  const sessionsThisWeek = s.workoutLog.filter((w) => w.date >= cutKey).length;
  const doneThisWeek = new Set(s.workoutLog.filter((w) => w.programmeId === prog.id && w.week === s.programmeWeek).map((w) => w.dayId));
  const todaySession = prog.days.find((d) => !doneThisWeek.has(d.id)) ?? prog.days[0]!;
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

  let nextUp: { eyebrow: string; title: string; copy: string; cta: string; action: () => void } = {
    eyebrow: "Keep going",
    title: "Keep your streak moving.",
    copy: `${next.remaining} points to ${next.title}. One scan moves you closer.`,
    cta: "Scan a can",
    action: () => void nav({ to: "/scan" }),
  };
  if (s.profilePersonalised && proteinLeft >= 30) {
    nextUp = {
      eyebrow: "Fuel gap",
      title: `${proteinLeft}g protein to go.`,
      copy: "Log dinner and close the gap without guessing.",
      cta: "Log food",
      action: () => setFoodOpen(true),
    };
  }
  if (s.profilePersonalised && s.isTrainingDay) {
    nextUp = {
      eyebrow: "Next up",
      title: todaySession.title,
      copy: under16 ? `${todaySession.estMinutes} min. Choose non-stim and bring water.` : `${todaySession.estMinutes} min. Your can fits 30 to 45 min before you start.`,
      cta: "Start session",
      action: () => void nav({ to: "/workout/$dayId", params: { dayId: todaySession.id } }),
    };
  }
  if (!s.profilePersonalised) {
    nextUp = {
      eyebrow: "One quick setup",
      title: "Make your targets yours.",
      copy: "Add your body stats, training days and diet. It takes a minute.",
      cta: "Personalise targets",
      action: () => void nav({ to: "/profile", search: { view: "goals" } }),
    };
  }
  if (s.profilePersonalised && ready) {
    nextUp = {
      eyebrow: "Reward ready",
      title: ready.title,
      copy: `Your ${s.points} points unlocked it. Claiming costs nothing.`,
      cta: "Claim reward",
      action: () => void nav({ to: "/claim/$points", params: { points: String(ready.at) } }),
    };
  }

  return (
    <div className="fc-page" style={{ background: "#f5f5f5" }}>
      <PageHeader title="Your day" />
      <div style={{ ...body, paddingBottom: 24 }}>
        <div style={{ maxWidth: 1040, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ ...F.sub, display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <span>{greetingText()}, {firstName}.</span>
            <span>{longDate()}</span>
          </div>

          <section style={{ ...card, background: "#000000", color: "#ffffff", gap: 12, position: "relative", overflow: "hidden" }} aria-labelledby="next-up-title">
            <FourMark size={180} color="#ffffff" style={{ position: "absolute", right: -16, bottom: -22, opacity: 0.09, pointerEvents: "none" }} />
            <span style={{ ...F.bebas, color: "#d8bfff", position: "relative" }}>{nextUp.eyebrow}</span>
            <h2 id="next-up-title" style={{ margin: 0, fontFamily: "'Coolvetica Compressed', Impact, sans-serif", fontWeight: 900, textTransform: "uppercase", fontSize: "clamp(32px, 8vw, 44px)", lineHeight: 0.95, position: "relative" }}>{nextUp.title}</h2>
            <p style={{ margin: 0, ...F.body, color: "#e8e8e8", maxWidth: "52ch", position: "relative" }}>{nextUp.copy}</p>
            <button className="fc-btn-light" style={{ alignSelf: "flex-start", position: "relative" }} onClick={nextUp.action}>{nextUp.cta}</button>
          </section>

          <section style={{ ...card, padding: 16 }} aria-label="Daily progress">
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
              <Link to="/intake" aria-label={`Fuel ${kcalPct} percent of calorie target`} style={{ color: "inherit", textDecoration: "none", minHeight: 112, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <ProgressRing value={kcalPct} display={`${kcalPct}%`} label="Fuel" />
              </Link>
              <Link to="/train" aria-label={`Training ${doneThisWeek.size} of ${prog.days.length} sessions this week`} style={{ color: "inherit", textDecoration: "none", minHeight: 112, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <ProgressRing value={(doneThisWeek.size / prog.days.length) * 100} display={`${doneThisWeek.size}/${prog.days.length}`} label="Training" color="#5802ae" />
              </Link>
              <Link to="/train" aria-label={`Recovery readiness ${readiness.score} out of 100`} style={{ color: "inherit", textDecoration: "none", minHeight: 112, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <ProgressRing value={readiness.score} display={String(readiness.score)} label="Recovery" color={readiness.color} />
              </Link>
            </div>
            <div style={{ ...F.ocr, textAlign: "center", color: "#4a4a4a" }}>{fuel.total.kcal} / {fuel.targets.kcal} kcal · {sessionsThisWeek} sessions in 7 days</div>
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
