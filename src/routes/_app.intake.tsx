import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { FoodSearchSheet } from "@/components/fc/FoodSearchSheet";
import { FirstRunTip, InfoButton } from "@/components/fc/Help";
import { CaffeineIcon, CarbsIcon, CreatineIcon, FatIcon, FibreIcon, MealIcon, ProteinIcon, WaterGlassIcon } from "@/components/fc/icons";
import { CaffeineCard, Chip, EmptyState, F, PageHeader, SegmentedControl, Tag, body, card, grid } from "@/components/fc/ui";
import { formatLitres } from "@/lib/fc/cores";
import { WEEK_FIXED, longDate, skuById } from "@/lib/fc/data";
import { sumNutrients } from "@/lib/fc/foods";
import { goalLabel } from "@/lib/fc/goals";
import { pageHead } from "@/lib/fc/head";
import { MEALS, useDemo, useTodayLog, useTodayTotals, type MealType } from "@/lib/fc/store";

export const Route = createFileRoute("/_app/intake")({
  head: pageHead("Fuel", "Daily calories, macros, meals, nutrients and trends alongside your 4Core intake."),
  component: Fuel,
});

type Segment = "today" | "meals" | "nutrients" | "trends";
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

function CalorieRing({ eaten, target }: { eaten: number; target: number }) {
  const remaining = target - eaten;
  const over = remaining < 0;
  const pct = Math.min(1, target > 0 ? eaten / target : 0);
  const r = 64;
  const circumference = 2 * Math.PI * r;
  return (
    <div style={{ position: "relative", width: 156, height: 156, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <svg width="156" height="156" viewBox="0 0 156 156" style={{ transform: "rotate(-90deg)" }} aria-hidden>
        <circle cx="78" cy="78" r={r} fill="none" stroke="var(--fc-track)" strokeWidth="10" />
        <circle cx="78" cy="78" r={r} fill="none" stroke={over ? "var(--fc-danger)" : "var(--fc-accent-text)"} strokeWidth="10" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - pct)} style={{ transition: "stroke-dashoffset 360ms cubic-bezier(0.22,1,0.36,1)" }} />
      </svg>
      <div style={{ position: "absolute", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
        <span style={{ ...F.num, fontSize: 32, color: over ? "var(--fc-danger)" : "var(--fc-text)" }}>{Math.abs(remaining)}</span>
        <span style={{ ...F.ocr, color: "var(--fc-text-muted)" }}>{over ? "kcal over" : "kcal left"}</span>
      </div>
    </div>
  );
}

function MacroBar({ label, value, target, color, note, icon }: { label: string; value: number; target: number; color: string; note?: string | undefined; icon?: React.ReactNode }) {
  const pct = Math.min(100, target > 0 ? (value / target) * 100 : 0);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
        <span style={{ ...F.bebas, display: "inline-flex", alignItems: "center", gap: 6 }}>{icon}{label}</span>
        <span style={F.ocr}>{fmt(value)}g / {target}g</span>
      </div>
      <div style={{ height: 10, borderRadius: 999, background: "var(--fc-track)", overflow: "hidden" }}>
        <div className="fc-grow" style={{ height: "100%", width: `${pct}%`, background: color, borderRadius: 999 }} />
      </div>
      {note && <span style={{ ...F.sub, color: "var(--fc-accent-text)" }}>{note}</span>}
    </div>
  );
}

function Fuel() {
  const s = useDemo();
  const log = useTodayLog();
  const { total, from4Core, waterMl, targets } = useTodayTotals();
  const savedSeg = s.tabState["/intake"]?.segment as Segment | undefined;
  const [segment, setSegmentState] = useState<Segment>(savedSeg ?? "today");
  const setSegment = (nextSeg: Segment) => {
    setSegmentState(nextSeg);
    s.setTabState("/intake", { segment: nextSeg });
  };
  const [sheetMeal, setSheetMeal] = useState<MealType | null>(null);
  const [trendMode, setTrendMode] = useState<"kcal" | "protein">("kcal");

  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - i));
    return date.toLocaleDateString("en-GB", { weekday: "narrow" });
  });
  const weekCaf = [...WEEK_FIXED, total.caffeine];
  const avgCaf = Math.round(weekCaf.reduce((a, b) => a + b, 0) / 7);
  const trendVals = [...s.weekHistory.map((d) => trendMode === "kcal" ? d.kcal : d.protein), trendMode === "kcal" ? total.kcal : Math.round(total.protein)];
  const trendTarget = trendMode === "kcal" ? targets.kcal : targets.protein;
  const trendMax = Math.max(trendTarget * 1.2, ...trendVals, 100);
  const trendAvg = Math.round(trendVals.reduce((a, b) => a + b, 0) / 7);
  const waterPct = Math.min(100, (waterMl / targets.waterMl) * 100);

  const micros = [
    { label: "Fibre", val: `${fmt(total.fibre)}g`, target: `${targets.fibre}g`, pct: (total.fibre / targets.fibre) * 100, note: "", icon: <FibreIcon size={16} />, termId: "macros" },
    { label: "Sodium", val: `${total.sodium}mg`, target: `${targets.sodium}mg`, pct: (total.sodium / targets.sodium) * 100, note: from4Core.sodium ? `${from4Core.sodium}mg from 4Core` : "", icon: <WaterGlassIcon size={16} />, termId: "core-hydration" },
    { label: "Potassium", val: `${total.potassium}mg`, target: `${targets.potassium}mg`, pct: (total.potassium / targets.potassium) * 100, note: from4Core.potassium ? `${from4Core.potassium}mg from 4Core` : "", icon: <WaterGlassIcon size={16} />, termId: "core-hydration" },
    { label: "Water", val: `${formatLitres(waterMl)} L`, target: `${formatLitres(targets.waterMl)} L`, pct: waterPct, note: "", icon: <WaterGlassIcon size={16} />, termId: "core-hydration" },
    { label: "Caffeine", val: `${total.caffeine}mg`, target: `${targets.caffeineCap}mg`, pct: (total.caffeine / targets.caffeineCap) * 100, note: from4Core.caffeine ? `${from4Core.caffeine}mg from 4Core` : "", icon: <CaffeineIcon size={16} />, termId: "caffeine-400" },
    { label: "Creatine", val: `${fmt(total.creatine)}g`, target: `${targets.creatine}g`, pct: (total.creatine / targets.creatine) * 100, note: from4Core.creatine ? `${fmt(from4Core.creatine)}g from 4Core` : "", icon: <CreatineIcon size={16} />, termId: "creatine" },
  ];

  const addWater = (ml: number) => {
    s.addWater(ml);
    toast.success(`Logged ${ml} ml water`);
  };
  const kcalLeft = Math.max(0, targets.kcal - total.kcal);
  const protLeft = Math.max(0, Math.round(targets.protein - total.protein));

  return (
    <div className="fc-page" style={{ background: "var(--fc-bg)" }}>
      <PageHeader title="Fuel" />
      <SegmentedControl
        ariaLabel="Fuel sections"
        value={segment}
        onChange={setSegment}
        options={[{ id: "today", label: "Today" }, { id: "meals", label: "Meals" }, { id: "nutrients", label: "Nutrients" }, { id: "trends", label: "Trends" }]}
      />
      <div style={{ ...body, paddingBottom: 112 }}>
        <div key={segment} className="fc-seg-panel" style={{ maxWidth: 1040, margin: "0 auto" }}>
          <div style={{ ...F.sub, marginBottom: 16, display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <span>{longDate()} · {goalLabel(s.profile.goal)}</span>
            <span>{s.profilePersonalised ? "Personalised targets" : "Using starter targets"}</span>
          </div>

          <div style={{ marginBottom: 16 }}>
            <FirstRunTip id="tip-fuel" text="Track meals, water and 4Core cans here. Targets adjust automatically between training and rest days." />
          </div>

          {segment === "today" && (
            <div className="fc-card-grid" style={grid}>
              <section style={{ ...card, gridColumn: "1 / -1" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <h2 style={{ ...F.bebas, margin: 0 }}>Daily targets</h2>
                    <InfoButton termId="training-vs-rest-targets" />
                  </div>
                  <button className="fc-btn-secondary" style={{ minHeight: 44, height: 44, fontSize: 14 }} onClick={() => s.set({ isTrainingDay: !s.isTrainingDay })}>
                    {s.isTrainingDay ? "Training day" : "Rest day"}
                  </button>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "center" }}>
                  <CalorieRing eaten={total.kcal} target={targets.kcal} />
                  <div style={{ flex: "1 1 240px", minWidth: 0, display: "flex", flexDirection: "column", gap: 16 }}>
                    <MacroBar icon={<ProteinIcon size={16} color="var(--fc-accent-text)" />} label="Protein" value={total.protein} target={targets.protein} color="var(--fc-accent-text)" note={from4Core.protein > 0 ? `${fmt(from4Core.protein)}g from 4Core` : undefined} />
                    <MacroBar icon={<CarbsIcon size={16} />} label="Carbs" value={total.carbs} target={targets.carbs} color="var(--fc-bar)" />
                    <MacroBar icon={<FatIcon size={16} color="var(--fc-text-muted)" />} label="Fat" value={total.fat} target={targets.fat} color="var(--fc-text-muted)" />
                  </div>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", borderTop: "1px solid var(--fc-border)", paddingTop: 12 }}>
                  <span style={F.sub}>Need help closing {kcalLeft} kcal and {protLeft}g protein?</span>
                  <Link
                    to="/coach"
                    search={{ q: `I have ${kcalLeft} kcal and ${protLeft}g protein left today. Build me a meal to close the gap.` }}
                    className="fc-btn-secondary"
                    style={{ minHeight: 44, height: 44, padding: "0 16px", fontSize: 14 }}
                  >
                    Ask coach
                  </Link>
                </div>
              </section>

              <section style={{ ...card, gridColumn: "1 / -1" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <WaterGlassIcon size={18} color="var(--fc-core-hydration)" />
                    <h2 style={{ ...F.bebas, margin: 0 }}>Water</h2>
                    <InfoButton termId="core-hydration" />
                  </div>
                  <Chip color="#5802ae">{Math.round(waterPct)}% of target</Chip>
                </div>
                <div style={{ ...F.num, fontSize: 32 }}>{formatLitres(waterMl)} L <span style={{ ...F.ocr, color: "var(--fc-text-muted)" }}>/ {formatLitres(targets.waterMl)} L</span></div>
                <div style={{ height: 10, borderRadius: 999, background: "var(--fc-track)", overflow: "hidden" }}>
                  <div className="fc-grow" style={{ height: "100%", width: `${waterPct}%`, background: "var(--fc-accent-text)" }} />
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button className="fc-btn-secondary" onClick={() => addWater(250)}>+250 ml</button>
                  <button className="fc-btn-secondary" onClick={() => addWater(500)}>+500 ml</button>
                  {waterPct < 80 && (
                    <Link
                      to="/coach"
                      search={{ q: `I am at ${(waterMl / 1000).toFixed(1)}L of ${(targets.waterMl / 1000).toFixed(1)}L water today. How should I pace hydration?` }}
                      className="fc-btn-secondary"
                      style={{ marginLeft: "auto" }}
                    >
                      Ask coach
                    </Link>
                  )}
                </div>
              </section>
            </div>
          )}

          {segment === "meals" && (
            <section style={{ ...card, padding: 16, gap: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: 12 }}>
                <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <MealIcon size={18} color="var(--fc-accent-text)" />
                  <h2 style={{ ...F.bebas, margin: 0 }}>Today's meals</h2>
                </div>
                <span style={{ ...F.ocr, color: "var(--fc-text-muted)" }}>{log.length} items</span>
              </div>
              {log.length === 0 && <EmptyState title="Nothing logged yet" message="Add your first meal. Search, quick add or use a saved meal." action={<button className="fc-btn" onClick={() => setSheetMeal("breakfast")}>Log meal</button>} />}
              {MEALS.map((meal) => {
                const items = log.filter((entry) => entry.meal === meal.id);
                const mealTotal = sumNutrients(items.map((item) => item.nutrients));
                return (
                  <div key={meal.id} style={{ borderTop: "1px solid var(--fc-border)", padding: "16px 0" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                      <div style={{ minWidth: 0 }}>
                        <h3 style={{ ...F.bebas, margin: 0 }}>{meal.label}</h3>
                        <div style={{ ...F.sub, marginTop: 4 }}>{items.length > 0 ? `${mealTotal.kcal} kcal · ${fmt(mealTotal.protein)}g protein` : "Nothing logged"}</div>
                      </div>
                      <button className="fc-btn-secondary" style={{ minHeight: 48, height: 48, padding: "0 16px", fontSize: 14 }} onClick={() => setSheetMeal(meal.id)}>+ Add</button>
                    </div>
                    {items.map((entry) => (
                      <div key={entry.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 0", borderTop: "1px solid var(--fc-border)", marginTop: 12 }}>
                        {entry.kind === "4core" && entry.sku ? <img alt="" src={skuById(entry.sku).img} style={{ height: 44, width: "auto", flexShrink: 0 }} /> : <span style={{ ...F.ocr, width: 44, flexShrink: 0, color: "var(--fc-text-muted)" }}>{entry.time}</span>}
                        <div style={{ flex: "1 1 0%", minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                          <div style={{ fontWeight: 600, fontSize: 16 }}>{entry.name}{entry.qty !== 1 ? ` × ${entry.qty}` : ""}</div>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                            <span style={F.sub}>{entry.servingLabel}</span>
                            {entry.kind === "4core" && <Tag>4Core</Tag>}
                            <Tag>{entry.source}</Tag>
                            {entry.pts > 0 && <span style={{ ...F.ocr, color: "var(--fc-accent-text)" }}>+{entry.pts} pts</span>}
                          </div>
                        </div>
                        <div style={{ textAlign: "right", flexShrink: 0, ...F.ocr }}>{entry.nutrients.kcal} kcal<br /><span style={{ color: "var(--fc-accent-text)" }}>{fmt(entry.nutrients.protein)}g P</span></div>
                        <button aria-label={`Remove ${entry.name}`} onClick={() => { s.deleteLog(entry.id); toast.success("Removed from Fuel"); }} style={{ width: 44, height: 44, borderRadius: 10, border: "1px solid var(--fc-border)", background: "transparent", color: "var(--fc-text-muted)", fontSize: 18, flexShrink: 0 }}>×</button>
                      </div>
                    ))}
                  </div>
                );
              })}
            </section>
          )}

          {segment === "nutrients" && (
            <div className="fc-card-grid" style={grid}>
              <section style={{ ...card, gridColumn: "1 / -1" }}>
                <h2 style={{ ...F.bebas, margin: 0 }}>Micros and hydration</h2>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 150px), 1fr))", gap: 12 }}>
                  {micros.map((micro) => (
                    <div key={micro.label} style={{ border: "1px solid var(--fc-border)", borderRadius: 12, padding: 16, display: "flex", flexDirection: "column", gap: 8 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                        <span style={{ ...F.bebas, display: "inline-flex", alignItems: "center", gap: 5 }}>{micro.icon}{micro.label}<InfoButton termId={micro.termId} /></span>
                        <span style={{ ...F.ocr, color: "var(--fc-text-muted)" }}>{micro.target}</span>
                      </div>
                      <div style={{ ...F.num, fontSize: 28 }}>{micro.val}</div>
                      <div style={{ height: 8, borderRadius: 999, background: "var(--fc-track)", overflow: "hidden" }}>
                        <div className="fc-grow" style={{ height: "100%", width: `${Math.min(100, micro.pct)}%`, background: micro.label === "Caffeine" && total.caffeine >= 400 ? "var(--fc-danger)" : "var(--fc-accent-text)" }} />
                      </div>
                      {micro.note && <div style={{ ...F.sub, color: "var(--fc-accent-text)" }}>{micro.note}</div>}
                    </div>
                  ))}
                </div>
              </section>
              <div style={{ gridColumn: "1 / -1" }}><CaffeineCard total={total.caffeine} scale /></div>
            </div>
          )}

          {segment === "trends" && (
            <div className="fc-card-grid" style={grid}>
              <section style={card}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <h2 style={{ ...F.bebas, margin: 0 }}>{trendMode === "kcal" ? "Calories" : "Protein"}</h2>
                  <div style={{ display: "flex", gap: 8 }}>
                    {(["kcal", "protein"] as const).map((mode) => <button key={mode} aria-pressed={trendMode === mode} className="fc-btn-secondary" onClick={() => setTrendMode(mode)} style={{ minHeight: 44, height: 44, padding: "0 14px", fontSize: 14, background: trendMode === mode ? "#5802ae" : "var(--fc-surface)", color: trendMode === mode ? "#ffffff" : "var(--fc-text)", borderColor: trendMode === mode ? "#5802ae" : "var(--fc-border-strong)" }}>{mode === "kcal" ? "kcal" : "Protein"}</button>)}
                  </div>
                </div>
                <div style={F.sub}>Last 7 days · average {trendAvg}{trendMode === "protein" ? "g" : " kcal"}</div>
                <div style={{ position: "relative", height: 160, display: "flex", alignItems: "flex-end", gap: 10 }}>
                  <div style={{ position: "absolute", left: 0, right: 0, bottom: `${(trendTarget / trendMax) * 100}%`, borderTop: "1px dashed var(--fc-text-muted)" }} />
                  <span style={{ position: "absolute", right: 0, bottom: `${(trendTarget / trendMax) * 100}%`, transform: "translateY(-4px)", ...F.ocr, background: "var(--fc-surface)", paddingLeft: 4 }}>{trendTarget}</span>
                  {trendVals.map((value, i) => <div key={i} className="fc-grow" style={{ flex: "1 1 0%", height: `${Math.max(2, Math.min(100, (value / trendMax) * 100))}%`, background: i === 6 ? "var(--fc-accent-text)" : "var(--fc-bar)", borderRadius: "3px 3px 0 0", minHeight: 2 }} />)}
                </div>
                <div style={{ display: "flex", gap: 10, ...F.bebas, color: "var(--fc-text-muted)", textAlign: "center" }}>{days.map((day, i) => <span key={i} style={{ flex: 1, color: i === 6 ? "var(--fc-text)" : undefined }}>{day}</span>)}</div>
              </section>

              <section style={card}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                  <h2 style={{ ...F.bebas, margin: 0 }}>Caffeine</h2>
                  <span style={F.sub}>Avg {avgCaf}mg</span>
                </div>
                <div style={{ position: "relative", height: 160, display: "flex", alignItems: "flex-end", gap: 10 }}>
                  <div style={{ position: "absolute", left: 0, right: 0, bottom: `${(400 / 450) * 100}%`, borderTop: "1px dashed var(--fc-text-muted)" }} />
                  <span style={{ position: "absolute", right: 0, bottom: `${(400 / 450) * 100}%`, transform: "translateY(-4px)", ...F.ocr, background: "var(--fc-surface)", paddingLeft: 4 }}>400</span>
                  {weekCaf.map((value, i) => <div key={i} className="fc-grow" style={{ flex: "1 1 0%", height: `${Math.max(0.5, Math.min(100, (value / 450) * 100))}%`, background: i === 6 ? "var(--fc-accent-text)" : "var(--fc-bar)", borderRadius: "3px 3px 0 0", minHeight: 2 }} />)}
                </div>
                <div style={{ display: "flex", gap: 10, ...F.bebas, color: "var(--fc-text-muted)", textAlign: "center" }}>{days.map((day, i) => <span key={i} style={{ flex: 1, color: i === 6 ? "var(--fc-text)" : undefined }}>{day}</span>)}</div>
              </section>
            </div>
          )}
        </div>
      </div>
      <div className="fc-sticky-cta"><button className="fc-btn" onClick={() => setSheetMeal("snacks")}>+ Log food</button></div>
      <FoodSearchSheet open={sheetMeal !== null} onClose={() => setSheetMeal(null)} initialMeal={sheetMeal ?? "snacks"} />
    </div>
  );
}
