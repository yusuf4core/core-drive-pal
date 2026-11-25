import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { NotificationBell } from "@/components/fc/NotificationCenter";
import { Chip, F } from "@/components/fc/ui";
import { rewardAt, thresholds } from "@/lib/fc/data";
import { pageHead } from "@/lib/fc/head";
import { getTargetedOffers } from "@/lib/fc/offers";
import { useDemo, userAge } from "@/lib/fc/store";

export const Route = createFileRoute("/_app/rewards")({
  head: pageHead("Rewards", "Lifetime points that never spend, the Founders Package and every reward on the ladder."),
  component: Rewards,
});

function Rewards() {
  const s = useDemo();
  const nav = useNavigate();
  const list = thresholds(Math.max(s.points, 900));
  const nextAt = list.find((t) => t > s.points);
  const toFounders = Math.max(0, 300 - s.points);
  const foundersLeft = 300 - s.foundersClaimed;
  const activeOffersCount = getTargetedOffers({
    points: s.points,
    foundersClaimed: s.foundersClaimed,
    scans: s.scans,
    log: s.log,
    workoutLog: s.workoutLog,
    age: userAge(s.dob),
    dob: s.dob,
    marketingConsent: s.consents.marketing,
    redeemedIds: s.redeemedOffers,
  }).filter((o) => o.status === "active").length;

  return (
    <div className="fc-page" style={{ background: "#000000", color: "#ffffff", padding: "clamp(20px, 4vw, 48px)", minHeight: "100dvh" }}>
      <div style={{ maxWidth: 1120, margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))", gap: "32px 56px", alignItems: "start" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 24, minWidth: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <div style={{ ...F.bebas, color: "#b68cff" }}>Rewards</div>
            <NotificationBell />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ fontFamily: "'Coolvetica Compressed', Impact, sans-serif", fontWeight: 900, fontSize: "clamp(104px, 18vw, 176px)", lineHeight: 0.82 }}>{s.points}</div>
            <div style={{ ...F.bebas, color: "#bfbfbf" }}>Lifetime points</div>
          </div>
          <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5, color: "#e8e8e8", maxWidth: "46ch" }}>Points never spend. Claiming a reward takes nothing off. They keep climbing to the next one.</p>
          <div style={{ background: "#1a1a1a", borderRadius: 14, padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontFamily: "'Bebas Neue', Impact, sans-serif", fontSize: 15, letterSpacing: "0.18em" }}>
              <span>Founders Package</span>
              <span style={{ color: "#bfbfbf", whiteSpace: "nowrap" }}>{s.foundersClaimed} / 300 claimed</span>
            </div>
            <div style={{ height: 8, borderRadius: 2, background: "#000000", overflow: "hidden" }}>
              <div className="fc-grow" style={{ height: "100%", width: `${(s.foundersClaimed / 300) * 100}%`, background: "#5802ae" }} />
            </div>
            <div style={{ fontSize: 14, color: "#bfbfbf" }}>
              {foundersLeft > 0 ? `${foundersLeft} slots left. ` : "All founders slots are gone. "}
              {toFounders > 0 ? `${toFounders} points to go for you.` : s.claimed.includes(300) ? "You've claimed yours." : "Yours is ready to claim."}
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <Chip color="#bfbfbf">10 pts per scan</Chip>
            <Chip color="#bfbfbf">one award per code</Chip>
            <Chip color="#bfbfbf">50 pts a day max</Chip>
          </div>
          <Link
            to="/offers"
            style={{
              background: "#5802ae",
              color: "#ffffff",
              borderRadius: 14,
              padding: "18px 20px",
              textDecoration: "none",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 16,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span style={F.bebas}>Member offers</span>
              <span style={{ fontWeight: 700, fontSize: 16 }}>{activeOffersCount} active offers for you</span>
            </div>
            <span style={{ ...F.ocr, color: "#ffffff" }}>View →</span>
          </Link>
        </div>
        <div style={{ position: "relative", minWidth: 0 }}>
          <div style={{ position: "absolute", left: 11, top: 24, bottom: 24, width: 2, background: "#1a1a1a" }} />
          {list.map((at) => {
            const r = rewardAt(at, s.foundersClaimed);
            const reached = at <= s.points;
            const isNext = at === nextAt;
            const claimed = s.claimed.includes(at);
            const dim = !reached && !isNext;
            const rem = at - s.points;
            return (
              <div key={at} style={{ position: "relative", display: "flex", gap: 20, padding: "18px 0" }}>
                <div style={{ flex: "0 0 auto", width: 24, display: "flex", justifyContent: "center", paddingTop: 10 }}>
                  <div style={{ width: 14, height: 14, borderRadius: 2, transform: "rotate(45deg)", background: reached ? "#5802ae" : "#000000", border: `2px solid ${reached ? "#5802ae" : isNext ? "#ffffff" : "#4a4a4a"}` }} />
                </div>
                <div style={{ flex: "1 1 0%", minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
                    <span style={{ ...F.big, fontSize: 44, lineHeight: 0.9, color: dim ? "#bfbfbf" : "#ffffff" }}>{at.toLocaleString("en-GB")}</span>
                    <span style={{ fontFamily: "'Bebas Neue', Impact, sans-serif", fontSize: 15, letterSpacing: "0.18em", color: dim ? "#bfbfbf" : "#ffffff" }}>{r.title}</span>
                  </div>
                  {r.desc && <div style={{ fontSize: 14, lineHeight: 1.45, color: "#bfbfbf", textWrap: "pretty" }}>{r.desc}</div>}
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 4 }}>
                    {reached && r.kind !== "raffle" && !claimed && (
                      <button className="fc-btn" style={{ height: 44, padding: "0 20px", fontSize: 15 }} onClick={() => nav({ to: "/claim/$points", params: { points: String(at) } })}>
                        Claim
                      </button>
                    )}
                    {claimed && <Chip color="#56d402">claimed</Chip>}
                    {reached && r.kind === "raffle" && <Chip color="#56d402">entered</Chip>}
                    {isNext && <Chip color="#ffffff">{rem} pts · {Math.ceil(rem / 10)} scans</Chip>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
