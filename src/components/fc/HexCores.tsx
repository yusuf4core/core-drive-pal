import { FOUR_PATH } from "./Brand";
import type { CoreDatum, CoreId } from "@/lib/fc/cores";

const CENTRE = 120;
const RADII: Record<CoreId, number> = { energy: 106, performance: 80, hydration: 54, recovery: 28 };
const TOKEN: Record<CoreId, string> = {
  energy: "var(--fc-core-energy)",
  performance: "var(--fc-core-performance)",
  hydration: "var(--fc-core-hydration)",
  recovery: "var(--fc-core-recovery)",
};

export function hexPath(radius: number): string {
  const c = CENTRE;
  const x = 0.866 * radius;
  return `M ${c},${c - radius} L ${c + x},${c - radius / 2} L ${c + x},${c + radius / 2} L ${c},${c + radius} L ${c - x},${c + radius / 2} L ${c - x},${c - radius / 2} Z`;
}

export function HexSwatch({ core, size = 16 }: { core: CoreId; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ flexShrink: 0 }}>
      <path d="M12 1.5 21 6.7v10.6L12 22.5 3 17.3V6.7Z" fill="none" stroke={TOKEN[core]} strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

export function HexCores({ cores, size = 180, onSelect }: { cores: CoreDatum[]; size?: number; onSelect?: ((id: CoreId) => void) | undefined }) {
  const label = cores.map((core) => `${core.name} core ${core.value}%`).join(", ");
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 240 240"
      role="img"
      aria-label={label}
      style={{ display: "block", overflow: "visible", touchAction: "manipulation" }}
    >
      {cores.map((core) => {
        const path = hexPath(RADII[core.id]);
        const partial = core.value > 0 && core.value < 100;
        return (
          <g key={core.id}>
            <path d={path} fill="none" stroke="var(--fc-track)" strokeWidth="14" strokeLinejoin="round" />
            <path
              className="fc-core-progress"
              d={path}
              fill="none"
              stroke={TOKEN[core.id]}
              strokeWidth="14"
              strokeLinejoin="round"
              strokeLinecap={partial ? "round" : "butt"}
              pathLength="100"
              strokeDasharray={`${core.value} 100`}
            />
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
      <svg x="102" y="102" width="36" height="36" viewBox="20 20 800 802" aria-hidden>
        <path fill="var(--fc-text)" d={FOUR_PATH} />
      </svg>
    </svg>
  );
}
