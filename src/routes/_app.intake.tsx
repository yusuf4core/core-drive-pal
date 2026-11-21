import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CaffeineCard, F, PageHeader, Sheet, Tag, body, card, grid } from "@/components/fc/ui";
import { ICONS, PER_CAN, SKUS, WEEK_FIXED, longDate, skuById, stimLabel } from "@/lib/fc/data";
import { pageHead } from "@/lib/fc/head";
import { useCaffeine, useDemo, useTodayLog } from "@/lib/fc/store";

export const Route = createFileRoute("/_app/intake")({
  head: pageHead("Intake", "Caffeine, protein, creatine and nitrosigine from today's 4Core cans, plus your 7-day caffeine."),
  component: Intake,
});

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

function Intake() {
  const total = useCaffeine();
  const log = useTodayLog();
  const logManual = useDemo((s) => s.logManual);
  const [open, setOpen] = useState(false);
  const [sku, setSku] = useState("citrus-high");
  const [portion, setPortion] = useState(1);
  const cans = log.reduce((a, l) => a + l.portion, 0);
  const week = [...WEEK_FIXED, total];
  const avg = Math.round(week.reduce((a, b) => a + b, 0) / 7);
  const max = 450;
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d.toLocaleDateString("en-GB", { weekday: "narrow" });
  });

  const tiles = [
    { icon: ICONS.caffeine, label: "Caffeine", value: `${fmt(total)}mg`, sub: "Guideline 400mg" },
    { icon: ICONS.protein, label: "Protein", value: `${fmt(cans * PER_CAN.protein)}g`, sub: "From 4Core today" },
    { icon: ICONS.creatine, label: "Creatine", value: `${fmt(cans * PER_CAN.creatine)}g`, sub: cans * 5 >= 5 ? "Daily 5g covered" : "Daily 5g" },
    { icon: ICONS.creatine, label: "Nitrosigine", value: `${fmt(cans * PER_CAN.nitrosigine)}g`, sub: "Per can 1.5g" },
  ];

  return (
    <div className="fc-page" style={{ background: "#f5f5f5" }}>
      <PageHeader
        eyebrow={longDate()}
        title="Intake"
        right={
          <button className="fc-btn" onClick={() => setOpen(true)}>
            + Log a can
          </button>
        }
      />
      <div style={body}>
        <div style={{ ...grid, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 150px), 1fr))", marginBottom: 16 }}>
          {tiles.map((t) => (
            <div key={t.label} style={{ ...card, padding: 20, gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <img alt="" src={t.icon} style={{ width: 20, height: 22 }} />
                <span style={{ ...F.bebas, fontSize: 14 }}>{t.label}</span>
              </div>
              <div style={{ ...F.big, fontSize: 48, lineHeight: 0.9 }}>{t.value}</div>
              <div style={{ fontSize: 13, color: "#4a4a4a" }}>{t.sub}</div>
            </div>
          ))}
        </div>
        <div style={grid}>
          <CaffeineCard total={total} scale />
          <div style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <span style={F.bebas}>Caffeine · last 7 days</span>
              <span style={{ fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 11, color: "#4a4a4a" }}>avg {avg}mg</span>
            </div>
            <div style={{ position: "relative", height: 150, display: "flex", alignItems: "flex-end", gap: 10 }}>
              <div style={{ position: "absolute", left: 0, right: 0, bottom: `${(400 / max) * 100}%`, borderTop: "1px dashed #000000" }} />
              <span style={{ position: "absolute", right: 0, bottom: `${(400 / max) * 100}%`, transform: "translateY(-4px)", fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 10, background: "#ffffff", paddingLeft: 4 }}>400</span>
              {week.map((v, i) => (
                <div key={i} className="fc-grow" style={{ flex: "1 1 0%", height: `${Math.max(0.5, Math.min(100, (v / max) * 100))}%`, background: i === 6 ? "#5802ae" : "#000000", borderRadius: "2px 2px 0 0", minHeight: 2, transition: "height 360ms cubic-bezier(0.22,1,0.36,1)" }} />
              ))}
            </div>
            <div style={{ display: "flex", gap: 10, fontFamily: "'Bebas Neue', Impact, sans-serif", fontSize: 13, letterSpacing: "0.14em", color: "#4a4a4a", textAlign: "center" }}>
              {days.map((d, i) => (
                <span key={i} style={{ flex: 1, color: i === 6 ? "#000000" : undefined }}>{d}</span>
              ))}
            </div>
          </div>
          <div style={{ ...card, padding: "8px 24px", gap: 0 }}>
            <div style={{ padding: "16px 0 8px", ...F.bebas }}>Today's log</div>
            {log.length === 0 && <div style={{ padding: "12px 0", borderTop: "1px solid rgba(0,0,0,.12)", fontSize: 15, color: "#4a4a4a" }}>Nothing logged yet today.</div>}
            {log.map((l) => {
              const k = skuById(l.sku);
              return (
                <div key={l.id} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 0", borderTop: "1px solid rgba(0, 0, 0, 0.12)" }}>
                  <span style={{ fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 13, width: 44, flex: "0 0 auto", color: "#4a4a4a" }}>{l.time}</span>
                  <img alt="" src={k.img} style={{ height: 48, width: "auto", flexShrink: 0 }} />
                  <div style={{ flex: "1 1 0%", minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>
                      {k.name}
                      {l.portion < 1 ? " · half" : ""}
                    </div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <Tag>{stimLabel(k.stim)}</Tag>
                      <Tag>{l.source}</Tag>
                    </div>
                  </div>
                  <div style={{ textAlign: "right", flexShrink: 0 }}>
                    <div style={{ fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 13 }}>{fmt(k.caffeine * l.portion)}mg</div>
                    <div style={{ fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 11, color: l.pts ? "#5802ae" : "#4a4a4a" }}>+{l.pts} pts</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Log a can">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
          {SKUS.filter((k) => k.launched).map((k) => (
            <button key={k.id} aria-label={k.name} aria-pressed={sku === k.id} className="fc-select" onClick={() => setSku(k.id)} style={{ background: "#ffffff", border: sku === k.id ? "2px solid #5802ae" : "1px solid rgba(0,0,0,.12)", borderRadius: 14, padding: 10, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, minWidth: 0 }}>
              <img alt="" src={k.img} style={{ height: 88, width: "auto" }} />
              <span style={{ fontWeight: 600, fontSize: 13 }}>{k.name}</span>
            </button>
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {[1, 0.5].map((p) => (
            <button key={p} aria-pressed={portion === p} onClick={() => setPortion(p)} className="fc-select" style={{ height: 52, borderRadius: 8, border: portion === p ? "2px solid #5802ae" : "1px solid rgba(0,0,0,.12)", background: "#ffffff", fontWeight: 600, fontSize: 15 }}>
              {p === 1 ? "Full can" : "Half can"}
            </button>
          ))}
        </div>
        <button className="fc-btn" onClick={() => { logManual(sku, portion); setOpen(false); }}>
          Add to today
        </button>
      </Sheet>
    </div>
  );
}
