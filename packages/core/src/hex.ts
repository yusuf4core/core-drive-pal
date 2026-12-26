// Hexagon tracks for the 4 Cores, as drawn in apps/mobile/src/components/HexRing.tsx. Pure.

/** A pointy-top hexagon, drawn clockwise from the top vertex, as an SVG path. */
export function hexPath(radius: number, centreX: number, centreY: number = centreX): string {
  const x = 0.8660254 * radius;
  const r2 = radius / 2;
  const cx = centreX;
  const cy = centreY;
  return `M ${cx},${cy - radius} L ${cx + x},${cy - r2} L ${cx + x},${cy + r2} L ${cx},${cy + radius} L ${cx - x},${cy + r2} L ${cx - x},${cy - r2} Z`;
}

/** A regular hexagon's sides equal its radius, so the outline is six radii long. */
export function hexPerimeter(radius: number): number {
  return 6 * radius;
}

/** Dash offset that shows `percent` of the outline, starting at the top vertex. */
export function hexDashOffset(radius: number, percent: number): number {
  const pct = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  return hexPerimeter(radius) * (1 - pct / 100);
}

/**
 * Whether lines of text, stacked and centred, each sit inside the hexagon track with `padding` to spare. Each line is
 * checked at its own height: a short line near the middle has more room than the block's widest corner would allow.
 */
export function hexLinesFit(radius: number, stroke: number, padding: number, lines: Array<{ width: number; height: number }>): boolean {
  const apothem = 0.8660254 * radius - stroke / 2 - padding;
  if (apothem <= 0) return false;
  const circum = apothem / 0.8660254;
  let top = -lines.reduce((n, l) => n + l.height, 0) / 2;
  for (const l of lines) {
    const bottom = top + l.height;
    const reach = Math.max(Math.abs(top), Math.abs(bottom));
    const half = l.width / 2;
    if (half > apothem + 1e-9 || reach > circum - half / Math.sqrt(3) + 1e-9) return false;
    top = bottom;
  }
  return true;
}

/**
 * The widest each line may be, stacked and centred inside the hexagon track with `padding` to spare, by the same
 * measure as hexLinesFit: a line of exactly this width still fits. A ring's counting figure is drawn in a box this
 * wide, its digits centred, so the box never depends on the figure it showed before and never cuts a digit off.
 * Whole points, rounded down; 0 where a line has no room.
 */
export function hexLineRoom(radius: number, stroke: number, padding: number, lines: Array<{ height: number }>): number[] {
  const apothem = 0.8660254 * radius - stroke / 2 - padding;
  if (!(apothem > 0)) return lines.map(() => 0);
  const circum = apothem / 0.8660254;
  let top = -lines.reduce((n, l) => n + l.height, 0) / 2;
  return lines.map((l) => {
    const bottom = top + l.height;
    const reach = Math.max(Math.abs(top), Math.abs(bottom));
    top = bottom;
    const half = Math.min(apothem, (circum - reach) * Math.sqrt(3));
    return half > 0 ? Math.floor(2 * half) : 0;
  });
}
