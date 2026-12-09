// Hexagon tracks for the 4 Cores, as drawn in apps/web/src/components/fc/HexCores.tsx. Pure.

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
