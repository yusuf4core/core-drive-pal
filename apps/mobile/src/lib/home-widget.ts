// The home-screen widget's glue: today's 4 Cores and the streak to the iPhone widget (through the App Group) and the
// Android widgets (Glance). What it shows comes from packages/core/src/home-widget.ts. On iPhone redrawn only when
// something on it changes, since iOS budgets widget reloads; on Android also after a light or dark switch and whenever
// the app comes to the front (watchHomeWidget). The sending itself, and what was last shown, is lib/home-widget-send.ts.
import type { HomeWidgetData, HomeWidgetScheme } from "@4core/core/home-widget";
import { Appearance, AppState, Platform } from "react-native";
import { coreColours, coreTextColours, palette } from "@/ui/tokens";
import { widgetFlame, widgetFlameFolder } from "@/lib/widget-flame";
import { homeWidgetSender, type WidgetKinds } from "@/lib/home-widget-send";
import type { WidgetColours } from "@/widgets/TodayCores";

const colours = (mode: "light" | "dark"): WidgetColours => {
  const core = coreColours[mode];
  // Ring tracks are the core's own colour, faint (as on Today).
  const faint = (hex: string) => `${hex}33`;
  return {
    bg: palette[mode].surface,
    text: palette[mode].text,
    muted: palette[mode].textMuted,
    streak: core.energy,
    // The darker Energy used for text: 5:1 on the light surface, where the ring colour is under 4.5:1.
    streakText: coreTextColours[mode].energy,
    core: { ...core },
    track: { energy: faint(core.energy), performance: faint(core.performance), hydration: faint(core.hydration), recovery: faint(core.recovery) },
  };
};
const COLOURS = { light: colours("light"), dark: colours("dark") };

/** The widget types, on builds that have them. */
function widgets(): WidgetKinds | null {
  try {
    if (Platform.OS === "ios") return { ios: require("@/widgets/TodayCores").default };
    if (Platform.OS === "android") {
      const w = require("@/widgets/TodayCoresAndroid");
      return { android: [w.TodayCores, w.TodayCoresSmall] };
    }
  } catch {
    // A build from before expo-widgets was added.
  }
  return null;
}

const phoneScheme = (): HomeWidgetScheme | null => {
  const s = Appearance.getColorScheme();
  return s === "light" || s === "dark" ? s : null;
};

const sender = homeWidgetSender({
  platform: Platform.OS,
  widgets,
  scheme: phoneScheme,
  flame: widgetFlame,
  folder: widgetFlameFolder,
  colours: COLOURS,
  warn: (what, e) => {
    if (!__DEV__) return;
    if (what === "clear") console.warn("Home widget not cleared", e);
    else console.warn("Home widget not updated", e);
  },
});

/** Shows these figures on the home-screen widgets, if they differ from what is there (homeWidgetNeedsRedraw in core). */
export function showOnHomeWidget(data: HomeWidgetData, nowMs = Date.now(), o: { cameToFront?: boolean } = {}): void {
  sender.show(data, nowMs, o);
}

/** After sign-out: the widget keeps no numbers from the account (homeWidgetSender's clear). */
export function clearHomeWidget(): void {
  sender.clear();
}

/**
 * Android: draws the widget again with what it last showed when the phone switches between light and dark, and each
 * time the app comes to the front. Its colours are fixed when drawn, and a launcher can put back an old drawing with
 * the rings wrongly filled; a fresh drawing puts both right. Returns the unsubscribe. Nothing on iPhone, whose widget
 * follows light and dark by itself.
 */
export function watchHomeWidget(): () => void {
  if (Platform.OS !== "android") return () => undefined;
  const again = (cameToFront: boolean) => {
    const last = sender.lastShown();
    if (last) showOnHomeWidget(last, Date.now(), { cameToFront });
  };
  const scheme = Appearance.addChangeListener(() => again(false));
  const front = AppState.addEventListener("change", (s) => s === "active" && again(true));
  return () => {
    scheme.remove();
    front.remove();
  };
}
