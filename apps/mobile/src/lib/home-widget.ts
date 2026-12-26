// The home-screen widget's glue: today's 4 Cores and the streak to the iPhone widget (through the App Group) and the
// Android widgets (Glance). What it shows comes from packages/core/src/home-widget.ts. On iPhone redrawn only when
// something on it changes, since iOS budgets widget reloads; on Android also after a light or dark switch and whenever
// the app comes to the front (watchHomeWidget).
import { homeWidgetNeedsRedraw, homeWidgetTimeline, signedOutHomeWidget, type HomeWidgetData, type HomeWidgetScheme } from "@4core/core/home-widget";
import { Appearance, AppState, Platform } from "react-native";
import { coreColours, coreTextColours, palette } from "@/ui/tokens";
import { widgetFlame, widgetFlameFolder } from "@/lib/widget-flame";
import { afterWidgetUpdate } from "@4core/core/streak-flame";
import type { TodayCoresProps, WidgetColours } from "@/widgets/TodayCores";
import type { Widget } from "expo-widgets";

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

type Widgets = { ios: Widget<TodayCoresProps> } | { android: Widget<TodayCoresProps>[] };

/** The widget types, on builds that have them. */
function widgets(): Widgets | null {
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

let last: HomeWidgetData | null = null;
let lastScheme: HomeWidgetScheme | null = null;

const phoneScheme = (): HomeWidgetScheme | null => {
  const s = Appearance.getColorScheme();
  return s === "light" || s === "dark" ? s : null;
};

/** Shows these figures on the home-screen widgets, if they differ from what is there (homeWidgetNeedsRedraw in core). */
export function showOnHomeWidget(data: HomeWidgetData, nowMs = Date.now(), o: { cameToFront?: boolean } = {}): void {
  const scheme = phoneScheme();
  if (!homeWidgetNeedsRedraw({ platform: Platform.OS, last, lastScheme, next: data, scheme, cameToFront: o.cameToFront })) return;
  const kinds = widgets();
  if (!kinds) return;
  // Signed out the widget shows no streak, so no flame is asked for or saved.
  const flameFor = (d: HomeWidgetData) => (d.signedIn ? widgetFlame(d.streakDays) : null);
  const props: TodayCoresProps = { ...data, colours: COLOURS, flame: flameFor(data) };
  const given: (string | undefined)[] = [props.flame?.uri];
  try {
    // Flame files from earlier drawings are deleted only once this update has gone through (afterWidgetUpdate).
    afterWidgetUpdate(widgetFlameFolder(), given, () => {
      if ("ios" in kinds) {
        const now = new Date(nowMs);
        const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
        const entries = homeWidgetTimeline(data, nowMs, nextDay).map((e) => ({ date: e.date, props: { ...e.props, colours: COLOURS, flame: flameFor(e.props) } }));
        for (const e of entries) given.push(e.props.flame?.uri);
        kinds.ios.updateTimeline(entries);
      } else {
        for (const w of kinds.android) w.updateSnapshot(props);
      }
    });
    last = data;
    lastScheme = scheme;
  } catch (e) {
    // The system said no: try again next time.
    if (__DEV__) console.warn("Home widget not updated", e);
  }
}

/** After sign-out: the widget keeps no numbers from the account. */
export function clearHomeWidget(): void {
  showOnHomeWidget(signedOutHomeWidget());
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
    if (last) showOnHomeWidget(last, Date.now(), { cameToFront });
  };
  const scheme = Appearance.addChangeListener(() => again(false));
  const front = AppState.addEventListener("change", (s) => s === "active" && again(true));
  return () => {
    scheme.remove();
    front.remove();
  };
}
