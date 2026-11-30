import { CheckIcon, CoreIcon } from "./icons";
import { summarizeCores, type CoreDatum, type CoreId } from "@/lib/fc/cores";

const HEX_CENTRE = 36;
const HEX_RADIUS = 29;
const STROKE_W = 5.5;

export const CORE_TOKEN: Record<CoreId, string> = {
  energy: "var(--fc-core-energy)",
  performance: "var(--fc-core-performance)",
  hydration: "var(--fc-core-hydration)",
  recovery: "var(--fc-core-recovery)",
};

// Start mid-way along the top-right edge so all six corners are proper L joins with zero top-vertex seam.
export function hexPath(radius: number, centre = 120): string {
  const c = centre;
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
  const perimeter = 6 * radius;
  const capPct = (STROKE_W / perimeter) * 100;
  const maxVisible = Math.max(40, 100 - capPct - 8);
  return Math.max(4, Math.min(maxVisible, value));
}

export function HexCores({
  cores,
  onSelect,
}: {
  cores: CoreDatum[];
  size?: number;
  onSelect?: ((id: CoreId) => void) | undefined;
}) {
  const { closedCount } = summarizeCores(cores);
  const label = cores.map((core) => `${core.name} core ${core.value}%`).join(", ");
  const path = hexPath(HEX_RADIUS, HEX_CENTRE);

  return (
    <div className="fc-cores-row" role="group" aria-label={`${closedCount} of 4 cores closed. ${label}`}>
      {cores.map((core) => {
        const color = CORE_TOKEN[core.id];
        return (
          <button
            key={core.id}
            type="button"
            className="fc-core-tile"
            onClick={() => onSelect?.(core.id)}
            aria-label={`${core.name}: ${core.detail}, ${core.value}%`}
          >
            <div style={{ position: "relative", width: 64, height: 64, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width={64} height={64} viewBox="0 0 72 72" aria-hidden="true" style={{ display: "block", overflow: "visible" }}>
                <path
                  d={path}
                  fill={core.closed ? color : "none"}
                  stroke={core.closed ? color : "var(--fc-track)"}
                  strokeWidth={STROKE_W}
                  strokeLinejoin="round"
                />
                {!core.closed && core.value > 0 && (
                  <path
                    className="fc-core-progress"
                    d={path}
                    fill="none"
                    stroke={color}
                    strokeWidth={STROKE_W}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    pathLength="100"
                    strokeDasharray={`${partialDash(core.value, HEX_RADIUS)} 100`}
                  />
                )}
              </svg>
              <span
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: core.closed ? "var(--fc-core-check)" : color,
                }}
              >
                {core.closed ? <CheckIcon size={22} color="var(--fc-core-check)" /> : <CoreIcon core={core.id} size={22} color={color} />}
              </span>
            </div>
            <span style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.2, color: "var(--fc-text)" }}>{core.name}</span>
            <span style={{ fontSize: 13, fontWeight: 500, lineHeight: 1.2, color: "var(--fc-text-muted)", fontVariantNumeric: "tabular-nums" }}>
              {core.shortStatus}
            </span>
          </button>
        );
      })}
    </div>
  );
}
