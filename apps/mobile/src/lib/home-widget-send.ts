// Sends the home-screen widgets what they show, and remembers what they last showed. The natives (expo-widgets, the
// flame file) are passed in by lib/home-widget.ts, so this runs in tests as it does on the phone.
//
// No null anywhere in a widget's props: on iPhone expo-widgets saves them to the App Group's UserDefaults, which
// refuses null (a JS null arrives as NSNull, not a property-list value), so the whole update throws. An absent value is
// left out instead (expo-modules-core drops undefined keys).
import { homeWidgetNeedsRedraw, homeWidgetTimeline, signedOutHomeWidget, type HomeWidgetData, type HomeWidgetScheme } from "@4core/core/home-widget";
import { afterWidgetUpdate, type FlameFolder } from "@4core/core/streak-flame";
import type { TodayCoresProps, WidgetColours } from "@/widgets/TodayCores";

type WidgetFlame = { uri: string; filled: boolean };
export type WidgetTarget = {
  updateTimeline(entries: { date: Date; props: TodayCoresProps }[]): void;
  updateSnapshot(props: TodayCoresProps): void;
};
export type WidgetKinds = { ios: WidgetTarget } | { android: WidgetTarget[] };

export type HomeWidgetDeps = {
  platform: string;
  /** The widget types, or null on builds without them. */
  widgets: () => WidgetKinds | null;
  scheme: () => HomeWidgetScheme | null;
  /** The flame for a streak, or null for none (lib/widget-flame.ts). */
  flame: (streakDays: number) => WidgetFlame | null;
  folder: () => FlameFolder | null;
  colours: { light: WidgetColours; dark: WidgetColours };
  /** In development only: which call the system refused. */
  warn: (what: "update" | "clear", e: unknown) => void;
  /** Android: after the widgets took their new props (for example, to arm a redraw at midnight). */
  afterAndroidUpdate?: () => void;
};

/** A widget's props: the flame only when signed in and there is one, and the key left out otherwise (never null). */
export function widgetProps(data: HomeWidgetData, colours: HomeWidgetDeps["colours"], flame: WidgetFlame | null): TodayCoresProps {
  return data.signedIn && flame ? { ...data, colours, flame } : { ...data, colours };
}

export function homeWidgetSender(deps: HomeWidgetDeps) {
  let last: HomeWidgetData | null = null;
  let lastScheme: HomeWidgetScheme | null = null;

  /** Throws if the system refuses. Old flame files go only once it has gone through (afterWidgetUpdate). */
  const send = (kinds: WidgetKinds, data: HomeWidgetData, nowMs: number) => {
    const given: string[] = [];
    // Signed out the widget shows no streak, so no flame is asked for or saved.
    const propsFor = (d: HomeWidgetData) => {
      const flame = d.signedIn ? deps.flame(d.streakDays) : null;
      if (flame) given.push(flame.uri);
      return widgetProps(d, deps.colours, flame);
    };
    afterWidgetUpdate(deps.folder(), given, () => {
      if ("ios" in kinds) {
        const now = new Date(nowMs);
        const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
        kinds.ios.updateTimeline(homeWidgetTimeline(data, nowMs, nextDay).map((e) => ({ date: e.date, props: propsFor(e.props) })));
      } else {
        const props = propsFor(data);
        for (const w of kinds.android) w.updateSnapshot(props);
        deps.afterAndroidUpdate?.();
      }
    });
  };

  /** Shows these figures on the widgets, if they differ from what is there (homeWidgetNeedsRedraw in core). */
  const show = (data: HomeWidgetData, nowMs = Date.now(), o: { cameToFront?: boolean } = {}): void => {
    const scheme = deps.scheme();
    if (!homeWidgetNeedsRedraw({ platform: deps.platform, last, lastScheme, next: data, scheme, cameToFront: o.cameToFront })) return;
    const kinds = deps.widgets();
    if (!kinds) return;
    try {
      send(kinds, data, nowMs);
      last = data;
      lastScheme = scheme;
    } catch (e) {
      // The system said no: try again next time.
      deps.warn("update", e);
    }
  };

  /**
   * After sign-out. The member's figures are forgotten first, so nothing redraws them (Android's watch) and the next
   * call always tries again. If the system refuses, it tries once more at once; if that fails too, nothing is kept as
   * shown, and the next call (the root layout's, while signed out) sends the signed-out widget again.
   */
  const clear = (nowMs = Date.now()): void => {
    // Already signed out on the widgets: only the usual redraw rule (an iPhone budgets its widget reloads).
    if (last && !last.signedIn) return show(signedOutHomeWidget(), nowMs);
    last = null;
    lastScheme = null;
    const kinds = deps.widgets();
    if (!kinds) return;
    const data = signedOutHomeWidget();
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        send(kinds, data, nowMs);
        last = data;
        lastScheme = deps.scheme();
        return;
      } catch (e) {
        deps.warn("clear", e);
      }
    }
  };

  return { show, clear, lastShown: () => last };
}
