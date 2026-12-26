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
    // A fill under white text: buttons, the selected day pill, the + Log hexagon. White on it is 10.3:1.
    accent: "#5802ae",
    // Accent words and icons. At least 4.5:1 on bg, surface, surface2 and accentSoft (tests/text-contrast.test.ts).
    accentText: "#5802ae",
    // A mark with no text in it: progress fills, focus and selection borders, switch tracks, drop lines. At least 3:1
    // against bg, surfaces and the track, with or without Increase Contrast. Never a fill under white text.
    accentMark: "#5802ae",
    accentSoft: "#f5eeff",
    onAccent: "#ffffff",
    track: "#e8e8e8",
    // Story card progress (the weekly recap and Wrapped): fill against track, and each against the page, at 3:1 or
    // more in every mode, Increase Contrast included (it does not change them).
    storyFill: "#5802ae",
    storyTrack: "#8e8e8e",
    bar: "#000000",
    // Fuel macro bars: protein fills the Energy core, so it takes the Energy colour; carbs and fat take the text colour,
    // softened. Not the track grey, so they never look switched off. At least 3:1 against the card and the track.
    macroNeutral: "rgba(0,0,0,0.55)",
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
    // The brand purple lightened for a dark ground, as the share cards, maps and the Core league already use.
    accentText: "#b98bff",
    // A step deeper than accentText, so a white switch thumb or tick on it still reads (3.2:1) while it keeps 3:1
    // against every ground and the track, Increase Contrast included. Still never a fill under white text.
    accentMark: "#a378fc",
    accentSoft: "rgba(155,92,255,0.16)",
    onAccent: "#ffffff",
    track: "#2a2a2a",
    // Story card progress: see the light palette.
    storyFill: "#d8bfff",
    storyTrack: "#666666",
    bar: "#d8d8d8",
    macroNeutral: "rgba(255,255,255,0.6)",
    inputBg: "#1f1f1f",
    success: "#b98bff",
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

type Widen<T> = T extends string ? string : { readonly [K in keyof T]: Widen<T[K]> };
/** A palette's shape, with any colour in each slot (Increase Contrast swaps some in). */
export type Colours = Widen<(typeof palette)["light"]>;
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
  // The one big figure on a story card (the weekly recap and Wrapped).
  figure: { fontFamily: fonts.display, fontSize: 56, lineHeight: 76 },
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

/** How far body text grows with the phone's text size (Text's maxFontSizeMultiplier for all but the large variants). */
export const BODY_MAX_FONT_SCALE = 2;

/**
 * A gap inside a line of text, between two pieces laid out side by side (“5:02” and “Fastest”), that grows with the
 * text as a space would: the same at the default size, wider or narrower as the text is.
 */
export function textGap(gap: number, fontScale: number, maxScale: number = BODY_MAX_FONT_SCALE): number {
  return Math.round(gap * Math.min(fontScale, maxScale));
}

export const radius = { detail: 2, inner: 20, card: 28, hero: 32, sheet: 32, pill: 999 } as const;

/** Smallest touch target, as the web app's 48px button floor. */
export const touch = 48;

/**
 * The touch area around a one-line text link beside a heading, such as “Start one”: about 18 pt tall at the default
 * text size, it reaches 44 without growing the row, so nothing moves and VoiceOver still reads the heading first.
 * It reaches further up than down: the card under the row is 8 pt below and drawn later, so it takes any touch that
 * overlaps it, while above there is the 16 pt gap between sections. 17 up (1 to the row's edge and the 16 pt gap)
 * plus 18 of text plus 9 down (1 and the 8 pt gap) is 44, and touches neither the card nor what is above.
 */
export const textLinkSlop = { top: 17, bottom: 9, left: 8, right: 8 } as const;

/** A Button's height at the default text size. Layouts that keep room for buttons reserve this, not `touch`. */
export const control = 52;

/** A control shown but not usable for now, as Button draws it. */
export const disabledOpacity = 0.45;

/**
 * Increase Contrast: secondary text, borders and tracks a step stronger, laid over the palette. Everything else
 * already passes at the higher level.
 */
export const increasedContrast = {
  light: { textMuted: "#2e2e2e", border: "rgba(0,0,0,0.3)", borderStrong: "rgba(0,0,0,0.5)", track: "#d0d0d0" },
  dark: { textMuted: "#e2e2e2", border: "rgba(255,255,255,0.3)", borderStrong: "rgba(255,255,255,0.5)", track: "#3d3d3d" },
} as const;

/**
 * The chosen tab's pill in a dark SegmentedControl, laid over its surface2 track. Standard: about 3.2:1 against the
 * track with white words about 5.2:1. Increase Contrast: a step stronger, about 3.5:1 with white words about 4.7:1.
 * Light keeps the plain surface. Checked in tests/segment-pill.test.ts.
 */
export const segmentPillDark = { standard: "rgba(255,255,255,0.35)", increased: "rgba(255,255,255,0.38)" } as const;

// Colours outside the light and dark palettes. Every colour in the app is written down in this file, grouped by what
// it is for; tests/raw-hex.test.ts fails on a colour written anywhere else.

/** The same in light and dark: marks on a solid colour, a photo or the camera. */
export const fixed = {
  white: "#ffffff",
  black: "#000000",
  grey: "#8a8a8a",
  /** Behind white text or a white icon laid over a photo or the camera feed. */
  scrim: "rgba(0,0,0,0.55)",
} as const;

/**
 * The always-dark screens and cards: a live workout, a run, the music player, the camera, photo capture and the
 * session card on Train. Dark in both modes so they read at a glance mid-set or mid-run.
 */
export const immersive = {
  bg: "#000000",
  camera: "#0a0a0a",
  surface: "#151515",
  ground: "#1f1f1f",
  raised: "#2a2a2a",
  text: "#ffffff",
  body: "#e8e8e8",
  dim: "#d8d8d8",
  muted: "#c4c4c4",
  accent: "#c9a6ff",
  /**
   * A mark with no text in it on the dark ground: a switch that is on. The dark theme's accentMark, as `accent` is too
   * light for the white switch thumb (about 1.9:1); this keeps 3:1 under the thumb, on the ground and against off.
   */
  accentMark: "#a378fc",
  accentSoft: "#e5d4ff",
  label: "#d8bfff",
  frame: "#9b5cff",
  error: "#ff8a80",
  live: "#34c759",
  paused: "#ffb340",
  /** A divider or quiet outline on the dark ground. */
  hairline: "rgba(255,255,255,0.16)",
  /** A control's edge on the dark ground, where it must read as a button. */
  hairlineStrong: "rgba(255,255,255,0.24)",
  /** A brand purple wash behind the personal bests card at the end of a workout or a run. */
  accentGround: "rgba(88,2,174,0.28)",
  /** The pose guide over the camera feed, and its faint centre line. */
  guide: "rgba(255,255,255,0.8)",
  guideFaint: "rgba(255,255,255,0.35)",
} as const;

/** Route maps: the line, start and finish pins, and the ground under an outline when there is no map. */
export const mapColours = { line: "#b98bff", start: "#34c759", finish: "#ff3b30", ground: { light: "#f4effa", dark: "#151515" } } as const;

/**
 * Suggested routes on a map (components/routes/LoopsMap). The chosen route is the mark purple on a wider halo of the
 * ground it would sit on (white in light, the run screen's black in dark), so it reads at 3:1 on any tile, parks
 * included; the other routes are thinner and quieter under it, light enough not to read as footpaths in dark.
 * Checked against measured Apple Maps tiles in tests/text-contrast.test.ts.
 */
export const routeLines = {
  light: { chosen: palette.light.accentMark, halo: palette.light.surface, other: palette.light.borderStrong },
  dark: { chosen: immersive.accentMark, halo: immersive.bg, other: "rgba(255,255,255,0.4)" },
} as const;

/** Other companies' marks, in their own colours as their guidelines ask. */
export const brandMarks = {
  google: {
    red: "#EA4335",
    blue: "#4285F4",
    yellow: "#FBBC05",
    green: "#34A853",
    button: { light: { border: "#747775", fill: "#ffffff", text: "#1f1f1f" }, dark: { border: "#8e918f", fill: "#131314", text: "#e3e3e3" } },
  },
  // Sign in with Apple, drawn where Apple's own button is not available (Android): black on light, white on dark, as
  // Apple's guidelines ask.
  apple: { button: { light: { fill: "#000000", text: "#ffffff" }, dark: { fill: "#ffffff", text: "#000000" } } },
  // Simple Icons (CC0). Amazon Music is not in the set, so it gets a plain note on this blue.
  music: { "spotify": "#1ed760", "apple-music": "#fa243c", "audible": "#f8991c", "youtube-music": "#ff0000", "other": "#4a5cff" },
} as const;

/** Share cards: their own dark and light, drawn at 1080 wide whatever the phone's mode. */
export const shareColours = {
  dark: { bg: "#0a0a0a", glow: "#4a0b8c", text: "#ffffff", muted: "#c4c4c4", accent: "#b98bff", panel: "#1c1724", soft: "#5a3a94", empty: "#34303a", line: "#4a4650", art: "#8d8796" },
  light: { bg: "#ffffff", glow: "#d9bcff", text: "#000000", muted: "#4a4a4a", accent: "#5802ae", panel: "#f4effa", soft: "#b98ce8", empty: "#e0dde4", line: "#bcb8c2", art: "#3a3540" },
  flame: "#f26b1d",
  // Instagram fills the rest of a Story with these, top to bottom.
  storyGround: { dark: ["#4a0b8c", "#0a0a0a"], light: ["#efe3ff", "#ffffff"] },
  // Behind a sticker preview, so its edge shows.
  stickerGround: { dark: "#3d3d3d", light: "#e4e4e4" },
} as const;

/**
 * The 4Core Plus mark (components/plus/mark.ts): the brand purple on a light ground; on a dark ground the lighter brand
 * purple the app already uses for purple text (accentText). A pill is always the brand purple with white words.
 */
/**
 * The 4Core Plus mark (components/plus/mark.ts). `ink` and `logo`: the 4Core logo's own black and white, never
 * recoloured. `plus`: the word or “+” in brand purple, lightened on a dark ground as accentText is. `badge` under a
 * white “+”: the selected tab hexagon's purples (white on the dark one is 3.2:1, enough for a mark with no words).
 */
export const plusMarkColours = {
  light: { ink: "#000000", logo: "black", plus: "#5802ae", badge: "#5802ae", onBadge: "#ffffff" },
  dark: { ink: "#ffffff", logo: "white", plus: "#b98bff", badge: "#a378fc", onBadge: "#ffffff" },
} as const;

/** The tab icon SVGs: line, fill and mark, and the inactive grey close to the system tab bar's. */
export const tabIconColours = {
  ink: "#000000",
  paper: "#ffffff",
  // The selected hexagon carries a white glyph, so dark uses accentMark, not the lighter accentText: white on it 3.2:1.
  purple: { light: "#5802ae", dark: "#a378fc" },
  inactive: { light: "#8a8a8e", dark: "#98989f" },
  // The /dev/icons preview's grounds.
  grounds: { page: "#7a7a7a", plain: "#ffffff", grey: "#8a8a8a" },
} as const;

/** League badges and medals: metals and stones darkest to lightest, their text tints, and confetti. */
export const leagueColours = {
  ramps: {
    Bronze: ["#4a2410", "#86491f", "#b5713a", "#dfa16a", "#ffe1c4"],
    Silver: ["#4d555e", "#7f8993", "#aab3bc", "#d6dce2", "#ffffff"],
    Gold: ["#6b4703", "#a87412", "#d9a521", "#f5cf57", "#fff6cf"],
    Platinum: ["#1d3552", "#3f6a94", "#82b2dc", "#c9e6fb", "#f7fcff"],
    Diamond: ["#12306f", "#2360c4", "#3f9bf0", "#8fd6ff", "#effbff"],
    Core: ["#08050f", "#140b24", "#22123d", "#3a1d66", "#6a36b8"],
  },
  tints: {
    Bronze: { light: { text: "#8a4b1c", soft: "#f7ebe0" }, dark: { text: "#e0a06a", soft: "#2b1f16" } },
    Silver: { light: { text: "#56616d", soft: "#eceff2" }, dark: { text: "#c3ccd6", soft: "#23272b" } },
    Gold: { light: { text: "#7d5a00", soft: "#fbf3da" }, dark: { text: "#f0c64a", soft: "#2a2412" } },
    Platinum: { light: { text: "#2d5f8c", soft: "#e6f2fc" }, dark: { text: "#a6d2f5", soft: "#152331" } },
    Diamond: { light: { text: "#1d58b5", soft: "#e2f0ff" }, dark: { text: "#7cc8ff", soft: "#122338" } },
    Core: { light: { text: "#5802ae", soft: "#f0e6fb" }, dark: { text: "#b98bff", soft: "#22163a" } },
  },
  // Going down: a muted red, never an alarm.
  down: { light: { text: "#9a3b3b", soft: "#f8eaea" }, dark: { text: "#e29a9a", soft: "#2b1a1a" } },
  confetti: {
    Bronze: ["#b5713a", "#dfa16a", "#ffe1c4", "#86491f"],
    Silver: ["#aab3bc", "#d6dce2", "#7f8993", "#ffffff"],
    Gold: ["#d9a521", "#f5cf57", "#fff0b0", "#a87412"],
    Platinum: ["#82b2dc", "#c9e6fb", "#3f6a94", "#eef8ff"],
    Diamond: ["#3f9bf0", "#8fd6ff", "#7b6bff", "#d9f4ff"],
  },
  brand: "#5802ae",
  light: "#ffffff",
  // Diamond's ice face and table, and its bevel from shadow to highlight.
  ice: [[0, "#d6eeff"], [0.18, "#ffffff"], [0.3, "#bfe3ff"], [0.48, "#7fb0dc"], [0.6, "#d9f0ff"], [0.68, "#ffffff"], [0.82, "#8ab9e2"], [1, "#4f7ca8"]],
  iceDeep: "#7b6bff",
  iceBevel: ["#5d6f92", "#93a5c4", "#c3d0e4", "#e6eef8", "#ffffff"],
  // Core league: a rim in every Core's colour plus pink and gold, a deep purple face and a glowing mark.
  coreRim: { pink: "#ff6fae", gold: "#ffd166" },
  coreFace: [[0, "#2c1650"], [0.35, "#150a28"], [0.55, "#3a1d66"], [0.7, "#150a28"], [1, "#08050f"]],
  coreMark: [[0, "#ffffff"], [0.5, "#e3d2ff"], [1, "#b98bff"]],
  coreShadow: "#1a0c30",
  medals: {
    level: ["#22004a", "#430086", "#6a1cc4", "#9b5cff", "#dcc6ff"],
    streak: ["#5a2a00", "#a34f00", "#dd7a00", coreColours.dark.energy, "#ffe6bf"],
    strength: ["#22004a", "#430086", "#6a1cc4", "#9b5cff", "#dcc6ff"],
    fuel: ["#00264d", "#004a8f", "#1a74d1", coreColours.dark.hydration, "#d3e9ff"],
    explorer: ["#0b3a17", "#146b2b", "#1f9c40", coreColours.dark.recovery, "#d4f7dc"],
    social: ["#4a0b2b", "#851650", "#bd2f78", "#ef6fae", "#ffd5e8"],
  },
  blank: ["#26262a", "#3a3a40", "#4a4a52", "#5c5c66", "#74747f"],
} as const;
