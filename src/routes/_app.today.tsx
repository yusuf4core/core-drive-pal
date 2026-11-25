import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { DailyBriefingCard } from "@/components/fc/DailyBriefingCard";
import { CaffeineCard, Chip, F, body, card, grid } from "@/components/fc/ui";
import { CoachLabel, coachCaffeine } from "@/components/fc/Coach";
import { ICONS, claimableList, longDate, nextCopy, nextReward, skuById } from "@/lib/fc/data";
import { pageHead } from "@/lib/fc/head";
import { useCaffeine, useDemo, useTodayLog, useTodayTotals } from "@/lib/fc/store";

export const Route = createFileRoute("/_app/today")({
  head: pageHead("Today", "Your lifetime points, next reward, caffeine today and training at a glance."),
  component: Today,
});

const link = { alignSelf: "flex-start", height: 44, padding: 0, border: 0, background: "transparent", color: "#5802ae", fontWeight: 600, fontSize: 15, textDecoration: "none", display: "inline-flex", alignItems: "center" } as const;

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
  const coach = coachCaffeine(total);
  const initials = s.name.split(" ").map((w) => w[0] ?? "").join("");

  return (
    <div className="fc-page" style={{ background: "#f5f5f5" }}>
      <div style={{ background: "#000000", color: "#ffffff", padding: "clamp(20px, 4vw, 48px)" }}>
        <div style={{ maxWidth: 1120, margin: "0 auto", display: "flex", flexDirection: "column", gap: 28 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
            <div style={{ ...F.bebas, color: "#b68cff" }}>{longDate()}</div>
            <Link to="/profile" aria-label="Profile" style={{ width: 44, height: 44, borderRadius: 999, border: "1px solid rgba(255, 255, 255, 0.4)", color: "#ffffff", fontFamily: "'Inter Display', Inter, system-ui, sans-serif", fontWeight: 700, fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none", flexShrink: 0 }}>
              {initials}
            </Link>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "24px 56px", alignItems: "flex-end", justifyContent: "space-between" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ fontFamily: "'Coolvetica Compressed', Impact, sans-serif", fontWeight: 900, fontSize: "clamp(104px, 18vw, 176px)", lineHeight: 0.82 }}>{s.points}</div>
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
          <CaffeineCard total={total} action={<Link to="/intake" style={link}>Full fuel →</Link>} />
          <div style={{ ...card, background: coach.dark ? "#000000" : "#ffffff", color: coach.dark ? "#ffffff" : "#000000", alignSelf: "stretch" }}>
            <CoachLabel icon={ICONS.coach} label="Coach" dark={coach.dark} />
            <div style={{ ...F.big, fontSize: 34, lineHeight: 0.95 }}>{coach.title}</div>
            <div style={{ fontSize: 15, lineHeight: 1.5, textWrap: "pretty" }}>{coach.body}</div>
            <Link to="/train" style={{ ...link, marginTop: "auto", color: coach.dark ? "#b68cff" : "#5802ae" }}>All guidance →</Link>
          </div>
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
