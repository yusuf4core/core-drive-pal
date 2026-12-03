import { useEffect, useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Sheet, F } from "./ui";
import { useDemo, isUnder16 } from "@/lib/fc/store";
import { badgeCount, type GroupLeaderAward } from "@4core/core/game";
import "./groups.css";

export function Crown({ size = 18 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="m3 6 5 4 4-7 4 7 5-4-3 12H6L3 6Z"/><path d="M6 21h12"/></svg>;
}
export function LeaderHex({ size = 140 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 160 170" role="img" aria-label="Group leader crown badge"><path d="M80 4 153 46v80l-73 42-73-42V46Z" fill="var(--fc-accent)"/><path d="m36 62 25 20 19-35 19 35 25-20-14 57H50L36 62Z" fill="none" stroke="var(--fc-badge-ink)" strokeWidth="5" strokeLinejoin="round"/><path d="M50 132h60" stroke="var(--fc-badge-ink)" strokeWidth="5"/></svg>;
}
export function LeaderChip() { return <span className="fc-group-chip"><Crown/>Group leader</span>; }
export function awardDates(award: GroupLeaderAward) {
  const date = (at: number) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric" }).format(at);
  return `${date(award.start)} to ${date(award.end)}`;
}
export function GroupLeaderCelebration() {
  const s = useDemo();
  const [ready, setReady] = useState(false);
  const award = !isUnder16(s.dob) ? s.game.leaderBadges?.find((b) => !b.seen) : undefined;
  useEffect(() => { s.settleGroupLeaders(); setReady(true); const unsubscribe = useDemo.subscribe((next, previous) => { if (next.game.xpLedger !== previous.game.xpLedger) next.settleGroupLeaders(); }); const timer = window.setInterval(() => useDemo.getState().settleGroupLeaders(), 30_000); return () => { unsubscribe(); window.clearInterval(timer); }; }, []);
  useEffect(() => { if (!ready || !award) return; const previous = document.body.style.overflow; document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = previous; }; }, [ready, award?.id]);
  useEffect(() => { if (!ready || !award) return; const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") s.seeLeaderBadge(award.id); }; window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey); }, [ready, award?.id]);
  if (!ready || !award) return null;
  const count = badgeCount(s.game, "group-leader");
  const ordinal = `${count}${count % 100 >= 11 && count % 100 <= 13 ? "th" : count % 10 === 1 ? "st" : count % 10 === 2 ? "nd" : count % 10 === 3 ? "rd" : "th"}`;
  return <div className="fc-leader-overlay" role="dialog" aria-modal="true" aria-labelledby="leader-title"><div className="fc-leader-content">
    <div className="fc-leader-confetti" aria-hidden>{Array.from({length:24},(_,i) => <i key={i} style={{ "--i": i } as CSSProperties}/>)}</div>
    <LeaderHex/><h1 id="leader-title">Group leader</h1><p>You earned the most XP in {award.groupName} over the last 48 hours</p><div className="fc-leader-number">{award.xp} <span style={{fontSize:24}}>XP</span></div><p>Your {ordinal} Group leader badge</p><span className="fc-group-chip">+25 XP earned</span>
    <div className="fc-group-actions"><Button asChild className="fc-btn"><Link to="/leader/$id" params={{id:award.id}} onClick={() => s.seeLeaderBadge(award.id)}>Share</Link></Button><Button className="fc-btn-secondary" onClick={() => s.seeLeaderBadge(award.id)}>Done</Button></div>
  </div></div>;
}
export function LeaderBadgeCollection() {
  const s = useDemo();
  const [open,setOpen] = useState(false);
  const awards = s.game.leaderBadges ?? [];
  if (isUnder16(s.dob)) return null;
  return <><Button aria-label={`Group leader, ${awards.length} badges`} className="fc-group-row" variant="ghost" onClick={() => setOpen(true)}><span style={{display:"flex",alignItems:"center",gap:12}}><LeaderHex size={38}/>Group leader</span><span className="fc-group-chip">x {awards.length}</span></Button>
    <Sheet open={open} onClose={() => setOpen(false)} title="Group leader"><div className="fc-group-stack"><div style={{textAlign:"center"}}><LeaderHex size={90}/><h3 style={F.title}>{awards.length} Group leader {awards.length === 1 ? "badge" : "badges"}</h3></div>{awards.length === 0 && <p>Earn the most group XP over 48 hours to win.</p>}{[...awards].reverse().map((award) => <div key={award.id} className="fc-group-stack"><strong>{award.groupName}</strong><span style={F.sub}>{awardDates(award)} · {award.xp} XP</span><div className="fc-group-actions"><Button asChild className="fc-btn"><Link to="/leader/$id" params={{id:award.id}} onClick={() => setOpen(false)}>Share</Link></Button><Button className="fc-btn-secondary" onClick={() => {setOpen(false);s.replayLeaderBadge(award.id);}}>Replay badge</Button></div></div>)}</div></Sheet>
  </>;
}
