import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { FoodSearchSheet } from "@/components/fc/FoodSearchSheet";
import { CaffeineCard, Chip, F, PageHeader, Tag, body, card, grid } from "@/components/fc/ui";
import { WEEK_FIXED, longDate, skuById } from "@/lib/fc/data";
import { sumNutrients } from "@/lib/fc/foods";
import { goalLabel } from "@/lib/fc/goals";
import { pageHead } from "@/lib/fc/head";
import { MEALS, useDemo, useTodayLog, useTodayTotals, type MealType } from "@/lib/fc/store";

export const Route = createFileRoute("/_app/intake")({
  head: pageHead("Fuel", "Daily calories, macros, micronutrients, water, meals and 7-day trends alongside your 4Core intake."),
  component: Fuel,
});

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

function CalorieRing({ eaten, target }: { eaten: number; target: number }) {
  const rem = target - eaten;
  const over = rem < 0;
  const pct = Math.min(1, target > 0 ? eaten / target : 0);
  const r = 64;
  const c = 2 * Math.PI * r;
  return (
    <div style={{ position: "relative", width: 156, height: 156, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <svg width="156" height="156" viewBox="0 0 156 156" style={{ transform: "rotate(-90deg)" }} aria-hidden>
        <circle cx="78" cy="78" r={r} fill="none" stroke="#e8e8e8" strokeWidth="10" />
        <circle
          cx="78"
          cy="78"
          r={r}
          fill="none"
          stroke={over ? "#eb0448" : "#5802ae"}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          style={{ transition: "stroke-dashoffset 360ms cubic-bezier(0.22,1,0.36,1)" }}
        />
      </svg>
      <div style={{ position: "absolute", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
        <span style={{ ...F.big, fontSize: 44, lineHeight: 0.9, color: over ? "#eb0448" : "#000000" }}>{Math.abs(rem)}</span>
        <span style={{ ...F.ocr, fontSize: 10, color: "#4a4a4a" }}>{over ? "kcal over" : "kcal left"}</span>
      </div>
    </div>
  );
}

function MacroBar({ label, value, target, color, note }: { label: string; value: number; target: number; color: string; note?: string | undefined }) {
  const pct = Math.min(100, target > 0 ? (value / target) * 100 : 0);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
        <span style={{ ...F.bebas, fontSize: 14 }}>{label}</span>
        <span style={{ fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 12 }}>
          {fmt(value)}g / {target}g
          {note ? <span style={{ color: "#5802ae" }}> · {note}</span> : null}
        </span>
      </div>
      <div style={{ height: 8, borderRadius: 2, background: "#e8e8e8", overflow: "hidden" }}>
        <div className="fc-grow" style={{ height: "100%", width: `${pct}%`, background: color, borderRadius: 2 }} />
      </div>
    </div>
  );
}

function Fuel() {
  const s = useDemo();
  const log = useTodayLog();
  const { total, from4Core, waterMl, targets } = useTodayTotals();
  const [sheetMeal, setSheetMeal] = useState<MealType | null>(null);
  const [trendMode, setTrendMode] = useState<"kcal" | "protein">("kcal");

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d.toLocaleDateString("en-GB", { weekday: "narrow" });
  });

  const weekCaf = [...WEEK_FIXED, total.caffeine];
  const avgCaf = Math.round(weekCaf.reduce((a, b) => a + b, 0) / 7);

  const trendVals = [
    ...s.weekHistory.map((d) => (trendMode === "kcal" ? d.kcal : d.protein)),
    trendMode === "kcal" ? total.kcal : Math.round(total.protein),
  ];
  const trendTarget = trendMode === "kcal" ? targets.kcal : targets.protein;
  const trendMax = Math.max(trendTarget * 1.2, ...trendVals, 100);
  const trendAvg = Math.round(trendVals.reduce((a, b) => a + b, 0) / 7);

  const micros = [
    { label: "Fibre", val: `${fmt(total.fibre)}g`, target: `${targets.fibre}g`, pct: (total.fibre / targets.fibre) * 100, note: "" },
    { label: "Sodium", val: `${total.sodium}mg`, target: `${targets.sodium}mg`, pct: (total.sodium / targets.sodium) * 100, note: from4Core.sodium ? `${from4Core.sodium}mg 4Core` : "" },
    { label: "Potassium", val: `${total.potassium}mg`, target: `${targets.potassium}mg`, pct: (total.potassium / targets.potassium) * 100, note: from4Core.potassium ? `${from4Core.potassium}mg 4Core` : "" },
    { label: "Water", val: `${(waterMl / 1000).toFixed(2)}L`, target: `${(targets.waterMl / 1000).toFixed(1)}L`, pct: (waterMl / targets.waterMl) * 100, note: "" },
    { label: "Caffeine", val: `${total.caffeine}mg`, target: `${targets.caffeineCap}mg`, pct: (total.caffeine / targets.caffeineCap) * 100, note: from4Core.caffeine ? `${from4Core.caffeine}mg 4Core` : "" },
    { label: "Creatine", val: `${fmt(total.creatine)}g`, target: `${targets.creatine}g`, pct: (total.creatine / targets.creatine) * 100, note: from4Core.creatine ? `${fmt(from4Core.creatine)}g 4Core` : "" },
  ];

  return (
    <div className="fc-page" style={{ background: "#f5f5f5" }}>
      <PageHeader
        eyebrow={`${longDate()} · ${goalLabel(s.profile.goal)}`}
        title="Fuel"
        right={
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <button
              onClick={() => s.set({ isTrainingDay: !s.isTrainingDay })}
              style={{
                height: 44,
                padding: "0 14px",
                borderRadius: 8,
                border: "1px solid rgba(255,255,255,0.28)",
                background: s.isTrainingDay ? "#1a0a2e" : "transparent",
                color: "#ffffff",
                ...F.ocr,
                fontSize: 11,
              }}
            >
              {s.isTrainingDay ? "training day" : "rest day"}
            </button>
            <button className="fc-btn" onClick={() => setSheetMeal("snacks")}>
              + Log food
            </button>
          </div>
        }
      />

      <div style={body}>
        <div style={{ ...grid, marginBottom: 16 }}>
          <div style={{ ...card, gridColumn: "1 / -1" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <span style={F.bebas}>Daily targets</span>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <Chip color={s.isTrainingDay ? "#5802ae" : "#4a4a4a"}>{s.isTrainingDay ? "training day" : "rest day"}</Chip>
                <span style={{ ...F.ocr, color: "#4a4a4a" }}>{total.kcal} / {targets.kcal} kcal</span>
              </div>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "20px 32px", alignItems: "center" }}>
              <CalorieRing eaten={total.kcal} target={targets.kcal} />
              <div style={{ flex: "1 1 240px", minWidth: 0, display: "flex", flexDirection: "column", gap: 14 }}>
                <MacroBar
                  label="Protein"
                  value={total.protein}
                  target={targets.protein}
                  color="#5802ae"
                  note={from4Core.protein > 0 ? `${fmt(from4Core.protein)}g from 4Core` : undefined}
                />
                <MacroBar label="Carbs" value={total.carbs} target={targets.carbs} color="#000000" />
                <MacroBar label="Fat" value={total.fat} target={targets.fat} color="#4a4a4a" />
              </div>
            </div>
          </div>

          <div style={{ ...card, gridColumn: "1 / -1" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <span style={F.bebas}>Micros and hydration</span>
              <div style={{ display: "flex", gap: 8 }}>
                <button onClick={() => s.addWater(250)} style={{ height: 36, padding: "0 12px", borderRadius: 8, border: "1px solid #000000", background: "#ffffff", fontWeight: 600, fontSize: 13 }}>
                  +250ml
                </button>
                <button onClick={() => s.addWater(500)} style={{ height: 36, padding: "0 12px", borderRadius: 8, border: 0, background: "#5802ae", color: "#ffffff", fontWeight: 600, fontSize: 13 }}>
                  +500ml
                </button>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 130px), 1fr))", gap: 12 }}>
              {micros.map((m) => (
                <div key={m.label} style={{ border: "1px solid rgba(0,0,0,0.1)", borderRadius: 10, padding: 14, display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 6 }}>
                    <span style={{ ...F.bebas, fontSize: 13 }}>{m.label}</span>
                    <span style={{ ...F.ocr, fontSize: 10, color: "#4a4a4a" }}>{m.target}</span>
                  </div>
                  <div style={{ ...F.big, fontSize: 32, lineHeight: 0.9 }}>{m.val}</div>
                  <div style={{ height: 6, borderRadius: 2, background: "#e8e8e8", overflow: "hidden" }}>
                    <div className="fc-grow" style={{ height: "100%", width: `${Math.min(100, m.pct)}%`, background: m.label === "Caffeine" && total.caffeine >= 400 ? "#eb0448" : "#5802ae" }} />
                  </div>
                  {m.note ? <div style={{ ...F.ocr, fontSize: 10, color: "#5802ae" }}>{m.note}</div> : null}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div style={{ ...grid, marginBottom: 16 }}>
          <div style={{ ...card, gridColumn: "1 / -1", padding: "8px 24px 16px", gap: 0 }}>
            <div style={{ padding: "16px 0 8px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={F.bebas}>Today's meals</span>
              <span style={{ ...F.ocr, color: "#4a4a4a" }}>{log.length} items</span>
            </div>
            {MEALS.map((m) => {
              const items = log.filter((l) => l.meal === m.id);
              const mTot = sumNutrients(items.map((i) => i.nutrients));
              return (
                <div key={m.id} style={{ borderTop: "1px solid rgba(0,0,0,0.12)", padding: "14px 0" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ ...F.bebas, fontSize: 15 }}>{m.label}</div>
                      <div style={{ ...F.ocr, color: "#4a4a4a", marginTop: 2 }}>
                        {items.length > 0 ? `${mTot.kcal} kcal · ${fmt(mTot.protein)}g P · ${fmt(mTot.carbs)}g C · ${fmt(mTot.fat)}g F` : "nothing logged"}
                      </div>
                    </div>
                    <button
                      onClick={() => setSheetMeal(m.id)}
                      style={{ height: 38, padding: "0 14px", borderRadius: 8, border: "1px solid #000000", background: "#ffffff", fontWeight: 600, fontSize: 13, flexShrink: 0 }}
                    >
                      + Add
                    </button>
                  </div>
                  {items.length > 0 && (
                    <div style={{ display: "flex", flexDirection: "column", marginTop: 10 }}>
                      {items.map((l) => (
                        <div key={l.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderTop: "1px solid rgba(0,0,0,0.06)" }}>
                          {l.kind === "4core" && l.sku ? (
                            <img alt="" src={skuById(l.sku).img} style={{ height: 42, width: "auto", flexShrink: 0 }} />
                          ) : (
                            <span style={{ fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 12, width: 42, flexShrink: 0, color: "#4a4a4a" }}>{l.time}</span>
                          )}
                          <div style={{ flex: "1 1 0%", minWidth: 0, display: "flex", flexDirection: "column", gap: 3 }}>
                            <div style={{ fontWeight: 600, fontSize: 15 }}>
                              {l.name}
                              {l.qty !== 1 ? ` × ${l.qty}` : ""}
                            </div>
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                              <span style={{ fontSize: 12, color: "#4a4a4a" }}>{l.servingLabel}</span>
                              {l.kind === "4core" && <Tag>4core</Tag>}
                              <Tag>{l.source}</Tag>
                              {l.pts > 0 && <span style={{ ...F.ocr, color: "#5802ae" }}>+{l.pts} pts</span>}
                            </div>
                          </div>
                          <div style={{ textAlign: "right", flexShrink: 0 }}>
                            <div style={{ fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 13 }}>{l.nutrients.kcal} kcal</div>
                            <div style={{ fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 11, color: "#5802ae" }}>{fmt(l.nutrients.protein)}g P</div>
                          </div>
                          <button
                            aria-label={`Remove ${l.name}`}
                            onClick={() => s.deleteLog(l.id)}
                            style={{ width: 36, height: 36, borderRadius: 8, border: "1px solid rgba(0,0,0,0.12)", background: "transparent", color: "#4a4a4a", fontSize: 16, flexShrink: 0 }}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div style={grid}>
          <div style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <span style={F.bebas}>{trendMode === "kcal" ? "Calories" : "Protein"} · last 7 days</span>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <button
                  onClick={() => setTrendMode("kcal")}
                  style={{ height: 30, padding: "0 10px", borderRadius: 6, border: "1px solid rgba(0,0,0,0.16)", background: trendMode === "kcal" ? "#000000" : "#ffffff", color: trendMode === "kcal" ? "#ffffff" : "#000000", ...F.ocr, fontSize: 10 }}
                >
                  kcal
                </button>
                <button
                  onClick={() => setTrendMode("protein")}
                  style={{ height: 30, padding: "0 10px", borderRadius: 6, border: "1px solid rgba(0,0,0,0.16)", background: trendMode === "protein" ? "#000000" : "#ffffff", color: trendMode === "protein" ? "#ffffff" : "#000000", ...F.ocr, fontSize: 10 }}
                >
                  protein
                </button>
                <span style={{ ...F.ocr, color: "#4a4a4a" }}>avg {trendAvg}{trendMode === "kcal" ? "" : "g"}</span>
              </div>
            </div>
            <div style={{ position: "relative", height: 150, display: "flex", alignItems: "flex-end", gap: 10 }}>
              <div style={{ position: "absolute", left: 0, right: 0, bottom: `${(trendTarget / trendMax) * 100}%`, borderTop: "1px dashed #000000" }} />
              <span style={{ position: "absolute", right: 0, bottom: `${(trendTarget / trendMax) * 100}%`, transform: "translateY(-4px)", fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 10, background: "#ffffff", paddingLeft: 4 }}>
                {trendTarget}
              </span>
              {trendVals.map((v, i) => (
                <div key={i} className="fc-grow" style={{ flex: "1 1 0%", height: `${Math.max(2, Math.min(100, (v / trendMax) * 100))}%`, background: i === 6 ? "#5802ae" : "#000000", borderRadius: "2px 2px 0 0", minHeight: 2, transition: "height 360ms cubic-bezier(0.22,1,0.36,1)" }} />
              ))}
            </div>
            <div style={{ display: "flex", gap: 10, fontFamily: "'Bebas Neue', Impact, sans-serif", fontSize: 13, letterSpacing: "0.14em", color: "#4a4a4a", textAlign: "center" }}>
              {days.map((d, i) => (
                <span key={i} style={{ flex: 1, color: i === 6 ? "#000000" : undefined }}>{d}</span>
              ))}
            </div>
          </div>

          <CaffeineCard total={total.caffeine} scale />

          <div style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <span style={F.bebas}>Caffeine · last 7 days</span>
              <span style={{ fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 11, color: "#4a4a4a" }}>avg {avgCaf}mg</span>
            </div>
            <div style={{ position: "relative", height: 150, display: "flex", alignItems: "flex-end", gap: 10 }}>
              <div style={{ position: "absolute", left: 0, right: 0, bottom: `${(400 / 450) * 100}%`, borderTop: "1px dashed #000000" }} />
              <span style={{ position: "absolute", right: 0, bottom: `${(400 / 450) * 100}%`, transform: "translateY(-4px)", fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 10, background: "#ffffff", paddingLeft: 4 }}>400</span>
              {weekCaf.map((v, i) => (
                <div key={i} className="fc-grow" style={{ flex: "1 1 0%", height: `${Math.max(0.5, Math.min(100, (v / 450) * 100))}%`, background: i === 6 ? "#5802ae" : "#000000", borderRadius: "2px 2px 0 0", minHeight: 2, transition: "height 360ms cubic-bezier(0.22,1,0.36,1)" }} />
              ))}
            </div>
            <div style={{ display: "flex", gap: 10, fontFamily: "'Bebas Neue', Impact, sans-serif", fontSize: 13, letterSpacing: "0.14em", color: "#4a4a4a", textAlign: "center" }}>
              {days.map((d, i) => (
                <span key={i} style={{ flex: 1, color: i === 6 ? "#000000" : undefined }}>{d}</span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <FoodSearchSheet open={sheetMeal !== null} onClose={() => setSheetMeal(null)} initialMeal={sheetMeal ?? "snacks"} />
    </div>
  );
}
