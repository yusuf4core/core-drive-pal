import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { DailyBriefingCard } from "@/components/fc/DailyBriefingCard";
import { FoodSearchSheet } from "@/components/fc/FoodSearchSheet";
import { FirstRunTip, InfoButton } from "@/components/fc/Help";
import { CoreBadge, HexCores } from "@/components/fc/HexCores";
import { IntroCard, QuestHexTick } from "@/components/fc/GameVisuals";
import { ChallengeIcon } from "@/components/fc/icons";
import { RecoverySheet } from "@/components/fc/RecoverySheet";
import { WaterSheet } from "@/components/fc/WaterSheet";
import { Chip, F, PageHeader, Sheet, body, card } from "@/components/fc/ui";
import { useCoachContext } from "@/lib/fc/coach-context";
import { buildCores, summarizeCores, type CoreId } from "@/lib/fc/cores";
import { claimableList, longDate, nextReward, todayKey } from "@/lib/fc/data";
import { buildDailyQuests, buildWeeklyQuests, dateKeyFrom, rankedLeague, xpEarnedOnDate } from "@/lib/fc/game";
import { pageHead } from "@/lib/fc/head";
import { formatCountdown, getTargetedOffers } from "@/lib/fc/offers";
import { isUnder16, useDemo, userAge } from "@/lib/fc/store";
import { toast } from "sonner";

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
  const [questsOpen, setQuestsOpen] = useState(false);
  const today = todayKey();
  const gameDate = dateKeyFrom(Date.now(), s.game.dayOffset);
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
  const { closedCount, allClosed } = summarizeCores(cores);
  const proteinLeft = ctx.remaining.protein;
  const ready = claimableList(s.points, s.claimed, s.foundersClaimed)[0];
  const next = nextReward(s.points, s.foundersClaimed);
  const offers = getTargetedOffers({ points: s.points, foundersClaimed: s.foundersClaimed, scans: s.scans, log: s.log, workoutLog: s.workoutLog, age: userAge(s.dob), dob: s.dob, marketingConsent: s.consents.marketing, redeemedIds: s.redeemedOffers });
  const topOffer = offers.find((offer) => offer.status === "active");
  const firstName = s.name.split(" ")[0] ?? s.name;
  const under16 = isUnder16(s.dob);
  const liveChallenges = under16 ? [] : s.social.challenges.filter((c) => c.status === "live");

  const dailyQuests = buildDailyQuests({
    hasBreakfast: todayLog.some((e) => e.kind === "food" && e.meal === "breakfast"),
    hasLunch: todayLog.some((e) => e.kind === "food" && e.meal === "lunch"),
    protein: ctx.consumed.protein,
    proteinTarget: ctx.target.protein,
    waterMl: (s.waterMl[today] ?? 0) + canCount * 330,
    waterTargetMl: ctx.target.waterMl,
    isTrainingDay: s.isTrainingDay,
    workoutLoggedToday: ctx.sessions.loggedToday,
    restDayLogged: s.restDaysLogged.includes(today),
    nextSessionTitle: ctx.sessions.nextSessionTitle,
  });
  const questsDone = dailyQuests.filter((q) => q.done).length;
  const weeklyQuests = buildWeeklyQuests({
    sessionsThisWeek: ctx.sessions.doneThisWeek,
    trainingDaysTarget: s.profile.trainingDays,
    proteinDaysHit: s.weekHistory.filter((d) => d.protein >= ctx.target.protein * 0.9).length + (ctx.consumed.protein >= ctx.target.protein ? 1 : 0),
  });
  const showQuests = s.game.activeDays >= 1 || questsDone > 0;
  const xpToday = xpEarnedOnDate(s.game, gameDate);
  const myRank = rankedLeague(s.game.leagueMembers).find((m) => m.isUser)?.rank ?? 6;
  const showRecap =
    new Date().getHours() >= 21 ||
    s.game.recapForceVisibleDate === gameDate ||
    s.game.queuedCelebrations.length > 0;

  useEffect(() => {
    if (!allClosed) return;
    if (s.perfectDayXpDate !== today) s.securePerfectDay();
  }, [allClosed, today, s.perfectDayXpDate]);

  useEffect(() => {
    for (const q of dailyQuests) {
      if (q.done) s.claimDailyQuestXp(q.id, q.title);
    }
    if (questsDone === 3 && s.game.allDailyQuestsBonusDate !== gameDate) {
      s.set({ game: { ...s.game, allDailyQuestsBonusDate: gameDate } });
      toast.success("All 3 daily quests done.");
    }
  }, [questsDone, gameDate]);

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
    nextUp = { eyebrow: "Fuel gap", title: `${proteinLeft}g protein to go.`, copy: "Log your next meal and close the gap without guessing.", cta: "Log meal", action: () => setFoodOpen(true), coachPrompt: `I have ${ctx.remaining.kcal} kcal and ${proteinLeft}g protein left today. What should I eat next?` };
  }
  if (s.profilePersonalised && s.isTrainingDay && !ctx.sessions.loggedToday) {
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
          <div className="fc-today-greeting" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ ...F.sub, display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <span>{greetingText()}, {firstName}.</span><span>{longDate()}</span>
            </div>
            <FirstRunTip id="tip-today" text="Your 4 Cores track daily fuel, training, hydration and recovery. Tap any core to log." />
          </div>

          <section className="fc-today-cores" style={{ ...card, gap: 12 }} aria-labelledby="cores-title">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                <h2 id="cores-title" style={{ ...F.title, fontSize: 20, margin: 0 }}>Your 4 Cores</h2>
                <InfoButton termId="four-cores" />
              </div>
              <span style={{ ...F.data, fontSize: 14, fontWeight: 600, color: "var(--fc-text-muted)" }}>{closedCount} of 4 closed</span>
            </div>
            <div style={{ display: "flex", justifyContent: "center", padding: "4px 0" }}><HexCores cores={cores} size={180} onSelect={openCore} /></div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
              {cores.map((core) => (
                <button key={core.id} onClick={() => openCore(core.id)} aria-label={`Open ${core.name} core, ${core.value} percent`} style={{ minHeight: 64, padding: "8px 6px", border: 0, borderRadius: 10, background: "transparent", color: "var(--fc-text)", display: "flex", alignItems: "flex-start", gap: 8, textAlign: "left" }}>
                  <CoreBadge core={core.id} closed={core.closed} />
                  <span style={{ minWidth: 0 }}>
                    <span style={{ ...F.label, display: "block" }}>{core.name}</span>
                    <span style={{ ...F.sub, display: "block", fontSize: 13, marginTop: 3 }}>{core.detail}</span>
                  </span>
                </button>
              ))}
            </div>
            {showQuests && (
              <button
                type="button"
                onClick={() => setQuestsOpen(true)}
                aria-label={`Daily quests, ${questsDone} of 3 done`}
                style={{
                  width: "100%",
                  minHeight: 48,
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: "1px solid var(--fc-border)",
                  background: "var(--fc-surface-2)",
                  color: "var(--fc-text)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <span style={{ display: "inline-flex", gap: 4 }}>
                    {dailyQuests.map((q) => <QuestHexTick key={q.id} done={q.done} size={18} />)}
                  </span>
                  <span style={{ ...F.label }}>Daily quests</span>
                </span>
                <span style={{ ...F.data, fontWeight: 700, color: "var(--fc-accent-text)" }}>{questsDone} of 3 ›</span>
              </button>
            )}
          </section>

          {s.game.lastFreezeNotice && (
            <section className="fc-today-greeting" style={{ ...card, background: "var(--fc-accent-soft)", borderColor: "var(--fc-accent-text)", flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 16 }}>Streak frozen. 1 freeze used, {s.game.lastFreezeNotice.remaining} left.</div>
                <div style={F.sub}>Your streak stayed intact.</div>
              </div>
              <Link to="/streak" className="fc-btn-secondary" style={{ height: 48, padding: "0 16px" }}>View streak</Link>
            </section>
          )}

          {s.game.repairOffer && (
            <section className="fc-today-greeting" style={{ ...card, background: "var(--fc-warn-bg)", borderColor: "var(--fc-warn)", flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 16 }}>Restore your {s.game.repairOffer.previousStreak}-day streak</div>
                <div style={F.sub}>Repair within 48 hours for 200 points.</div>
              </div>
              <Link to="/streak" className="fc-btn" style={{ height: 48, padding: "0 16px" }}>Repair streak</Link>
            </section>
          )}

          {showQuests && !s.game.seenIntros.includes("quests") && (
            <div className="fc-today-greeting">
              <IntroCard
                title="Daily quests unlocked"
                body="Three simple targets built from your own day. Each one awards 20 XP."
                onDismiss={() => s.dismissIntro("quests")}
              />
            </div>
          )}

          <section className="fc-today-next" style={{ ...card, background: allClosed ? "#5802ae" : "#000000", color: "#ffffff", border: "1px solid rgba(255,255,255,0.14)", gap: 12, position: "relative", overflow: "hidden" }} aria-labelledby="next-up-title">
            <span style={{ ...F.label, color: "#e5d4ff", position: "relative" }}>{nextUp.eyebrow}</span>
            <h2 id="next-up-title" style={{ ...F.brand, fontSize: "clamp(32px, 7vw, 44px)", margin: 0, position: "relative" }}>{nextUp.title}</h2>
            <p style={{ margin: 0, ...F.body, color: "#f0f0f0", maxWidth: "52ch", position: "relative" }}>{nextUp.copy}</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", position: "relative" }}>
              <button className="fc-btn-light" onClick={nextUp.action}>{nextUp.cta}</button>
              <Link to="/coach" search={{ q: nextUp.coachPrompt }} style={{ minHeight: 52, padding: "0 18px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.34)", background: "transparent", color: "#ffffff", fontFamily: "var(--fc-font-body)", fontWeight: 700, fontSize: 16, display: "inline-flex", alignItems: "center", textDecoration: "none" }}>Ask Coach</Link>
            </div>
          </section>

          <div className="fc-today-brief"><DailyBriefingCard compact showCoachLink /></div>

          {liveChallenges.length > 0 && (
            <section className="fc-today-greeting" style={card} aria-labelledby="live-ch-title">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <span style={{ ...F.label, color: "var(--fc-accent-text)", display: "inline-flex", alignItems: "center", gap: 6 }}><ChallengeIcon size={16} />Live challenge</span>
                <Link to="/squad" style={{ ...F.data, fontWeight: 700, textDecoration: "none" }}>View in Squad ›</Link>
              </div>
              {liveChallenges.slice(0, 1).map((ch) => (
                <div key={ch.id} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <h2 id="live-ch-title" style={{ ...F.title, fontSize: 20, margin: 0 }}>{ch.title}</h2>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12, ...F.data, fontSize: 14 }}>
                    <span>You: <strong>{ch.myProgress} {ch.unit}</strong></span>
                    <span>{ch.opponentNames[0]?.split(" ")[0] ?? "Opponent"}: <strong>{ch.opponentProgress} {ch.unit}</strong></span>
                  </div>
                  <div style={{ height: 8, borderRadius: 999, background: "var(--fc-track)", overflow: "hidden" }}>
                    <div
                      className="fc-grow"
                      style={{
                        height: "100%",
                        width: `${Math.min(100, Math.round((ch.myProgress / Math.max(1, ch.myProgress + ch.opponentProgress)) * 100))}%`,
                        background: "var(--fc-accent-text)",
                      }}
                    />
                  </div>
                </div>
              ))}
            </section>
          )}

          {showRecap && (
            <section className="fc-today-greeting" style={{ ...card, background: "#000000", color: "#ffffff", border: "1px solid rgba(255,255,255,0.14)" }} aria-labelledby="recap-title">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <span style={{ ...F.label, color: "#e5d4ff" }}>Evening recap</span>
                <Chip color="#5802ae" dark>21:00</Chip>
              </div>
              <h2 id="recap-title" style={{ ...F.title, fontSize: 22, margin: 0 }}>Your day in numbers</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 12 }}>
                <div><span style={F.subDark}>XP today</span><div style={{ ...F.num, fontSize: 24, marginTop: 2 }}>+{xpToday} XP</div></div>
                <div><span style={F.subDark}>Streak</span><div style={{ ...F.num, fontSize: 24, marginTop: 2 }}>{s.game.streakDays} days</div></div>
                {s.game.privacy.leagues && s.game.activeDays >= 3 && (
                  <div><span style={F.subDark}>{s.game.leagueTier} league</span><div style={{ ...F.num, fontSize: 24, marginTop: 2 }}>#{myRank} of 30</div></div>
                )}
              </div>
              {s.game.queuedCelebrations.length > 0 && (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {s.game.queuedCelebrations.map((c) => (
                    <Chip key={c.id} color="#5802ae" dark>
                      {c.kind === "level_up" ? `Reached Level ${c.level}` : c.kind === "perfect_day" ? "Perfect day banked" : `Moved up to ${c.toTier}`}
                    </Chip>
                  ))}
                </div>
              )}
              <p style={{ ...F.subDark, margin: 0 }}>
                Tomorrow's coach tip: start with 40g protein at breakfast and 500 ml water before coffee.
              </p>
            </section>
          )}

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
      <Sheet open={questsOpen} onClose={() => setQuestsOpen(false)} title="Daily quests">
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <p style={{ ...F.sub, margin: 0 }}>Built from your day. +20 XP each.</p>
          {dailyQuests.map((q) => (
            <div key={q.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: 12, borderRadius: 12, border: "1px solid var(--fc-border)", background: "var(--fc-surface-2)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                <QuestHexTick done={q.done} size={22} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>{q.title}</div>
                  <div style={F.sub}>{q.detail}</div>
                </div>
              </div>
              {q.done ? (
                <Chip color="#5802ae">Done</Chip>
              ) : (
                <button
                  type="button"
                  className="fc-btn-secondary"
                  style={{ height: 48, padding: "0 14px", fontSize: 14 }}
                  onClick={() => {
                    setQuestsOpen(false);
                    if (q.action === "water") setWaterOpen(true);
                    else if (q.action === "food") setFoodOpen(true);
                    else void nav({ to: q.route });
                  }}
                >
                  Go
                </button>
              )}
            </div>
          ))}
          <div style={{ ...F.label, marginTop: 6 }}>Weekly quests (+100 XP each)</div>
          {weeklyQuests.map((wq) => (
            <div key={wq.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "10px 12px", borderRadius: 12, border: "1px solid var(--fc-border)" }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 15 }}>{wq.title}</div>
                <div style={F.sub}>{wq.progress} of {wq.target}</div>
              </div>
              <Chip color={wq.done ? "#5802ae" : "#4a4a4a"}>{wq.done ? "Done" : `${wq.progress}/${wq.target}`}</Chip>
            </div>
          ))}
          <Link to="/squad" className="fc-btn" onClick={() => setQuestsOpen(false)}>See all challenges</Link>
        </div>
      </Sheet>
    </div>
  );
}
