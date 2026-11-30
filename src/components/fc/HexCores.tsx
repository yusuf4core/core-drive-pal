import { CheckIcon, CoreIcon } from "./icons";
import { summarizeCores, type CoreDatum, type CoreId } from "@/lib/fc/cores";

const CENTRE = 120;
const STROKE_W = 14;
const RADII: Record<CoreId, number> = { energy: 106, performance: 80, hydration: 54, recovery: 28 };
export const CORE_TOKEN: Record<CoreId, string> = {
  energy: "var(--fc-core-energy)",
  performance: "var(--fc-core-performance)",
  hydration: "var(--fc-core-hydration)",
  recovery: "var(--fc-core-recovery)",
};

// Start mid-way along the top-right edge so all six corners are proper L joins with zero top-vertex seam.
export function hexPath(radius: number): string {
  const c = CENTRE;
  const x = 0.866 * radius;
  const mx = c + x / 2;
  const my = c - (3 * radius) / 4;
  return `M ${mx},${my} L ${c + x},${c - radius / 2} L ${c + x},${c + radius / 2} L ${c},${c + radius} L ${c - x},${c + radius / 2} L ${c - x},${c - radius / 2} L ${c},${c - radius} Z`;
}

export function CoreBadge({ core, closed = false, size = 32 }: { core: CoreId; closed?: boolean; size?: number }) {
  const color = CORE_TOKEN[core];
  return (
    <span
      aria-hidden="true"
      style={{
        position: "relative",
        width: size,
        height: size,
        borderRadius: 10,
        background: closed ? "var(--fc-accent-soft)" : "var(--fc-surface-2)",
        border: `1px solid ${closed ? color : "var(--fc-border)"}`,
        color,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      <CoreIcon core={core} size={Math.round(size * 0.58)} />
      {closed && (
        <span
          style={{
            position: "absolute",
            right: -4,
            bottom: -4,
            width: 15,
            height: 15,
            borderRadius: 999,
            background: "#5802ae",
            color: "#ffffff",
            border: "1.5px solid var(--fc-surface)",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <CheckIcon size={10} />
        </span>
      )}
    </span>
  );
}

// Back-compat alias
export const HexSwatch = CoreBadge;

function partialDash(value: number, radius: number): number {
  // Account for the rounded end caps so an unclosed core always shows a clear visible gap.
  const perimeter = 6 * radius;
  const capPct = (STROKE_W / perimeter) * 100;
  const maxVisible = Math.max(40, 100 - capPct - 10);
  return Math.max(3, Math.min(maxVisible, value));
}

export function HexCores({ cores, size = 180, onSelect }: { cores: CoreDatum[]; size?: number; onSelect?: ((id: CoreId) => void) | undefined }) {
  const { closedCount } = summarizeCores(cores);
  const label = cores.map((core) => `${core.name} core ${core.value}%`).join(", ");
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 240 240"
      role="img"
      aria-label={`${closedCount} of 4 cores closed. ${label}`}
      style={{ display: "block", overflow: "visible", touchAction: "manipulation" }}
    >
      {cores.map((core) => {
        const radius = RADII[core.id];
        const path = hexPath(radius);
        return (
          <g key={core.id}>
            <path d={path} fill="none" stroke="var(--fc-track)" strokeWidth={STROKE_W} strokeLinejoin="round" />
            {core.closed ? (
              <path
                className="fc-core-progress"
                d={path}
                fill="none"
                stroke={CORE_TOKEN[core.id]}
                strokeWidth={STROKE_W}
                strokeLinejoin="round"
              />
            ) : core.value > 0 ? (
              <path
                className="fc-core-progress"
                d={path}
                fill="none"
                stroke={CORE_TOKEN[core.id]}
                strokeWidth={STROKE_W}
                strokeLinejoin="round"
                strokeLinecap="round"
                pathLength="100"
                strokeDasharray={`${partialDash(core.value, radius)} 100`}
              />
            ) : null}
            {onSelect && (
              <path
                d={path}
                fill="none"
                stroke="transparent"
                strokeWidth="20"
                strokeLinejoin="round"
                pointerEvents="stroke"
                onClick={() => onSelect(core.id)}
                style={{ cursor: "pointer" }}
              >
                <title>Open {core.name} core</title>
              </path>
            )}
          </g>
        );
      })}
      <text
        x={CENTRE}
        y={CENTRE + 6}
        textAnchor="middle"
        fill="var(--fc-text)"
        style={{
          fontFamily: "var(--fc-font-display)",
          fontWeight: 800,
          fontSize: 18,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {closedCount}/4
      </text>
    </svg>
  );
}
