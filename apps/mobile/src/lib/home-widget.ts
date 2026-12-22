// The home-screen widget's glue: today's 4 Cores and the streak to the iPhone widget (through the App Group) and the
// Android widgets (Glance). What it shows comes from packages/core/src/home-widget.ts. Redrawn only when something on
// it changes, since iOS budgets widget reloads.
import { homeWidgetChanged, homeWidgetTimeline, signedOutHomeWidget, type HomeWidgetData } from "@4core/core/home-widget";
import { Platform } from "react-native";
import { coreColours, coreTextColours, palette } from "@/ui/tokens";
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

/** Shows these figures on the home-screen widgets, if they differ from what is there. */
export function showOnHomeWidget(data: HomeWidgetData, nowMs = Date.now()): void {
  if (!homeWidgetChanged(last, data)) return;
  const kinds = widgets();
  if (!kinds) return;
  const props: TodayCoresProps = { ...data, colours: COLOURS };
  try {
    if ("ios" in kinds) {
      const now = new Date(nowMs);
      const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
      kinds.ios.updateTimeline(homeWidgetTimeline(data, nowMs, nextDay).map((e) => ({ date: e.date, props: { ...e.props, colours: COLOURS } })));
    } else {
      for (const w of kinds.android) w.updateSnapshot(props);
    }
    last = data;
  } catch (e) {
    // The system said no: try again next time.
    if (__DEV__) console.warn("Home widget not updated", e);
  }
}

/** After sign-out: the widget keeps no numbers from the account. */
export function clearHomeWidget(): void {
  showOnHomeWidget(signedOutHomeWidget());
}
