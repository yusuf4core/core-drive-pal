import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { DailyBriefingCard } from "@/components/fc/DailyBriefingCard";
import { NotificationBell } from "@/components/fc/NotificationCenter";
import { CaffeineCard, Chip, F, body, card, grid } from "@/components/fc/ui";
import { claimableList, longDate, nextCopy, nextReward, skuById } from "@/lib/fc/data";
import { pageHead } from "@/lib/fc/head";
import { formatCountdown, getTargetedOffers } from "@/lib/fc/offers";
import { computeReadiness, programmeById } from "@/lib/fc/programmes";
import { useCaffeine, useDemo, useTodayLog, useTodayTotals, userAge } from "@/lib/fc/store";

export const Route = createFileRoute("/_app/today")({
  head: pageHead("Today", "Your lifetime points, next reward, caffeine today and training at a glance."),
  component: Today,
});

const link = { alignSelf: "flex-start", height: 44, padding: 0, border: 0, background: "transparent", color: "#5802ae", fontWeight: 600, fontSize: 15, textDecoration: "none", display: "inline-flex", alignItems: "center" } as const;

function greetingText(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

function Today() {
  const s = useDemo();
  const nav = useNavigate();
  const total = useCaffeine();
  const log = useTodayLog();
  const fuel = useTodayTotals();
  const canLog = log.filter((l) => l.kind === "4core" && l.sku);
  const kcalLeft = fuel.targets.kcal - fuel.total.kcal;
  const proteinLeft = Math.max(0, Math.round(fuel.targets.protein - fuel.total.protein));
  const next = nextReward(s.points, s.foundersClaimed);
  const ready = claimableList(s.points, s.claimed, s.foundersClaimed)[0];
  const readiness = computeReadiness(s.readiness);
  const prog = programmeById(s.programmeId);
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 7);
  const sessionsThisWeek = s.workoutLog.filter((w) => w.date >= cutoff.toISOString().slice(0, 10)).length;
  const todaySession = prog.days[sessionsThisWeek % prog.days.length] ?? prog.days[0]!;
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
  const topOffer = offers.find((o) => o.status === "active") ?? offers[0];
  const firstName = s.name.split(" ")[0] ?? s.name;
  const initials = s.name.split(" ").map((w) => w[0] ?? "").join("");
  const dialCirc = 2 * Math.PI * 42;
  const dialOffset = dialCirc * (1 - readiness.score / 100);

  return (
    <div className="fc-page" style={{ background: "#f5f5f5" }}>
      <div style={{ background: "#000000", color: "#ffffff", padding: "clamp(20px, 4vw, 48px)" }}>
        <div style={{ maxWidth: 1120, margin: "0 auto", display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
              <div style={{ ...F.bebas, color: "#b68cff" }}>{longDate()}</div>
              <div style={{ ...F.big, fontSize: "clamp(38px, 8vw, 64px)", lineHeight: 0.9 }}>
                {greetingText()}, {firstName}.
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
              <NotificationBell />
              <Link to="/profile" aria-label="Profile" style={{ width: 44, height: 44, borderRadius: 999, border: "1px solid rgba(255, 255, 255, 0.4)", color: "#ffffff", fontFamily: "'Inter Display', Inter, system-ui, sans-serif", fontWeight: 700, fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none", flexShrink: 0 }}>
                {initials}
              </Link>
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "24px 56px", alignItems: "flex-end", justifyContent: "space-between" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ fontFamily: "'Coolvetica Compressed', Impact, sans-serif", fontWeight: 900, fontSize: "clamp(84px, 15vw, 132px)", lineHeight: 0.84 }}>{s.points}</div>
              <div style={{ ...F.bebas, color: "#bfbfbf" }}>Lifetime points · they never spend</div>
            </div>
            <div style={{ flex: "1 1 260px", maxWidth: 480, minWidth: 0, display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontFamily: "'Bebas Neue', Impact, sans-serif", fontSize: 15, letterSpacing: "0.18em" }}>
                <span style={{ minWidth: 0 }}>Next · {next.title}</span>
                <span style={{ color: "#bfbfbf", whiteSpace: "nowrap" }}>{s.points} / {next.at}</span>
              </div>
              <div style={{ height: 8, borderRadius: 2, background: "#1a1a1a", overflow: "hidden" }}>
                <div className="fc-grow" style={{ height: "100%", width: `${next.pct}%`, background: "#5802ae" }} />
              </div>
              <div style={{ fontSize: 15, lineHeight: 1.45, color: "#e8e8e8", textWrap: "pretty" }}>{nextCopy(s.points, s.foundersClaimed)}</div>
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <Chip color="#bfbfbf">3-week streak</Chip>
            <Chip color="#bfbfbf">{25 + s.scans} cans scanned</Chip>
            <Link
              to="/rewards"
              style={{
                ...F.ocr,
                border: "1px solid #b68cff",
                color: "#ffffff",
                background: "#1a0a2e",
                padding: "4px 10px",
                borderRadius: 2,
                textDecoration: "none",
                whiteSpace: "nowrap",
              }}
            >
              Rewards →
            </Link>
            <Link
              to="/offers"
              style={{
                ...F.ocr,
                border: "1px solid rgba(255,255,255,0.35)",
                color: "#ffffff",
                padding: "4px 10px",
                borderRadius: 2,
                textDecoration: "none",
                whiteSpace: "nowrap",
              }}
            >
              Offers ({offers.filter((o) => o.status === "active").length}) →
            </Link>
          </div>
        </div>
      </div>
      <div style={body}>
        <div style={grid}>
          {ready && (
            <div style={{ gridColumn: "1 / -1", background: "#5802ae", color: "#ffffff", borderRadius: 14, padding: "20px 24px", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "16px 24px" }}>
              <div style={{ flex: "1 1 220px", display: "flex", flexDirection: "column", gap: 4 }}>
                <div style={F.bebas}>Reward ready · {ready.at} points</div>
                <div style={{ ...F.big, fontSize: 36, lineHeight: 0.95 }}>{ready.title}</div>
              </div>
              <button className="fc-btn-light" style={{ padding: "0 24px" }} onClick={() => nav({ to: "/claim/$points", params: { points: String(ready.at) } })}>
                Claim it
              </button>
            </div>
          )}
          <div style={{ gridColumn: "1 / -1" }}>
            <DailyBriefingCard showCoachLink />
          </div>

          <div style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <span style={F.bebas}>Readiness</span>
              <Chip color={readiness.color}>{readiness.label.toLowerCase()}</Chip>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
              <svg width={104} height={104} viewBox="0 0 104 104" aria-label={`Readiness score ${readiness.score} out of 100`}>
                <circle cx={52} cy={52} r={42} fill="none" stroke="#e8e8e8" strokeWidth={10} />
                <circle
                  cx={52}
                  cy={52}
                  r={42}
                  fill="none"
                  stroke={readiness.color}
                  strokeWidth={10}
                  strokeDasharray={dialCirc}
                  strokeDashoffset={dialOffset}
                  strokeLinecap="round"
                  transform="rotate(-90 52 52)"
                />
                <text x={52} y={59} textAnchor="middle" style={{ fontFamily: "'Coolvetica Compressed', Impact, sans-serif", fontWeight: 900, fontSize: 34, fill: "#000000" }}>
                  {readiness.score}
                </text>
              </svg>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, color: "#4a4a4a" }}>
                <div><strong style={{ color: "#000000" }}>{s.readiness.sleepHours}h</strong> sleep</div>
                <div><strong style={{ color: "#000000" }}>{s.readiness.hrvMs}ms</strong> HRV · {s.readiness.restingHr} bpm RHR</div>
                <div>Last load: <strong style={{ color: "#000000" }}>{s.readiness.lastLoad}</strong></div>
              </div>
            </div>
            <Link to="/train" style={link}>Training & readiness →</Link>
          </div>

          <div style={{ ...card, background: "#000000", color: "#ffffff" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <span style={{ ...F.bebas, color: "#b68cff" }}>Today's session</span>
              <Chip color="#bfbfbf">week {s.programmeWeek}</Chip>
            </div>
            <div style={{ ...F.big, fontSize: 38, lineHeight: 0.92 }}>{todaySession.title}</div>
            <div style={{ fontSize: 14, color: "#d8d8d8", lineHeight: 1.45 }}>
              {prog.name} · {todaySession.exercises.length} exercises · {todaySession.estMinutes} min
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: "auto" }}>
              <button
                type="button"
                className="fc-btn-light"
                style={{ height: 44, padding: "0 18px", fontSize: 14 }}
                onClick={() => nav({ to: "/workout/$dayId", params: { dayId: todaySession.id } })}
              >
                Start session
              </button>
              <Link to="/train" style={{ ...link, color: "#b68cff" }}>Full plan →</Link>
            </div>
          </div>

          <div style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <span style={F.bebas}>Fuel today</span>
              <Chip color={s.isTrainingDay ? "#5802ae" : "#4a4a4a"}>{s.isTrainingDay ? "training day" : "rest day"}</Chip>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <div>
                <div style={{ ...F.big, fontSize: 56, lineHeight: 0.85, color: kcalLeft < 0 ? "#eb0448" : "#000000" }}>{Math.abs(kcalLeft)}</div>
                <div style={{ ...F.ocr, color: "#4a4a4a", marginTop: 6 }}>{kcalLeft < 0 ? "kcal over" : "kcal left"}</div>
              </div>
              <div>
                <div style={{ ...F.big, fontSize: 56, lineHeight: 0.85, color: "#5802ae" }}>{proteinLeft}g</div>
                <div style={{ ...F.ocr, color: "#4a4a4a", marginTop: 6 }}>protein left</div>
              </div>
            </div>
            <div style={{ height: 8, borderRadius: 2, background: "#e8e8e8", overflow: "hidden" }}>
              <div className="fc-grow" style={{ height: "100%", width: `${Math.min(100, (fuel.total.kcal / fuel.targets.kcal) * 100)}%`, background: kcalLeft < 0 ? "#eb0448" : "#5802ae" }} />
            </div>
            <div style={{ fontSize: 14, color: "#4a4a4a" }}>
              {fuel.total.kcal} / {fuel.targets.kcal} kcal · {Math.round(fuel.total.protein)} / {fuel.targets.protein}g protein
            </div>
            <Link to="/intake" style={link}>Full fuel →</Link>
          </div>

          {topOffer && (
            <div style={{ ...card, background: "#5802ae", color: "#ffffff" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <span style={F.bebas}>For you</span>
                <Chip color="#ffffff" border="rgba(255,255,255,0.45)">{formatCountdown(topOffer.expiresAt)}</Chip>
              </div>
              <div style={{ ...F.big, fontSize: 38, lineHeight: 0.92 }}>{topOffer.value}</div>
              <div style={{ fontWeight: 700, fontSize: 17, lineHeight: 1.3 }}>{topOffer.title}</div>
              <div style={{ ...F.ocr, fontSize: 10, color: "#e5d4ff" }}>{topOffer.reason}</div>
              <Link to="/offers" style={{ ...link, color: "#ffffff", marginTop: "auto" }}>
                See all offers →
              </Link>
            </div>
          )}

          <CaffeineCard total={total} action={<Link to="/intake" style={link}>Full fuel →</Link>} />
          <div style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <span style={F.bebas}>Today's training</span>
              <span style={{ ...F.ocr, color: "#4a4a4a" }}>{s.apps.apple ? "apple health" : "not connected"}</span>
            </div>
            {s.apps.apple ? (
              <>
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  {[
                    ...canLog.map((l) => ({ t: l.time, k: l.id as string | number, can: l })),
                    { t: "07:45", k: "session", can: null as null | (typeof canLog)[number] },
                  ]
                    .sort((a, b) => a.t.localeCompare(b.t))
                    .map((row) =>
                      row.can ? (
                        <div key={row.k} style={{ display: "flex", gap: 14, alignItems: "center" }}>
                          <span style={{ fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 13, width: 48, color: "#4a4a4a", flexShrink: 0 }}>{row.can.time}</span>
                          <img alt="" src={skuById(row.can.sku!).img} style={{ height: 40, width: "auto" }} />
                          <div style={{ flex: "1 1 0%", minWidth: 0, fontSize: 15 }}>
                            {row.can.name} · {row.can.nutrients.caffeine}mg caffeine
                          </div>
                        </div>
                      ) : (
                        <div key={row.k} style={{ display: "flex", gap: 14, alignItems: "center" }}>
                          <span style={{ fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 13, width: 48, color: "#4a4a4a", flexShrink: 0 }}>07:45</span>
                          <div style={{ width: 17, height: 40, display: "flex", alignItems: "center", justifyContent: "center" }}>
                            <div style={{ width: 10, height: 10, background: "#5802ae", borderRadius: 1 }} />
                          </div>
                          <div style={{ flex: "1 1 0%", fontSize: 15 }}>
                            <strong>Strength</strong> · 58 min · high load
                          </div>
                        </div>
                      ),
                    )}
                </div>
                <div style={{ fontSize: 14, color: "#4a4a4a", lineHeight: 1.45 }}>Can landed 35 minutes before you started.</div>
              </>
            ) : (
              <>
                <div style={{ fontSize: 15, color: "#4a4a4a", lineHeight: 1.45 }}>Connect Apple Health to see today's sessions next to your intake.</div>
                <button className="fc-btn" style={{ alignSelf: "flex-start" }} onClick={() => s.set({ apps: { ...s.apps, apple: true } })}>
                  Connect Apple Health
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
