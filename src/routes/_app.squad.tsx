import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { FourMark } from "@/components/fc/Brand";
import { EmptyState, F, PageHeader, SegmentedControl, Sheet, body, card } from "@/components/fc/ui";
import { pageHead } from "@/lib/fc/head";
import { useDemo } from "@/lib/fc/store";

export const Route = createFileRoute("/_app/squad")({
  head: pageHead("Squad", "Your level, league, friends and challenges with the 4Core squad."),
  component: Squad,
});

type Segment = "league" | "friends" | "challenges";

function Squad() {
  const s = useDemo();
  const [segment, setSegment] = useState<Segment>("league");
  const [badgesOpen, setBadgesOpen] = useState(false);
  const level = Math.floor(s.xp / 500) + 1;
  const levelXp = s.xp % 500;
  const initials = s.name.split(" ").map((part) => part[0] ?? "").join("").slice(0, 2);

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
                <span style={{ ...F.label, color: "#d8d8d8" }}>You</span>
                <h2 id="you-title" style={{ ...F.title, fontSize: 24, margin: "2px 0 0", whiteSpace: "nowrap" }}>Level {level}</h2>
              </div>
            </div>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, ...F.data, fontSize: 14 }}>
                <span>{levelXp} of 500 XP</span>
                <span>Level {level + 1} next</span>
              </div>
              <div style={{ height: 10, borderRadius: 999, background: "#2a2a2a", overflow: "hidden", marginTop: 8 }}>
                <div className="fc-grow" style={{ height: "100%", width: `${(levelXp / 500) * 100}%`, background: "#9b5cff" }} />
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Link to="/profile" className="fc-btn-light" style={{ minHeight: 48, height: 48, padding: "0 16px", fontSize: 14, background: "transparent", color: "#ffffff", border: "1px solid rgba(255,255,255,0.34)" }}>Profile</Link>
              <button className="fc-btn-light" style={{ minHeight: 48, height: 48, fontSize: 14, background: "transparent", color: "#ffffff", border: "1px solid rgba(255,255,255,0.34)" }} onClick={() => setBadgesOpen(true)}>View badges</button>
            </div>
          </section>

          <div key={segment} className="fc-seg-panel">
            {segment === "league" && (
              <EmptyState title="Your league is next" message="Weekly leagues land in part 2." action={<button className="fc-btn" onClick={() => setSegment("friends")}>Meet your squad</button>} />
            )}
            {segment === "friends" && (
              <EmptyState title="Build your squad" message="Friend requests and activity land in part 2." action={<button className="fc-btn" onClick={() => setSegment("challenges")}>See challenges</button>} />
            )}
            {segment === "challenges" && (
              <EmptyState title="A fresh challenge is coming" message="Squad challenges land in part 2." action={<button className="fc-btn" onClick={() => setSegment("league")}>Back to league</button>} />
            )}
          </div>
        </div>
      </div>
      <Sheet open={badgesOpen} onClose={() => setBadgesOpen(false)} title="Your badges">
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 12 }}>
          <FourMark size={48} color="var(--fc-text)" style={{ opacity: 0.1 }} />
          <p style={{ ...F.body, margin: 0 }}>Your first badges arrive with Squad challenges in part 2.</p>
          <button className="fc-btn" onClick={() => setBadgesOpen(false)}>Got it</button>
        </div>
      </Sheet>
    </div>
  );
}
