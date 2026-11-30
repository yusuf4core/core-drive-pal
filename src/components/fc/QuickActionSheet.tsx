import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { CoachAvatar } from "./Brand";
import { CanIcon, MealIcon, ScanIcon, StrengthIcon, WaterGlassIcon } from "./icons";
import { F, Sheet } from "./ui";
import { programmeById } from "@/lib/fc/programmes";
import { useDemo } from "@/lib/fc/store";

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
  const prog = programmeById(s.programmeId);
  const doneIds = new Set(
    s.workoutLog.filter((w) => w.programmeId === prog.id && w.week === s.programmeWeek).map((w) => w.dayId),
  );
  const nextDay = prog.days.find((d) => !doneIds.has(d.id)) ?? prog.days[0]!;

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
    borderRadius: 12,
    border: "1px solid var(--fc-border)",
    background: "var(--fc-surface)",
    color: "var(--fc-text)",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    textAlign: "left" as const,
  };

  return (
    <Sheet open={open} onClose={onClose} title={streakUrgent ? "Keep your streak" : "Log"}>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {streakUrgent && (
          <div style={{ ...rowStyle, background: "var(--fc-accent-soft)", borderColor: "var(--fc-accent-text)", flexWrap: "wrap" }}>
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
              <div style={{ fontWeight: 700, fontSize: 16, color: "var(--fc-text)" }}>Log meal</div>
              <div style={{ ...F.sub }}>Search UK foods, quick add or saved meals</div>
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
              <div style={{ fontWeight: 700, fontSize: 16, color: "var(--fc-text)" }}>Scan a food barcode</div>
              <div style={{ ...F.sub }}>Scan UK groceries into Fuel</div>
            </div>
          </div>
          <span style={{ fontSize: 18, color: "var(--fc-text-muted)" }}>›</span>
        </button>

        <button
          type="button"
          onClick={() => go(() => void nav({ to: "/workout/$dayId", params: { dayId: nextDay.id } }))}
          style={rowStyle}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <StrengthIcon size={22} color="var(--fc-accent-text)" />
            <div>
              <div style={{ fontWeight: 700, fontSize: 16, color: "var(--fc-text)" }}>Start session</div>
              <div style={{ ...F.sub }}>{nextDay.title} · {nextDay.estMinutes} min</div>
            </div>
          </div>
          <span style={{ fontSize: 18, color: "var(--fc-text-muted)" }}>›</span>
        </button>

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
              style={{ minHeight: 44, padding: "0 14px", borderRadius: 10, border: "1px solid var(--fc-border-strong)", background: "var(--fc-surface-2)", color: "var(--fc-text)", fontWeight: 700, fontSize: 14 }}
            >
              +250 ml
            </button>
            <button
              type="button"
              onClick={() => addWater(500)}
              style={{ minHeight: 44, padding: "0 14px", borderRadius: 10, border: 0, background: "#5802ae", color: "#ffffff", fontWeight: 700, fontSize: 14 }}
            >
              +500 ml
            </button>
          </div>
        </div>

        <button type="button" onClick={() => go(() => void nav({ to: "/coach" }))} style={rowStyle}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <CoachAvatar size={26} />
            <div>
              <div style={{ fontWeight: 700, fontSize: 16, color: "var(--fc-text)" }}>Ask 4Core Coach</div>
              <div style={{ ...F.sub }}>Macros, timing, recovery or lifts</div>
            </div>
          </div>
          <span style={{ fontSize: 18, color: "var(--fc-text-muted)" }}>›</span>
        </button>
      </div>
    </Sheet>
  );
}