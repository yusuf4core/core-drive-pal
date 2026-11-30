import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { FourMark } from "@/components/fc/Brand";
import { HexBadge, IntroCard, LeagueTierBadge, QuestHexTick, leagueHeaderStyle } from "@/components/fc/GameVisuals";
import { Chip, EmptyState, F, PageHeader, SegmentedControl, Sheet, body, card } from "@/components/fc/ui";
import { useCoachContext } from "@/lib/fc/coach-context";
import {
  BADGES,
  buildDailyQuests,
  buildWeeklyQuests,
  levelFromXp,
  rankedLeague,
  type BadgeFamily,
} from "@/lib/fc/game";
import { todayKey } from "@/lib/fc/data";
import { pageHead } from "@/lib/fc/head";
import { useDemo } from "@/lib/fc/store";

export const Route = createFileRoute("/_app/squad")({
  head: pageHead("Squad", "Your level, league, friends and challenges with the 4Core squad."),
  component: Squad,
});

type Segment = "league" | "friends" | "challenges";
const BADGE_FAMILIES: BadgeFamily[] = ["Consistency", "Strength", "Fuel", "Explorer", "Social"];

function Squad() {
  const s = useDemo();
  const ctx = useCoachContext();
  const [segment, setSegment] = useState<Segment>("league");
  const [badgesOpen, setBadgesOpen] = useState(false);
  const game = s.game;
  const lvl = levelFromXp(game.xp);
  const initials = s.name.split(" ").map((part) => part[0] ?? "").join("").slice(0, 2);
  const ranked = rankedLeague(game.leagueMembers);
  const me = ranked.find((m) => m.isUser);
  const tierStyle = leagueHeaderStyle(game.leagueTier);
  const leagueUnlocked = game.activeDays >= 3;
  const today = todayKey();
  const todayLog = s.log.filter((e) => e.date === today);
  const canCount = todayLog.filter((e) => e.kind === "4core").reduce((acc, e) => acc + e.qty, 0);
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
  const weeklyQuests = buildWeeklyQuests({
    sessionsThisWeek: ctx.sessions.doneThisWeek,
    trainingDaysTarget: s.profile.trainingDays,
    proteinDaysHit: s.weekHistory.filter((d) => d.protein >= ctx.target.protein * 0.9).length + (ctx.consumed.protein >= ctx.target.protein ? 1 : 0),
  });
  const communityPct = Math.min(100, Math.round((game.communityProgress / game.communityTarget) * 100));

  const inviteFriend = () => {
    s.inviteDemoFriend();
    toast.success("Friend joined your squad (+100 XP)");
  };

  return (
    <div className="fc-page" style={{ background: "var(--fc-bg)" }}>
      <PageHeader title="Squad" />
      <SegmentedControl
        ariaLabel="Squad sections"
        value={segment}
        onChange={setSegment}
        options={[{ id: "league", label: "League" }, { id: "friends", label: "Friends" }, { id: "challenges", label: "Challenges" }]}
      />
      <div style={body}>
        <div className="fc-squad-grid">
          <section style={{ ...card, background: "#000000", color: "#ffffff", borderColor: "rgba(255,255,255,0.14)" }} aria-labelledby="you-title">
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ width: 52, height: 52, borderRadius: 999, background: "#5802ae", display: "inline-flex", alignItems: "center", justifyContent: "center", ...F.data, fontSize: 16, fontWeight: 700 }}>{initials}</span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <span style={{ ...F.label, color: "#e5d4ff" }}>{lvl.title}</span>
                <h2 id="you-title" style={{ ...F.title, fontSize: 26, margin: "2px 0 0", whiteSpace: "nowrap" }}>Level {lvl.level}</h2>
              </div>
              <Link
                to="/profile"
                aria-label="Open Profile settings"
                style={{ width: 48, height: 48, borderRadius: 999, border: "1px solid rgba(255,255,255,0.28)", color: "#ffffff", display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none", flexShrink: 0 }}
              >
                <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1z" />
                </svg>
              </Link>
            </div>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, ...F.data, fontSize: 14 }}>
                <span>{lvl.progressXp.toLocaleString("en-GB")} of {lvl.neededXp.toLocaleString("en-GB")} XP</span>
                <span>Level {lvl.level + 1} next</span>
              </div>
              <div style={{ height: 10, borderRadius: 999, background: "#2a2a2a", overflow: "hidden", marginTop: 8 }}>
                <div className="fc-grow" style={{ height: "100%", width: `${lvl.pct}%`, background: "#9b5cff" }} />
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link to="/streak" className="fc-btn-light" style={{ minHeight: 48, height: 48, padding: "0 16px", fontSize: 14, background: "transparent", color: "#ffffff", border: "1px solid rgba(255,255,255,0.34)" }}>
                {game.streakDays}d streak
              </Link>
              <button
                type="button"
                className="fc-btn-light"
                style={{ minHeight: 48, height: 48, padding: "0 16px", fontSize: 14, background: "transparent", color: "#ffffff", border: "1px solid rgba(255,255,255,0.34)" }}
                onClick={() => setBadgesOpen(true)}
              >
                {game.badges.length} badges
              </button>
            </div>
          </section>

          <div key={segment} className="fc-seg-panel" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {segment === "league" && !game.privacy.leagues && (
              <EmptyState
                title="Leagues are switched off"
                message="Turn weekly leagues back on in Privacy and sharing whenever you want."
                action={<Link to="/profile" search={{ view: "privacy" }} className="fc-btn">Privacy and sharing</Link>}
              />
            )}

            {segment === "league" && game.privacy.leagues && !leagueUnlocked && (
              <EmptyState
                title="Leagues unlock after 3 active days"
                message={`You have ${game.activeDays} of 3 active days. Keep logging to join Bronze league.`}
                action={<Link to="/today" className="fc-btn">Back to Today</Link>}
              />
            )}

            {segment === "league" && game.privacy.leagues && leagueUnlocked && (
              <>
                {!game.seenIntros.includes("leagues") && (
                  <IntroCard
                    title="Weekly leagues unlocked"
                    body="Ranked by weekly XP only, never weight or calories. Top 7 move up every Sunday at 20:00."
                    onDismiss={() => s.dismissIntro("leagues")}
                  />
                )}

                {game.sundayResult && !game.sundayResult.seen && game.sundayResult.outcome !== "promoted" && (
                  <section style={card}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                      <span style={F.label}>Sunday league result</span>
                      <Chip color="#4a4a4a">#{game.sundayResult.rank}</Chip>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 18 }}>
                      {game.sundayResult.outcome === "stayed"
                        ? `Stayed in ${game.sundayResult.toTier} league.`
                        : `Moved to ${game.sundayResult.toTier} league for this week.`}
                    </div>
                    <button type="button" className="fc-btn-secondary" style={{ alignSelf: "flex-start" }} onClick={() => s.dismissSundayResult()}>
                      Dismiss
                    </button>
                  </section>
                )}

                <section style={{ ...card, background: tierStyle.bg, color: tierStyle.fg, borderColor: tierStyle.border, gap: 12 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <LeagueTierBadge tier={game.leagueTier} size={48} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                        <h3 style={{ ...F.title, fontSize: 24, margin: 0 }}>{game.leagueTier} league</h3>
                        <span style={{ ...F.data, color: tierStyle.sub, fontWeight: 600 }}>Demo league data</span>
                      </div>
                      <div style={{ ...F.subDark, color: tierStyle.sub, marginTop: 2 }}>
                        #{me?.rank ?? 6} of {ranked.length} · {game.weeklyXp} weekly XP
                      </div>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <Chip color="#ffffff" border="rgba(255,255,255,0.4)" dark>Resets Mon 00:00</Chip>
                    <Chip color="#ffffff" border="rgba(255,255,255,0.4)" dark>Locks Sun 20:00</Chip>
                    <Chip color="#ffffff" border="rgba(255,255,255,0.4)" dark>Top 3: 30 / 20 / 10 pts</Chip>
                  </div>
                </section>

                <section style={{ ...card, padding: 0, gap: 0, overflow: "hidden" }} aria-label="League standings">
                  {ranked.map((member) => {
                    const showPromoHeader = member.rank === 1;
                    const showSafeHeader = member.rank === 8;
                    const showDemoteHeader = member.rank === ranked.length - 4 && game.leagueTier !== "Bronze";
                    const ptsBadge = member.rank === 1 ? "+30 pts" : member.rank === 2 ? "+20 pts" : member.rank === 3 ? "+10 pts" : null;
                    return (
                      <div key={member.id}>
                        {showPromoHeader && (
                          <div style={{ padding: "8px 16px", background: "var(--fc-accent-soft)", color: "var(--fc-accent-text)", ...F.data, fontWeight: 700 }}>
                            Promotion zone · Top 7 move up
                          </div>
                        )}
                        {showSafeHeader && (
                          <div style={{ padding: "8px 16px", background: "var(--fc-surface-2)", color: "var(--fc-text-muted)", ...F.data, fontWeight: 600 }}>
                            Safe zone
                          </div>
                        )}
                        {showDemoteHeader && (
                          <div style={{ padding: "8px 16px", background: "var(--fc-danger-bg)", color: "var(--fc-danger)", ...F.data, fontWeight: 700 }}>
                            Demotion zone · Bottom 5 move down
                          </div>
                        )}
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 12,
                            padding: "11px 16px",
                            borderTop: "1px solid var(--fc-border)",
                            background: member.isUser ? "var(--fc-accent-soft)" : "transparent",
                          }}
                        >
                          <span style={{ ...F.data, width: 28, fontWeight: 800, color: member.rank <= 7 ? "var(--fc-accent-text)" : "var(--fc-text-muted)" }}>
                            {member.rank}
                          </span>
                          <span style={{ width: 34, height: 34, borderRadius: 999, background: member.isUser ? "#5802ae" : "var(--fc-surface-2)", color: member.isUser ? "#ffffff" : "var(--fc-text)", display: "inline-flex", alignItems: "center", justifyContent: "center", ...F.data, fontWeight: 700, flexShrink: 0 }}>
                            {member.initials}
                          </span>
                          <span style={{ flex: 1, minWidth: 0, fontWeight: member.isUser ? 700 : 600, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {member.name}
                          </span>
                          {ptsBadge && <Chip color="#5802ae">{ptsBadge}</Chip>}
                          <span style={{ ...F.data, fontWeight: 700, fontSize: 14 }}>{member.weeklyXp} XP</span>
                        </div>
                      </div>
                    );
                  })}
                </section>
              </>
            )}

            {segment === "friends" && (
              <>
                <section style={card}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                    <div>
                      <h3 style={{ ...F.title, fontSize: 20, margin: 0 }}>Your squad</h3>
                      <p style={{ ...F.sub, margin: "4px 0 0" }}>Food and body data are never shared.</p>
                    </div>
                    <button type="button" className="fc-btn" onClick={inviteFriend}>Invite friend (+100 XP)</button>
                  </div>
                  {game.friends.length === 0 ? (
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 8 }}>
                      <FourMark size={40} color="var(--fc-text)" style={{ opacity: 0.1 }} />
                      <div style={F.sub}>No squad mates yet. Invite a friend to earn 100 XP when they join.</div>
                    </div>
                  ) : (
                    <div>
                      {game.friends.map((fr) => (
                        <div key={fr.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 0", borderTop: "1px solid var(--fc-border)" }}>
                          <span style={{ width: 40, height: 40, borderRadius: 999, background: "var(--fc-surface-2)", display: "inline-flex", alignItems: "center", justifyContent: "center", ...F.data, fontWeight: 700 }}>{fr.initials}</span>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 700, fontSize: 16 }}>{fr.name}</div>
                            <div style={F.sub}>Level {fr.level} · {fr.streak}d streak</div>
                          </div>
                          <Chip color={fr.activeToday ? "#5802ae" : "#4a4a4a"}>{fr.activeToday ? "Active today" : "Resting"}</Chip>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}

            {segment === "challenges" && (
              <>
                <section style={{ ...card, background: "#5802ae", color: "#ffffff", border: 0 }}>
                  <span style={{ ...F.label, color: "#e5d4ff" }}>Monthly community challenge</span>
                  <h3 style={{ ...F.brand, fontSize: 32, margin: 0 }}>25,000 sessions together.</h3>
                  <p style={{ ...F.body, color: "#f5eeff", margin: 0 }}>
                    When the 4Core squad hits this shared goal, 4Core makes a donation to the 4Core Foundation to back community youth training.
                  </p>
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", ...F.data, fontSize: 14, color: "#ffffff" }}>
                      <span>{game.communityProgress.toLocaleString("en-GB")} sessions</span>
                      <span>{communityPct}%</span>
                    </div>
                    <div style={{ height: 10, borderRadius: 999, background: "rgba(255,255,255,0.24)", overflow: "hidden", marginTop: 6 }}>
                      <div className="fc-grow" style={{ height: "100%", width: `${communityPct}%`, background: "#ffffff" }} />
                    </div>
                  </div>
                </section>

                <section style={card}>
                  <h3 style={{ ...F.title, fontSize: 20, margin: 0 }}>Daily quests</h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {dailyQuests.map((q) => (
                      <div key={q.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "10px 0", borderTop: "1px solid var(--fc-border)" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                          <QuestHexTick done={q.done} size={20} />
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 16 }}>{q.title}</div>
                            <div style={F.sub}>{q.detail}</div>
                          </div>
                        </div>
                        <Chip color={q.done ? "#5802ae" : "#4a4a4a"}>{q.done ? "+20 XP" : "20 XP"}</Chip>
                      </div>
                    ))}
                  </div>
                </section>

                <section style={card}>
                  <h3 style={{ ...F.title, fontSize: 20, margin: 0 }}>Weekly quests</h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {weeklyQuests.map((wq) => (
                      <div key={wq.id} style={{ padding: "10px 0", borderTop: "1px solid var(--fc-border)" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                          <span style={{ fontWeight: 700, fontSize: 16 }}>{wq.title}</span>
                          <Chip color={wq.done ? "#5802ae" : "#4a4a4a"}>{wq.progress} / {wq.target}</Chip>
                        </div>
                        <div style={{ height: 8, borderRadius: 999, background: "var(--fc-track)", overflow: "hidden", marginTop: 8 }}>
                          <div className="fc-grow" style={{ height: "100%", width: `${Math.round((wq.progress / wq.target) * 100)}%`, background: "var(--fc-accent-text)" }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}
          </div>
        </div>
      </div>
      <Sheet open={badgesOpen} onClose={() => setBadgesOpen(false)} title={`Badges (${game.badges.length} of ${BADGES.length})`}>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {game.badges.length === 0 ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 12 }}>
              <FourMark size={44} color="var(--fc-text)" style={{ opacity: 0.1 }} />
              <p style={{ ...F.body, margin: 0 }}>Your first badge unlocks as soon as you finish a workout or 7-day streak.</p>
            </div>
          ) : null}
          {BADGE_FAMILIES.map((family) => {
            const items = BADGES.filter((b) => b.family === family);
            return (
              <div key={family}>
                <div style={{ ...F.label, marginBottom: 10 }}>{family}</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 10 }}>
                  {items.map((badge) => {
                    const earned = game.badges.includes(badge.id);
                    return (
                      <div
                        key={badge.id}
                        style={{
                          padding: 12,
                          borderRadius: 12,
                          border: `1px solid ${earned ? "var(--fc-accent-text)" : "var(--fc-border)"}`,
                          background: earned ? "var(--fc-accent-soft)" : "var(--fc-surface-2)",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          textAlign: "center",
                          gap: 8,
                        }}
                      >
                        <HexBadge earned={earned} size={52} label={`${badge.name}, ${earned ? "earned" : "locked"}`} />
                        <div style={{ fontWeight: 700, fontSize: 14, lineHeight: 1.25 }}>{badge.name}</div>
                        <div style={{ ...F.sub, fontSize: 13 }}>{badge.how}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </Sheet>
    </div>
  );
}
