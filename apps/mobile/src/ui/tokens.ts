// Ported from the retired web demo's styles (apps/web, in git history).

/**
 * The 4 Cores' colours. The only place they are written down: everything else reads them from here
 * (tests/core-colours.test.ts fails otherwise). Ring tracks are the same colour at low opacity.
 */
export const coreColours = {
  light: { energy: "#D45A00", performance: "#8E2DE2", hydration: "#0068D6", recovery: "#1A8F3C" },
  dark: { energy: "#FF9F0A", performance: "#BF5AF2", hydration: "#2E9BFF", recovery: "#4CD964" },
} as const;

/**
 * The 4 Cores' colours when they are words, not rings or icons. Energy and Recovery are a shade deeper in light mode
 * so small text reaches 4.5:1 on the page and on cards; the rest read well as they are.
 */
export const coreTextColours = {
  light: { energy: "#B84E00", performance: coreColours.light.performance, hydration: coreColours.light.hydration, recovery: "#1A7A3A" },
  dark: coreColours.dark,
} as const;

export const palette = {
  light: {
    bg: "#f5f5f5",
    surface: "#ffffff",
    surface2: "#ececec",
    border: "rgba(0,0,0,0.12)",
    borderStrong: "rgba(0,0,0,0.22)",
    text: "#000000",
    textMuted: "#4a4a4a",
    accent: "#5802ae",
    accentText: "#5802ae",
    accentSoft: "#f5eeff",
    onAccent: "#ffffff",
    track: "#e8e8e8",
    bar: "#000000",
    // Fuel macro bars: protein is the accent; carbs and fat are greys, fat the lighter of the two. Both at least 3:1
    // against the card, as non-text contrast needs (carbs 5.1, fat 3.45).
    macroCarbs: "#6e6e6e",
    macroFat: "#8a8a8a",
    inputBg: "#ffffff",
    success: "#5802ae",
    warn: "#b84400",
    warnBg: "#fff7ed",
    danger: "#b40036",
    dangerBg: "#fff0f4",
    // A filled red button, for actions that can't be undone. White on it passes 4.5:1 in both themes.
    dangerSolid: "#b40036",
    onDanger: "#ffffff",
    pressed: "rgba(0,0,0,0.05)",
    backdrop: "rgba(0,0,0,0.4)",
    tabBar: "#000000",
    tabBarText: "#d8d8d8",
    core: coreColours.light,
    coreText: coreTextColours.light,
  },
  dark: {
    bg: "#0a0a0a",
    surface: "#151515",
    surface2: "#1f1f1f",
    border: "rgba(255,255,255,0.12)",
    borderStrong: "rgba(255,255,255,0.24)",
    text: "#ffffff",
    textMuted: "#c4c4c4",
    accent: "#5802ae",
    accentText: "#9b5cff",
    accentSoft: "rgba(155,92,255,0.16)",
    onAccent: "#ffffff",
    track: "#2a2a2a",
    bar: "#d8d8d8",
    macroCarbs: "#a3a3a3",
    macroFat: "#7a7a7a",
    inputBg: "#1f1f1f",
    success: "#9b5cff",
    warn: "#ff944d",
    warnBg: "rgba(239,96,3,0.16)",
    danger: "#ff5c8a",
    dangerBg: "rgba(235,4,72,0.18)",
    dangerSolid: "#c8104a",
    onDanger: "#ffffff",
    pressed: "rgba(255,255,255,0.06)",
    backdrop: "rgba(0,0,0,0.6)",
    tabBar: "#000000",
    tabBarText: "#d8d8d8",
    core: coreColours.dark,
    coreText: coreTextColours.dark,
  },
} as const;

export type Colours = (typeof palette)["light" | "dark"];
export type CoreKey = keyof Colours["core"];

/** Font family names as registered with expo-font in fonts.ts. Saira for display, Geist for body. */
export const fonts = {
  display: "Saira_700Bold",
  displaySemi: "Saira_600SemiBold",
  body: "Geist_400Regular",
  bodyMedium: "Geist_500Medium",
  bodySemi: "Geist_600SemiBold",
  bodyBold: "Geist_700Bold",
} as const;

export const type = {
  display: { fontFamily: fonts.display, fontSize: 32, lineHeight: 44 },
  title: { fontFamily: fonts.display, fontSize: 26, lineHeight: 36 },
  heading: { fontFamily: fonts.displaySemi, fontSize: 20, lineHeight: 27 },
  subheading: { fontFamily: fonts.bodyBold, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 22 },
  label: { fontFamily: fonts.bodySemi, fontSize: 14, lineHeight: 18 },
  // Section headings inside a screen or sheet: sentence case, a step above label so they hold without capitals.
  section: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 20 },
  caption: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  data: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 21, fontVariant: ["tabular-nums" as const] },
} as const;

export type TypeVariant = keyof typeof type;

export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 40 } as const;

export const radius = { detail: 2, inner: 20, card: 28, hero: 32, sheet: 32, pill: 999 } as const;

/** Smallest touch target, as the web app's 48px button floor. */
export const touch = 48;
