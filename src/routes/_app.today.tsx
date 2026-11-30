import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { FourMark } from "@/components/fc/Brand";
import { DailyBriefingCard } from "@/components/fc/DailyBriefingCard";
import { FoodSearchSheet } from "@/components/fc/FoodSearchSheet";
import { HexCores, HexSwatch } from "@/components/fc/HexCores";
import { PerfectDay } from "@/components/fc/PerfectDay";
import { RecoverySheet } from "@/components/fc/RecoverySheet";
import { WaterSheet } from "@/components/fc/WaterSheet";
import { F, PageHeader, body, card } from "@/components/fc/ui";
import { useCoachContext } from "@/lib/fc/coach-context";
import { buildCores, type CoreId } from "@/lib/fc/cores";
import { claimableList, longDate, nextReward, todayKey } from "@/lib/fc/data";
import { pageHead } from "@/lib/fc/head";
import { formatCountdown, getTargetedOffers } from "@/lib/fc/offers";
import { isUnder16, useDemo, userAge } from "@/lib/fc/store";

export const Route = createFileRoute("/_app/today")({
  head: pageHead("Your day", "Your 4 Cores, next action, daily coaching and member offer at a glance."),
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
  const [waterOpen, setWaterOpen] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [perfectOpen, setPerfectOpen] = useState(false);
  const today = todayKey();
  const todayLog = s.log.filter((entry) => entry.date === today);
  const canCount = todayLog.filter((entry) => entry.kind === "4core").reduce((total, entry) => total + entry.qty, 0);
  const cores = buildCores({
    kcal: ctx.consumed.kcal,
    kcalTarget: ctx.target.kcal,
    protein: ctx.consumed.protein,
    proteinTarget: ctx.target.protein,
    waterMl: s.waterMl[today] ?? 0,
    waterTargetMl: ctx.target.waterMl,
    canCount,
    trainingDay: s.isTrainingDay,
    workoutLoggedToday: ctx.sessions.loggedToday,
    restDayLogged: s.restDaysLogged.includes(today),
    sessionTime: ctx.sessions.nextSessionTime,
    sleepHours: s.readiness.sleepHours,
    readinessScore: ctx.readiness.score,
    forceClosed: s.demoCoresClosedDate === today,
  });
  const closedCount = cores.filter((core) => core.closed).length;
  const allClosed = closedCount === 4;
  const proteinLeft = ctx.remaining.protein;
  const ready = claimableList(s.points, s.claimed, s.foundersClaimed)[0];
  const next = nextReward(s.points, s.foundersClaimed);
  const offers = getTargetedOffers({ points: s.points, foundersClaimed: s.foundersClaimed, scans: s.scans, log: s.log, workoutLog: s.workoutLog, age: userAge(s.dob), dob: s.dob, marketingConsent: s.consents.marketing, redeemedIds: s.redeemedOffers });
  const topOffer = offers.find((offer) => offer.status === "active");
  const firstName = s.name.split(" ")[0] ?? s.name;
  const under16 = isUnder16(s.dob);

  useEffect(() => {
    if (!allClosed) return;
    if (s.perfectDayXpDate !== today) s.securePerfectDay();
    if (s.perfectDaySeenDate !== today) setPerfectOpen(true);
  }, [allClosed, today, s.perfectDayXpDate, s.perfectDaySeenDate]);

  const openCore = (id: CoreId) => {
    if (id === "energy") void nav({ to: "/intake" });
    if (id === "performance") void nav({ to: "/train" });
    if (id === "hydration") setWaterOpen(true);
    if (id === "recovery") setRecoveryOpen(true);
  };

  let nextUp: { eyebrow: string; title: string; copy: string; cta: string; action: () => void; coachPrompt: string } = {
    eyebrow: "Keep going",
    title: "Keep your streak moving.",
    copy: `${next.remaining} points to ${next.title}. One scan moves you closer.`,
    cta: "Scan a can",
    action: () => void nav({ to: "/scan" }),
    coachPrompt: `How should I finish my fuel and training today to stay on track for ${next.title}?`,
  };
  if (s.profilePersonalised && proteinLeft >= 30) {
    nextUp = { eyebrow: "Fuel gap", title: `${proteinLeft}g protein to go.`, copy: "Log dinner and close the gap without guessing.", cta: "Log food", action: () => setFoodOpen(true), coachPrompt: `I have ${ctx.remaining.kcal} kcal and ${proteinLeft}g protein left today. What should I eat next?` };
  }
  if (s.profilePersonalised && s.isTrainingDay) {
    const timeText = ctx.sessions.nextSessionTime ? ` at ${ctx.sessions.nextSessionTime}` : "";
    nextUp = {
      eyebrow: ctx.sessions.nextSessionTime ? `Next up · ${ctx.sessions.nextSessionTime}` : "Next up",
      title: ctx.sessions.nextSessionTitle,
      copy: under16 ? `${ctx.sessions.nextSessionMinutes} min. Choose a non-stim can and bring water.` : `${ctx.sessions.nextSessionMinutes} min. Time your meal 90 min before and your can 30 to 45 min before you start.`,
      cta: "Start session",
      action: () => void nav({ to: "/workout/$dayId", params: { dayId: ctx.sessions.nextSessionId } }),
      coachPrompt: `Fuel me for ${ctx.sessions.nextSessionTitle}${timeText}.`,
    };
  }
  if (!s.profilePersonalised) {
    nextUp = { eyebrow: "One quick setup", title: "Make your targets yours.", copy: "Add your body stats, training days and diet. It takes a minute.", cta: "Personalise targets", action: () => void nav({ to: "/profile", search: { view: "goals" } }), coachPrompt: "Help me set my daily calorie and protein targets." };
  }
  if (s.profilePersonalised && ready) {
    nextUp = { eyebrow: "Reward ready", title: ready.title, copy: `Your ${s.points} points unlocked it. Claiming costs nothing.`, cta: "Claim reward", action: () => void nav({ to: "/claim/$points", params: { points: String(ready.at) } }), coachPrompt: `I just unlocked ${ready.title}. Which 4Core can fits my routine best?` };
  }
  if (allClosed) {
    nextUp = { eyebrow: "Perfect day", title: "Perfect day.", copy: "All 4 Cores closed. Your +50 XP is banked.", cta: "View Squad", action: () => void nav({ to: "/squad" }), coachPrompt: "I closed all 4 Cores today. How should I recover for tomorrow?" };
  }

  return (
    <div className="fc-page" style={{ background: "var(--fc-bg)" }}>
      <PageHeader title="Your day" />
      <div style={{ ...body, paddingBottom: 24 }}>
        <div className="fc-today-grid">
          <div className="fc-today-greeting" style={{ ...F.sub, display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <span>{greetingText()}, {firstName}.</span><span>{longDate()}</span>
          </div>

          <section className="fc-today-cores" style={{ ...card, gap: 12 }} aria-labelledby="cores-title">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <h2 id="cores-title" style={{ ...F.title, fontSize: 20, margin: 0 }}>Your 4 Cores</h2>
              <span style={{ ...F.data, fontSize: 14, fontWeight: 600, color: "var(--fc-text-muted)" }}>{closedCount} of 4 closed</span>
            </div>
            <div style={{ display: "flex", justifyContent: "center", padding: "4px 0" }}><HexCores cores={cores} size={180} onSelect={openCore} /></div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
              {cores.map((core) => (
                <button key={core.id} onClick={() => openCore(core.id)} aria-label={`Open ${core.name} core, ${core.value} percent`} style={{ minHeight: 64, padding: "8px 6px", border: 0, borderRadius: 10, background: "transparent", color: "var(--fc-text)", display: "flex", alignItems: "flex-start", gap: 8, textAlign: "left" }}>
                  <HexSwatch core={core.id} />
                  <span style={{ minWidth: 0 }}>
                    <span style={{ ...F.label, display: "block" }}>{core.name}</span>
                    <span style={{ ...F.sub, display: "block", fontSize: 13, marginTop: 3 }}>{core.detail}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="fc-today-next" style={{ ...card, background: allClosed ? "#5802ae" : "#000000", color: "#ffffff", border: "1px solid rgba(255,255,255,0.14)", gap: 12, position: "relative", overflow: "hidden" }} aria-labelledby="next-up-title">
            <FourMark size={180} color="#ffffff" style={{ position: "absolute", right: -16, bottom: -22, opacity: 0.09, pointerEvents: "none" }} />
            <span style={{ ...F.label, color: "#e5d4ff", position: "relative" }}>{nextUp.eyebrow}</span>
            <h2 id="next-up-title" style={{ ...F.brand, fontSize: "clamp(32px, 7vw, 44px)", margin: 0, position: "relative" }}>{nextUp.title}</h2>
            <p style={{ margin: 0, ...F.body, color: "#f0f0f0", maxWidth: "52ch", position: "relative" }}>{nextUp.copy}</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", position: "relative" }}>
              <button className="fc-btn-light" onClick={nextUp.action}>{nextUp.cta}</button>
              <Link to="/coach" search={{ q: nextUp.coachPrompt }} style={{ minHeight: 52, padding: "0 18px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.34)", background: "transparent", color: "#ffffff", fontFamily: "var(--fc-font-body)", fontWeight: 700, fontSize: 16, display: "inline-flex", alignItems: "center", textDecoration: "none" }}>Ask coach</Link>
            </div>
          </section>

          <div className="fc-today-brief"><DailyBriefingCard compact showCoachLink /></div>

          {topOffer && (
            <Link to="/offers" className="fc-today-offer" style={{ ...card, background: "#5802ae", color: "#ffffff", textDecoration: "none", gap: 8, minHeight: 48 }} aria-label={`Offer: ${topOffer.title}`}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}><span style={F.label}>For you</span><span style={{ ...F.data, color: "#ffffff" }}>{formatCountdown(topOffer.expiresAt)}</span></div>
              <strong style={{ fontSize: 18, lineHeight: 1.3, color: "#ffffff" }}>{topOffer.title}</strong>
              <span style={{ ...F.subDark, color: "#f0e8fa" }}>{topOffer.value} · View offer</span>
            </Link>
          )}
        </div>
      </div>
      <FoodSearchSheet open={foodOpen} onClose={() => setFoodOpen(false)} initialMeal="dinner" />
      <WaterSheet open={waterOpen} onClose={() => setWaterOpen(false)} />
      <RecoverySheet open={recoveryOpen} onClose={() => setRecoveryOpen(false)} />
      <PerfectDay open={perfectOpen} onContinue={() => { s.dismissPerfectDay(); setPerfectOpen(false); }} />
    </div>
  );
}
