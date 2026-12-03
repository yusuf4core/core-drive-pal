import { unifiedSearch, type QuickResult } from "@4core/core/shortcuts";
import { nutrientsForItem } from "@/lib/fc/foods";
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { CoachAvatar } from "./Brand";
import { CameraIcon, CanIcon, MealIcon, RepeatIcon, ScanIcon, StrengthIcon, WaterGlassIcon } from "./icons";
import { F, Sheet } from "./ui";
import { getWeekSchedule, programmeById } from "@4core/core/programmes";
import { fmtInt, sessionDisplayName } from "@4core/core/simple";
import { useDemo } from "@/lib/fc/store";
import { StartCardioSheet } from "./StartCardioSheet";
import { workoutRouteForDay } from "@4core/core/cardio-entry";
import { Button } from "@/components/ui/button";

export function QuickActionSheet({
  open,
  onClose,
  onOpenFood,
  streakUrgent = false,
}: {
  open: boolean;
  onClose: () => void;
  onOpenFood: () => void;
  streakUrgent?: boolean;
}) {
  const nav = useNavigate();
  const s = useDemo();
  const prog = programmeById(s.programmeId, s.generatedProgramme);
  const schedule = getWeekSchedule(prog, s.workoutLog, s.programmeWeek);
  const nextDay = schedule.nextSession;
  const simple = !s.advancedStats;
  const nextTitle = sessionDisplayName(nextDay.id, nextDay.title, simple);
  const [query, setQuery] = useState("");
  const results = unifiedSearch(query);
  const pickResult = (result: QuickResult) => {
    if (result.food) { const food = result.food; s.logFood({ kind: "food", name: food.name, servingLabel: food.servingLabel, qty: 1, nutrients: nutrientsForItem(food, "serving", 1), meal: "snacks", source: "search" }, food); onClose(); }
    else if (result.exerciseId) go(() => void nav({ to: "/exercise/$id", params: { id: result.exerciseId ?? "" } }));
    else if (result.cardioId) go(() => void nav({ to: "/cardio/$dayId", params: { dayId: result.cardioId ?? "" } }));
    else if (result.action === "water") addWater(250);
    else if (result.action === "rest") { s.logRestDay(); onClose(); }
    else go(() => void nav({ to: result.action === "scan" ? "/scan" : "/coach" }));
  };
  const [usualsOpen, setUsualsOpen] = useState(false);
  const [cardioOpen, setCardioOpen] = useState(false);

  const go = (fn: () => void) => {
    onClose();
    fn();
  };

  const addWater = (ml: number) => {
    s.addWater(ml);
    toast.success(`Added ${ml} ml water`);
    onClose();
  };

  const rowStyle = {
    width: "100%",
    minHeight: 54,
    padding: "12px 14px",
    borderRadius: "var(--fc-radius-inner)",
    border: 0,
    background: "var(--fc-surface-2)",
    color: "var(--fc-text)",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    textAlign: "left" as const,
  };

  const topCardStyle = {
    minHeight: 84,
    padding: 14,
    borderRadius: "var(--fc-radius-inner)",
    border: 0,
    background: "var(--fc-surface-2)",
    color: "var(--fc-text)",
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
    textAlign: "left" as const,
  };

  return (
    <><Sheet open={open} onClose={() => { setQuery(""); setUsualsOpen(false); onClose(); }} title={streakUrgent ? "Keep your streak" : "Log"}>
      <label className="fc-feedback-stack"><span className="sr-only">Search everything</span><input className="fc-field" aria-label="Search everything" value={query} onChange={e => setQuery(e.target.value)} placeholder="Food, exercises, cardio or water" /></label>
      {query.trim() ? <div className="fc-grouped-list" aria-label="Search results">{results.length ? results.map(result => <Button key={`${result.kind}-${result.id}`} variant="ghost" className="fc-row-btn" onClick={() => pickResult(result)}><span><strong>{result.title}</strong><span className="fc-search-detail">{result.detail}</span></span><span aria-hidden>›</span></Button>) : <p>No matches. Try banana, bench, 5k run or water.</p>}</div> : <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {streakUrgent && (
          <div style={{ ...rowStyle, background: "var(--fc-accent-soft)", flexWrap: "wrap" }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16 }}>Quickest ways to secure today</div>
              <div style={{ ...F.sub }}>Add water, log a meal or log a planned rest day.</div>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="fc-btn" style={{ height: 48, padding: "0 16px" }} onClick={() => addWater(500)}>+500 ml water</button>
              <button type="button" className="fc-btn-secondary" style={{ height: 48, padding: "0 16px" }} onClick={() => go(onOpenFood)}>Log meal</button>
            </div>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <button
            type="button"
            onClick={() => go(() => void nav({ to: "/coach", search: { snap: "1" } }))}
            style={{ ...topCardStyle, background: "var(--fc-accent-soft)" }}
          >
            <CameraIcon size={22} color="var(--fc-accent-text)" />
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>Snap a meal</div>
              <div style={{ ...F.sub, fontSize: 13 }}>Photo estimate</div>
            </div>
          </button>
          <button
            type="button"
            aria-expanded={usualsOpen}
            onClick={() => setUsualsOpen((v) => !v)}
            style={topCardStyle}
          >
            <RepeatIcon size={22} color="var(--fc-accent-text)" />
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>Repeat my usual</div>
              <div style={{ ...F.sub, fontSize: 13 }}>{s.savedMeals.length} saved</div>
            </div>
          </button>
        </div>

        {usualsOpen && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: 10, borderRadius: "var(--fc-radius-inner)", background: "var(--fc-surface-2)" }}>
            {s.savedMeals.length === 0 ? (
              <div style={{ ...F.sub, padding: 6 }}>Log a meal twice and it appears here for one-tap repeat.</div>
            ) : (
              s.savedMeals.slice(0, 5).map((meal) => {
                const kcal = meal.items.reduce((sum, i) => sum + i.nutrients.kcal, 0);
                const protein = Math.round(meal.items.reduce((sum, i) => sum + i.nutrients.protein, 0));
                const slot = meal.meal ?? "snacks";
                return (
                  <button
                    key={meal.id}
                    type="button"
                    onClick={() => {
                      s.logSavedMeal(meal.id, slot);
                      toast.success(`Logged ${meal.name}`);
                      setUsualsOpen(false);
                      onClose();
                    }}
                    style={{ ...rowStyle, background: "var(--fc-surface)", minHeight: 48, padding: "10px 12px" }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 15 }}>{meal.name}</div>
                      <div style={{ ...F.sub, fontSize: 13 }}>{fmtInt(kcal)} kcal · {protein}g protein</div>
                    </div>
                    <span style={{ ...F.data, fontWeight: 700, color: "var(--fc-accent-text)" }}>Log</span>
                  </button>
                );
              })
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => go(() => void nav({ to: "/scan" }))}
          style={{ ...rowStyle, background: "#5802ae", color: "#ffffff", border: 0 }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <CanIcon size={22} color="#ffffff" />
            <div>
              <div style={{ fontWeight: 700, fontSize: 16 }}>Scan a 4Core can</div>
              <div style={{ fontSize: 14, color: "#f3e8ff" }}>Bank 10 points and log nutrients</div>
            </div>
          </div>
          <span style={{ ...F.ocr, color: "#ffffff" }}>+10 pts</span>
        </button>

        <button type="button" onClick={() => go(onOpenFood)} style={rowStyle}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <MealIcon size={22} color="var(--fc-accent-text)" />
            <div>
              <div style={{ fontWeight: 700, fontSize: 16, color: "var(--fc-text)" }}>Search food</div>
              <div style={{ ...F.sub }}>UK foods, quick add or saved meals</div>
            </div>
          </div>
          <span style={{ fontSize: 18, color: "var(--fc-text-muted)" }}>›</span>
        </button>

        <button
          type="button"
          onClick={() => go(() => void nav({ to: "/scan", search: { mode: "food" } }))}
          style={rowStyle}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <ScanIcon size={22} color="var(--fc-accent-text)" />
            <div>
              <div style={{ fontWeight: 700, fontSize: 16, color: "var(--fc-text)" }}>Scan barcode</div>
              <div style={{ ...F.sub }}>Scan UK groceries into Fuel</div>
            </div>
          </div>
          <span style={{ fontSize: 18, color: "var(--fc-text-muted)" }}>›</span>
        </button>

        <button
          type="button"
          onClick={() => go(() => void nav({ to: workoutRouteForDay(nextDay), params: { dayId: nextDay.id } }))}
          style={rowStyle}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <StrengthIcon size={22} color="var(--fc-accent-text)" />
            <div>
              <div style={{ fontWeight: 700, fontSize: 16, color: "var(--fc-text)" }}>Start session</div>
              <div style={{ ...F.sub }}>{nextTitle} · {nextDay.estMinutes} min</div>
            </div>
          </div>
          <span style={{ fontSize: 18, color: "var(--fc-text-muted)" }}>›</span>
        </button>

        <Button variant="ghost" onClick={() => { onClose(); setCardioOpen(true); }} style={rowStyle}>Start cardio<span aria-hidden="true">›</span></Button>

        <div style={{ ...rowStyle, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <WaterGlassIcon size={22} color="var(--fc-accent-text)" />
            <div>
              <div style={{ fontWeight: 700, fontSize: 16, color: "var(--fc-text)" }}>Add water</div>
              <div style={{ ...F.sub }}>Quick hydration top-up</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              onClick={() => addWater(250)}
              style={{ minHeight: 44, padding: "0 14px", borderRadius: "var(--fc-radius-pill)", border: 0, background: "var(--fc-surface)", color: "var(--fc-text)", fontWeight: 700, fontSize: 14 }}
            >
              +250 ml
            </button>
            <button
              type="button"
              onClick={() => addWater(500)}
              style={{ minHeight: 44, padding: "0 14px", borderRadius: "var(--fc-radius-pill)", border: 0, background: "#5802ae", color: "#ffffff", fontWeight: 700, fontSize: 14 }}
            >
              +500 ml
            </button>
          </div>
        </div>

        <button type="button" onClick={() => go(() => void nav({ to: "/coach" }))} style={rowStyle}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <CoachAvatar size={26} />
            <div>
              <div style={{ fontWeight: 700, fontSize: 16, color: "var(--fc-text)" }}>Ask the coach</div>
              <div style={{ ...F.sub }}>Macros, timing, recovery or lifts</div>
            </div>
          </div>
          <span style={{ fontSize: 18, color: "var(--fc-text-muted)" }}>›</span>
        </button>
      </div>}
    </Sheet>
    <StartCardioSheet open={cardioOpen} onClose={() => setCardioOpen(false)} /></>
  );
}