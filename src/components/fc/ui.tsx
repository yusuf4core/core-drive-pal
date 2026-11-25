import type { CSSProperties, ReactNode } from "react";
import { caffeineState } from "@/lib/fc/data";
import { NotificationBell } from "./NotificationCenter";

export const F = {
  bebas: { fontFamily: "'Bebas Neue', Impact, sans-serif", fontSize: 15, letterSpacing: "0.22em" } as CSSProperties,
  big: { fontFamily: "'Coolvetica Compressed', Impact, sans-serif", fontWeight: 900, textTransform: "uppercase", lineHeight: 0.86 } as CSSProperties,
  ocr: { fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 11, letterSpacing: "0.06em" } as CSSProperties,
};

export const card: CSSProperties = {
  background: "#ffffff",
  border: "1px solid rgba(0, 0, 0, 0.12)",
  borderRadius: 14,
  padding: 24,
  display: "flex",
  flexDirection: "column",
  gap: 16,
  minWidth: 0,
};

export function Chip({ children, color = "#4a4a4a", border, style }: { children: ReactNode; color?: string; border?: string; style?: CSSProperties }) {
  return (
    <span style={{ ...F.ocr, border: `1px solid ${border ?? color}`, color, padding: "4px 8px", borderRadius: 2, whiteSpace: "nowrap", ...style }}>
      {children}
    </span>
  );
}

export function Tag({ children }: { children: ReactNode }) {
  return <span style={{ fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 10, letterSpacing: "0.06em", border: "1px solid #000000", padding: "2px 6px", borderRadius: 2 }}>{children}</span>;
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
    <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "14px 0", borderTop: `1px solid ${dark ? "rgba(255, 255, 255, 0.16)" : "rgba(0, 0, 0, 0.12)"}` }}>
      <div style={{ flex: "1 1 0%", minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
        <div style={{ fontWeight: 600, fontSize: 15 }}>{title}</div>
        {desc && <div style={{ fontSize: 13, color: dark ? "#bfbfbf" : "#4a4a4a", lineHeight: 1.4 }}>{desc}</div>}
      </div>
      <Toggle on={on} onChange={onChange} label={title} />
    </div>
  );
}

export function CaffeineBar({ total }: { total: number }) {
  const st = caffeineState(total);
  return (
    <div style={{ position: "relative", height: 10, borderRadius: 2, background: "#e8e8e8" }}>
      <div className="fc-grow" style={{ height: "100%", width: `${Math.min(100, (total / 400) * 100)}%`, background: st.color, borderRadius: 2 }} />
      <div style={{ position: "absolute", left: "75%", top: -4, width: 2, height: 18, background: "#000000" }} />
    </div>
  );
}

export function CaffeineCard({ total, scale, action }: { total: number; scale?: boolean; action?: ReactNode }) {
  const st = caffeineState(total);
  return (
    <div style={card}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <span style={F.bebas}>Caffeine today</span>
        <Chip color={st.chip === "in range" ? "#4a4a4a" : st.color}>{st.chip}</Chip>
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
        <span style={{ ...F.big, fontSize: 72, lineHeight: 0.85 }}>{total}</span>
        <span style={{ ...F.big, fontSize: 28, color: "#4a4a4a" }}>/ 400MG</span>
      </div>
      <CaffeineBar total={total} />
      {scale && (
        <div style={{ position: "relative", height: 14, fontFamily: "OCR-A, ui-monospace, monospace", fontSize: 10, color: "#4a4a4a" }}>
          <span style={{ position: "absolute", left: 0 }}>0</span>
          <span style={{ position: "absolute", left: "75%", transform: "translateX(-50%)" }}>caution 300</span>
          <span style={{ position: "absolute", right: 0 }}>400</span>
        </div>
      )}
      <div style={{ fontSize: 15, lineHeight: 1.45, color: "#000000", textWrap: "pretty" }}>{st.msg}</div>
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
          <button onClick={onClose} style={{ height: 44, border: 0, background: "transparent", color: "#4a4a4a", fontSize: 15 }}>
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function PageHeader({ eyebrow, title, right }: { eyebrow: string; title?: string; right?: ReactNode }) {
  return (
    <div style={{ background: "#000000", color: "#ffffff", padding: "clamp(20px, 4vw, 48px)" }}>
      <div style={{ maxWidth: 1120, margin: "0 auto", display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 16 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
          <div style={{ ...F.bebas, color: "#b68cff" }}>{eyebrow}</div>
          {title && <div style={{ ...F.big, fontSize: "clamp(48px, 10vw, 80px)" }}>{title}</div>}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          {right}
          <NotificationBell />
        </div>
      </div>
    </div>
  );
}

export const body: CSSProperties = { padding: "clamp(20px, 4vw, 48px)" };
export const grid: CSSProperties = {
  maxWidth: 1120,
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
