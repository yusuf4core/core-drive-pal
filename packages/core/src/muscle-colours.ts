// The muscle map's colours. Four levels step from dark to light (dark mode) or light to dark (light mode), so the
// strongest level always stands furthest from the card. The steps are in brightness, not only hue, so they hold with
// colour blindness. tests/muscle-map.test.mjs checks contrast. Pure.

export type MuscleShades = {
  /** The card behind the body. */
  surface: string;
  /** A muscle with no level, or not in this week's plan. */
  empty: string;
  /** Beginner, Intermediate, Advanced, Elite. */
  levels: readonly [string, string, string, string];
  week: { trained: string; behind: string; toCome: string };
};

export const MUSCLE_SHADES: Record<"light" | "dark", MuscleShades> = {
  light: {
    surface: "#ffffff",
    empty: "#e4e4e4",
    levels: ["#ae78ec", "#8434d6", "#560a9e", "#240046"],
    week: { trained: "#5802ae", behind: "#e07000", toCome: "#b8b8b8" },
  },
  dark: {
    surface: "#151515",
    empty: "#2c2c2c",
    levels: ["#7f45cb", "#9f6cf2", "#c9a6ff", "#f4eaff"],
    week: { trained: "#9b5cff", behind: "#ffa552", toCome: "#6b6b6b" },
  },
};

const channels = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

/** WCAG contrast between two #rrggbb colours, 1 to 21. */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r = 0, g = 0, bl = 0] = channels(hex).map(linear);
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// Machado, Oliveira and Fernandes 2009, full severity, on linear RGB.
const CVD = {
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
} as const;

/** How a colour looks with a form of colour blindness. */
export function simulateColourBlind(hex: string, kind: keyof typeof CVD): string {
  const rgb = channels(hex).map(linear);
  return `#${CVD[kind].map((row) => Math.round(gamma(Math.min(1, Math.max(0, row.reduce((sum, m, i) => sum + m * rgb[i]!, 0)))) * 255).toString(16).padStart(2, "0")).join("")}`;
}
