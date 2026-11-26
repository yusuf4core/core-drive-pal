import type { CSSProperties, ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { FourMark } from "./Brand";
import { caffeineState } from "@/lib/fc/data";
import { useDemo } from "@/lib/fc/store";
import { NotificationBell } from "./NotificationCenter";

export const F = {
  bebas: { fontFamily: "'Bebas Neue', Impact, sans-serif", fontSize: 14, letterSpacing: "0.08em" } as CSSProperties,
  big: { fontFamily: "'Coolvetica Compressed', Impact, sans-serif", fontWeight: 900, textTransform: "uppercase", lineHeight: 0.88 } as CSSProperties,
  num: { fontFamily: "'Inter Display', Inter, system-ui, sans-serif", fontWeight: 800, lineHeight: 1.05 } as CSSProperties,
  ocr: { fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 13, letterSpacing: "0.04em" } as CSSProperties,
  body: { fontSize: 16, lineHeight: 1.5 } as CSSProperties,
  sub: { fontSize: 14, lineHeight: 1.45, color: "var(--fc-text-muted)" } as CSSProperties,
  subDark: { fontSize: 14, lineHeight: 1.45, color: "#d8d8d8" } as CSSProperties,
};

export const card: CSSProperties = {
  background: "var(--fc-surface)",
  color: "var(--fc-text)",
  border: "1px solid var(--fc-border)",
  borderRadius: 14,
  padding: "clamp(16px, 3vw, 24px)",
  display: "flex",
  flexDirection: "column",
  gap: 16,
  minWidth: 0,
};

function safeChipColor(color: string, dark?: boolean): string {
  const low = color.toLowerCase();
  if (low === "#56d402" || low === "#15732a") return dark ? "#ffffff" : "var(--fc-accent-text)";
  if (low === "#5802ae") return dark ? "#ffffff" : "var(--fc-accent-text)";
  if (low === "#4a4a4a") return dark ? "#d8d8d8" : "var(--fc-text-muted)";
  if (low === "#ef6003" || low === "#b84400") return dark ? "#ff944d" : "var(--fc-warn)";
  if (low === "#eb0448" || low === "#b40036") return dark ? "#ff5c8a" : "var(--fc-danger)";
  return color;
}

export function Chip({ children, color = "#4a4a4a", border, dark, style }: { children: ReactNode; color?: string | undefined; border?: string | undefined; dark?: boolean | undefined; style?: CSSProperties | undefined }) {
  const fg = safeChipColor(color, dark);
  const purpleOnDark = Boolean(dark && color.toLowerCase() === "#5802ae");
  return (
    <span
      style={{
        fontFamily: "Inter, system-ui, sans-serif",
        fontSize: 13,
        fontWeight: 600,
        lineHeight: 1.2,
        border: `1px solid ${purpleOnDark ? "#5802ae" : border ?? fg}`,
        background: purpleOnDark ? "#5802ae" : undefined,
        color: purpleOnDark ? "#ffffff" : fg,
        padding: "4px 10px",
        borderRadius: 999,
        whiteSpace: "nowrap",
        display: "inline-flex",
        alignItems: "center",
        ...style,
      }}
    >
      {children}
    </span>
  );
}

export function Tag({ children }: { children: ReactNode }) {
  return (
    <span
      style={{
        fontFamily: "Inter, system-ui, sans-serif",
        fontSize: 13,
        fontWeight: 600,
        lineHeight: 1.2,
        border: "1px solid var(--fc-border-strong)",
        color: "var(--fc-text)",
        padding: "3px 10px",
        borderRadius: 999,
        display: "inline-flex",
        alignItems: "center",
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </span>
  );
}

export function Primary({ children, onClick, disabled, style, light }: { children: ReactNode; onClick?: () => void; disabled?: boolean; style?: CSSProperties; light?: boolean }) {
  return (
    <button className={light ? "fc-btn-light" : "fc-btn"} disabled={disabled} onClick={onClick} style={style}>
      {children}
    </button>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      aria-label={label}
      aria-pressed={on}
      onClick={() => onChange(!on)}
      className="fc-toggle"
      style={{ background: on ? "#5802ae" : "#4a4a4a" }}
    >
      <span style={{ left: on ? 23 : 3 }} />
    </button>
  );
}

export function ToggleRow({ title, desc, on, onChange, dark }: { title: string; desc?: string; on: boolean; onChange: (v: boolean) => void; dark?: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "14px 0", borderTop: `1px solid ${dark ? "rgba(255, 255, 255, 0.16)" : "var(--fc-border)"}` }}>
      <div style={{ flex: "1 1 0%", minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
        <div style={{ fontWeight: 600, fontSize: 16, lineHeight: 1.4 }}>{title}</div>
        {desc && <div style={{ fontSize: 14, color: dark ? "#d8d8d8" : "var(--fc-text-muted)", lineHeight: 1.45 }}>{desc}</div>}
      </div>
      <Toggle on={on} onChange={onChange} label={title} />
    </div>
  );
}

export function CaffeineBar({ total }: { total: number }) {
  const st = caffeineState(total);
  return (
    <div style={{ position: "relative", height: 10, borderRadius: 2, background: "var(--fc-track)" }}>
      <div className="fc-grow" style={{ height: "100%", width: `${Math.min(100, (total / 400) * 100)}%`, background: st.color === "#5802ae" ? "var(--fc-accent-text)" : st.color, borderRadius: 2 }} />
      <div style={{ position: "absolute", left: "75%", top: -4, width: 2, height: 18, background: "var(--fc-text)" }} />
    </div>
  );
}

export function CaffeineCard({ total, scale, action }: { total: number; scale?: boolean; action?: ReactNode }) {
  const st = caffeineState(total);
  const labelText = st.chip === "in range" ? "In range" : st.chip.charAt(0).toUpperCase() + st.chip.slice(1);
  return (
    <div style={card}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <span style={F.bebas}>Caffeine today</span>
        <Chip color={st.chip === "in range" ? "#4a4a4a" : st.color}>{labelText}</Chip>
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
        <span style={{ ...F.num, fontSize: 32 }}>{total}</span>
        <span style={{ ...F.ocr, color: "var(--fc-text-muted)" }}>/ 400 mg</span>
      </div>
      <CaffeineBar total={total} />
      {scale && (
        <div style={{ position: "relative", height: 18, ...F.ocr, color: "var(--fc-text-muted)" }}>
          <span style={{ position: "absolute", left: 0 }}>0</span>
          <span style={{ position: "absolute", left: "75%", transform: "translateX(-50%)" }}>300</span>
          <span style={{ position: "absolute", right: 0 }}>400</span>
        </div>
      )}
      <div style={{ ...F.body, color: "var(--fc-text)", textWrap: "pretty" }}>{st.msg}</div>
      {action}
    </div>
  );
}

export function Sheet({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: ReactNode; title: string }) {
  if (!open) return null;
  return (
    <div className="fc-sheet-wrap" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className="fc-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <span style={F.bebas}>{title}</span>
          <button onClick={onClose} style={{ minHeight: 48, padding: "0 8px", border: 0, background: "transparent", color: "var(--fc-text-muted)", fontSize: 16, fontWeight: 600 }}>
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function AppHeader({ title, right }: { title: string; right?: ReactNode }) {
  const points = useDemo((s) => s.points);
  const name = useDemo((s) => s.name);
  const initials = name
    .split(" ")
    .map((w) => w[0] ?? "")
    .join("")
    .slice(0, 2);

  return (
    <header style={{ background: "#000000", color: "#ffffff", padding: "12px clamp(16px, 4vw, 32px)" }}>
      <div style={{ maxWidth: 1040, margin: "0 auto", minHeight: 48, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <FourMark size={24} color="#ffffff" />
          <h1 style={{ margin: 0, fontFamily: "'Inter Display', Inter, system-ui, sans-serif", fontWeight: 800, fontSize: "clamp(24px, 5vw, 30px)", lineHeight: 1.1, letterSpacing: "-0.02em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {title}
          </h1>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
          {right}
          <Link
            to="/rewards"
            aria-label={`${points} points, open Rewards`}
            style={{
              minHeight: 44,
              padding: "0 12px",
              borderRadius: 999,
              border: "1px solid #5802ae",
              background: "#5802ae",
              color: "#ffffff",
              ...F.ocr,
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              textDecoration: "none",
              whiteSpace: "nowrap",
            }}
          >
            <FourMark size={13} color="#ffffff" />
            {points} pts
          </Link>
          <NotificationBell />
          <Link
            to="/profile"
            aria-label="Profile"
            style={{
              width: 44,
              height: 44,
              borderRadius: 999,
              border: "1px solid rgba(255, 255, 255, 0.36)",
              color: "#ffffff",
              fontFamily: "'Inter Display', Inter, system-ui, sans-serif",
              fontWeight: 700,
              fontSize: 14,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              textDecoration: "none",
              flexShrink: 0,
            }}
          >
            {initials}
          </Link>
        </div>
      </div>
    </header>
  );
}

export function PageHeader({ title, right }: { eyebrow?: string; title?: string; right?: ReactNode }) {
  return <AppHeader title={title ?? "4Core"} right={right} />;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: ReadonlyArray<{ id: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
  ariaLabel: string;
}) {
  return (
    <div className="fc-seg-bar">
      <div className="fc-seg-track" role="tablist" aria-label={ariaLabel}>
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={value === opt.id}
            className="fc-seg-btn"
            onClick={() => onChange(opt.id)}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ProgressRing({ value, label, display, color = "var(--fc-accent-text)" }: { value: number; label: string; display: string; color?: string }) {
  const pct = Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
  const r = 34;
  const circumference = 2 * Math.PI * r;
  const stroke = color.toLowerCase() === "#5802ae" ? "var(--fc-accent-text)" : color;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, minWidth: 0 }}>
      <div style={{ position: "relative", width: 84, height: 84, flexShrink: 0 }}>
        <svg width={84} height={84} viewBox="0 0 84 84" style={{ transform: "rotate(-90deg)" }} aria-hidden>
          <circle cx={42} cy={42} r={r} fill="none" stroke="var(--fc-track)" strokeWidth={7} />
          <circle
            cx={42}
            cy={42}
            r={r}
            fill="none"
            stroke={stroke}
            strokeWidth={7}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - pct / 100)}
            style={{ transition: "stroke-dashoffset 360ms cubic-bezier(0.22,1,0.36,1)" }}
          />
        </svg>
        <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", ...F.num, fontSize: 20, color: "var(--fc-text)" }}>{display}</span>
      </div>
      <span style={{ fontSize: 14, lineHeight: 1.3, fontWeight: 600, color: "var(--fc-text)", textAlign: "center" }}>{label}</span>
    </div>
  );
}

export function EmptyState({ title, message, action }: { title: string; message: string; action?: ReactNode }) {
  return (
    <div style={{ ...card, alignItems: "flex-start", gap: 12 }}>
      <FourMark size={44} color="var(--fc-text)" style={{ opacity: 0.14 }} />
      <div style={{ fontWeight: 700, fontSize: 18, color: "var(--fc-text)" }}>{title}</div>
      <div style={{ ...F.sub, maxWidth: "46ch" }}>{message}</div>
      {action}
    </div>
  );
}

export const body: CSSProperties = { padding: "clamp(16px, 3.5vw, 32px)" };
export const grid: CSSProperties = {
  maxWidth: 1040,
  margin: "0 auto",
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))",
  gap: 16,
  alignItems: "start",
};

export const TAB_ICONS = {
  today: "M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z",
  intake: "M12 3c3.5 4.5 6 7.8 6 11a6 6 0 0 1-12 0c0-3.2 2.5-6.5 6-11z",
  scan: "M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16",
  plus: "M12 5v14M5 12h14",
  train: "M3 12h4l3-8 4 16 3-8h4",
  coach: "M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z",
  rewards: "M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z",
  profile: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
} as const;
export function Icon({ d, size = 22 }: { d: string; size?: number }) {
  return (
    <svg fill="none" width={size} height={size} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} viewBox="0 0 24 24">
      <path d={d} />
    </svg>
  );
}
