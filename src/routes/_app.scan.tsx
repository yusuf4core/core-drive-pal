import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CaffeineBar, Chip, F } from "@/components/fc/ui";
import { SKUS, caffeineState, rewardAt, skuById } from "@/lib/fc/data";
import { pageHead } from "@/lib/fc/head";
import { useCaffeine, useDemo, type ScanResult } from "@/lib/fc/store";

export const Route = createFileRoute("/_app/scan")({
  head: pageHead("Scan", "Open a can and scan the code under the tab of your 4Core can to bank points."),
  component: Scan,
});

type Phase = { k: "aim" } | { k: "checking"; sku: string; rescan: boolean } | { k: "result"; sku: string; r: ScanResult };

function Scan() {
  const nav = useNavigate();
  const scan = useDemo((s) => s.scan);
  const points = useDemo((s) => s.points);
  const founders = useDemo((s) => s.foundersClaimed);
  const total = useCaffeine();
  const [phase, setPhase] = useState<Phase>({ k: "aim" });
  const [manual, setManual] = useState(false);
  const [code, setCode] = useState("");

  useEffect(() => {
    if (phase.k !== "checking") return;
    const t = setTimeout(() => setPhase({ k: "result", sku: phase.sku, r: scan(phase.sku, phase.rescan) }), 1100);
    return () => clearTimeout(t);
  }, [phase, scan]);

  const start = (sku: string, rescan = false) => setPhase({ k: "checking", sku, rescan });

  return (
    <div className="fc-page" style={{ background: "#000000", color: "#ffffff", padding: "clamp(20px, 4vw, 48px)", minHeight: "calc(100dvh - 68px)" }}>
      <div style={{ width: "100%", maxWidth: 520, margin: "0 auto", display: "flex", flexDirection: "column", gap: 24 }}>
        {phase.k === "aim" && (
          <div key="aim" className="fc-page" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ ...F.bebas, color: "#b68cff" }}>Scan</div>
              <div style={{ ...F.big, fontSize: "clamp(48px, 10vw, 72px)" }}>Open the can.</div>
              <div style={{ fontSize: 15, color: "#e8e8e8" }}>Point at the code under the tab, on the inside of the lid.</div>
            </div>
            <div style={{ position: "relative", width: "100%", maxWidth: 340, aspectRatio: "1 / 1", margin: "0 auto", borderRadius: 14, background: "#0a0a0a", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
              <div style={{ position: "absolute", inset: 24, border: "2px solid #5802ae", borderRadius: 4, clipPath: "polygon(0 0, 22% 0, 22% 3px, 3px 3px, 3px 22%, 0 22%, 0 78%, 3px 78%, 3px calc(100% - 3px), 22% calc(100% - 3px), 22% 100%, 78% 100%, 78% calc(100% - 3px), calc(100% - 3px) calc(100% - 3px), calc(100% - 3px) 78%, 100% 78%, 100% 22%, calc(100% - 3px) 22%, calc(100% - 3px) 3px, 78% 3px, 78% 0, 100% 0, 100% 100%, 0 100%)" }} />
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, color: "#4a4a4a", fontFamily: "OCR-A, ui-monospace, monospace", letterSpacing: "0.12em" }}>
                <span style={{ fontSize: 18 }}>7QK2 M9XF 4TJ8</span>
                <span style={{ fontSize: 11 }}>L2609 · 17.09.27</span>
              </div>
            </div>
            {manual ? (
              <form onSubmit={(e) => { e.preventDefault(); if (code.trim()) start("citrus-high"); }} style={{ display: "flex", gap: 10 }}>
                <input aria-label="Can code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="7QK2 M9XF 4TJ8" style={{ flex: 1, minWidth: 0, height: 52, border: "1px solid rgba(255, 255, 255, 0.16)", borderRadius: 8, background: "#1a1a1a", color: "#ffffff", fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 16, padding: "0 14px" }} />
                <button type="submit" className="fc-btn" disabled={!code.trim()} style={{ padding: "0 20px" }}>Check</button>
              </form>
            ) : (
              <button onClick={() => setManual(true)} style={{ alignSelf: "center", height: 44, padding: "0 12px", border: 0, background: "transparent", color: "#bfbfbf", fontSize: 15 }}>
                Can't scan? Enter the code
              </button>
            )}
            <div style={{ border: "1px dashed rgba(255, 255, 255, 0.16)", borderRadius: 14, padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ ...F.ocr, color: "#bfbfbf" }}>demo · tap the can in your hand</div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                {SKUS.filter((k) => k.launched).map((k) => (
                  <button key={k.id} aria-label={k.name} onClick={() => start(k.id)} style={{ flex: "1 1 72px", height: 112, border: "1px solid rgba(255, 255, 255, 0.16)", borderRadius: 8, background: "#0a0a0a", display: "flex", alignItems: "center", justifyContent: "center", padding: 8 }}>
                    <img alt="" src={k.img} style={{ height: "100%", width: "auto" }} />
                  </button>
                ))}
              </div>
              <button onClick={() => start("citrus-high", true)} style={{ height: 44, border: "1px solid rgba(255, 255, 255, 0.16)", borderRadius: 8, background: "transparent", color: "#ffffff", fontSize: 14 }}>
                Re-scan a code already used
              </button>
            </div>
          </div>
        )}

        {phase.k === "checking" && (
          <div key="chk" className="fc-page" style={{ minHeight: 420, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20 }}>
            <svg width="120" height="132" viewBox="0 0 24 26" fill="none" aria-hidden>
              <path className="fc-hex" d="M12 1.5l9.5 5.5v12L12 24.5 2.5 19V7z" stroke="#5802ae" strokeWidth="1.2" strokeLinejoin="round" pathLength={60} />
              <path d="M13.2 6.5 8.5 14h3.3l-1 5.5 4.7-7.5h-3.3z" fill="#ffffff" />
            </svg>
            <div style={{ ...F.ocr, fontSize: 13, color: "#bfbfbf" }}>checking code…</div>
          </div>
        )}

        {phase.k === "result" && <Result key="res" sku={phase.sku} r={phase.r} total={total} points={points} founders={founders} onAgain={() => setPhase({ k: "aim" })} onDone={() => nav({ to: "/today" })} onClaim={(at) => nav({ to: "/claim/$points", params: { points: String(at) } })} />}
      </div>
    </div>
  );
}

function Result({ sku, r, total, points, founders, onAgain, onDone, onClaim }: { sku: string; r: ScanResult; total: number; points: number; founders: number; onAgain: () => void; onDone: () => void; onClaim: (at: number) => void }) {
  const k = skuById(sku);
  const st = caffeineState(total);
  return (
    <div className="fc-page" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", gap: 20, alignItems: "center" }}>
        <img alt="" src={k.img} style={{ height: 140, width: "auto", flexShrink: 0 }} />
        <div style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
          <div style={{ ...F.bebas, color: "#b68cff" }}>{k.name} · {k.stim}-stim</div>
          <div style={{ ...F.big, fontSize: "clamp(64px, 16vw, 96px)", color: r.pts ? "#ffffff" : "#bfbfbf" }}>+{r.pts} pts</div>
          {r.queued && <Chip color="#bfbfbf" style={{ alignSelf: "flex-start" }}>queued · checks when online</Chip>}
        </div>
      </div>
      <div style={{ fontSize: 17, lineHeight: 1.5, color: "#e8e8e8" }}>{r.msg}</div>
      <div style={{ ...F.ocr, color: "#bfbfbf" }}>{points} lifetime points</div>
      {r.unlocked && (
        <div style={{ background: "#5802ae", borderRadius: 14, padding: "20px 24px", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "16px 24px" }}>
          <div style={{ flex: "1 1 200px", display: "flex", flexDirection: "column", gap: 4 }}>
            <div style={F.bebas}>Unlocked · {r.unlocked} points</div>
            <div style={{ ...F.big, fontSize: 32, lineHeight: 0.95 }}>{rewardAt(r.unlocked, founders).title}</div>
          </div>
          {rewardAt(r.unlocked, founders).kind === "raffle" ? (
            <Chip color="#56d402">entered</Chip>
          ) : (
            <button className="fc-btn-light" style={{ padding: "0 24px" }} onClick={() => onClaim(r.unlocked!)}>Claim</button>
          )}
        </div>
      )}
      <div style={{ background: "#ffffff", color: "#000000", borderRadius: 14, padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
          <span style={F.bebas}>Caffeine today</span>
          <span style={{ fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 13 }}>{total} / 400mg</span>
        </div>
        <CaffeineBar total={total} />
        {total >= 300 ? (
          <div style={{ background: st.color, color: "#ffffff", borderRadius: 8, padding: "10px 12px", fontSize: 14, lineHeight: 1.45 }}>{st.msg}</div>
        ) : (
          <div style={{ fontSize: 14, lineHeight: 1.45 }}>{st.msg}</div>
        )}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <button onClick={onAgain} style={{ height: 52, border: "1px solid rgba(255, 255, 255, 0.16)", borderRadius: 8, background: "transparent", color: "#ffffff", fontFamily: "'Inter Display', Inter, system-ui, sans-serif", fontWeight: 700, fontSize: 16 }}>Scan another</button>
        <button className="fc-btn" onClick={onDone} style={{ padding: 0 }}>Done</button>
      </div>
    </div>
  );
}
