// The home-screen widget: today's 4 Cores and the streak, nothing else. Anyone can see a home screen, so it never
// carries weight, body metrics, food, calories, messages or anything about other members: only four percentages and a
// day count. The app passes these to the widget (iPhone through the App Group, Android through Glance), which draws
// them with no network and no account.
import type { CoreId } from "./cores.ts";
import { localDateKey } from "./data.ts";
import { formatNumber, t as tx } from "./i18n.ts";

/** A tap anywhere on the widget opens Today. */
export const HOME_WIDGET_URL = "fourcore:///";

export const HOME_WIDGET_CORES: readonly CoreId[] = ["energy", "performance", "hydration", "recovery"];

export type HomeWidgetCore = {
  id: CoreId;
  /** “Energy”, beside or under every ring: colour alone never tells the Cores apart. */
  label: string;
  /** 0 to 100, whole numbers. */
  pct: number;
  /** “71%”, in the member's language. */
  text: string;
};

export type HomeWidgetData = {
  /** False when nobody is signed in: the widget asks them to open the app and shows no numbers. */
  signedIn: boolean;
  /** “Today”, or “4Core” when signed out. */
  title: string;
  /** The local date the figures are for, “2026-12-22”. Empty when signed out. */
  day: string;
  cores: HomeWidgetCore[];
  /**
   * The Cores once the next day has started: all at 0. The Android widget draws these instead of `cores` when it is
   * drawn on a later day than `day` (homeWidgetForDay), so after midnight it never shows yesterday's Cores as today's.
   */
  newDayCores: HomeWidgetCore[];
  /** What a screen reader says for the widget on a later day. */
  newDaySpoken: string;
  streakDays: number;
  /** “12-day streak”, or “No streak yet”. */
  streakLine: string;
  /** What a screen reader says for the whole widget. */
  spoken: string;
  /** Only when signed out: “Sign in to see today’s 4 Cores”. Empty otherwise: never null, which the iPhone's App Group
   * storage cannot hold. */
  message: string;
  url: string;
};

export type HomeWidgetInput = {
  cores: Record<CoreId, number> | null;
  streakDays: number;
  /** The local date, “2026-12-22”. */
  day: string;
};

const pct = (n: number) => (Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : 0);

function core(id: CoreId, value: number): HomeWidgetCore {
  const p = pct(value);
  return { id, label: tx(`game:game.cores.${id}`), pct: p, text: formatNumber(p / 100, { style: "percent" }) };
}

const spoken = (cores: HomeWidgetCore[], streakLine: string) =>
  tx("game:homeWidget.spoken", { cores: cores.map((c) => tx("game:homeWidget.spokenCore", { label: c.label, value: c.text })).join(", "), streak: streakLine });

/** What the widget shows for a signed-in member. Cores still loading count as 0 rather than hiding the widget. */
export function homeWidget(input: HomeWidgetInput): HomeWidgetData {
  const days = Math.max(0, Math.floor(Number.isFinite(input.streakDays) ? input.streakDays : 0));
  const cores = HOME_WIDGET_CORES.map((id) => core(id, input.cores?.[id] ?? 0));
  const newDayCores = HOME_WIDGET_CORES.map((id) => core(id, 0));
  const streakLine = days > 0 ? tx("game:celebrations.dayStreak", { days: formatNumber(days) }) : tx("game:homeWidget.noStreak");
  return {
    signedIn: true,
    title: tx("game:homeWidget.today"),
    day: input.day,
    cores,
    newDayCores,
    newDaySpoken: spoken(newDayCores, streakLine),
    streakDays: days,
    streakLine,
    spoken: spoken(cores, streakLine),
    message: "",
    url: HOME_WIDGET_URL,
  };
}

/** After sign-out, and before anyone has signed in: no numbers at all. */
export function signedOutHomeWidget(): HomeWidgetData {
  const title = tx("game:homeWidget.openApp");
  const message = tx("game:homeWidget.signIn");
  const cores = HOME_WIDGET_CORES.map((id) => core(id, 0));
  return {
    signedIn: false,
    title,
    day: "",
    cores,
    newDayCores: cores,
    newDaySpoken: `${title}. ${message}`,
    streakDays: 0,
    streakLine: "",
    spoken: `${title}. ${message}`,
    message,
    url: HOME_WIDGET_URL,
  };
}

/** The local date of a moment, “2026-12-22”, written as `day` is. */
export const localDayKey = (d: Date): string => localDateKey(d);

/**
 * What the widget shows when drawn on a given local day: the figures as given on their own day, and the Cores back at
 * 0 on any later day (the streak is kept: the app corrects it on next open). Signed out, always as given.
 *
 * The Android widget (TodayCoresAndroid.tsx) does the same when it is drawn, by comparing `day` with the phone's date,
 * since a widget function can use nothing but its props. Android redraws it at midnight without the app
 * (modules/widget-refresh), so it can say “Today” as the iPhone does.
 */
export function homeWidgetForDay(data: HomeWidgetData, day: string): HomeWidgetData {
  if (!data.signedIn || data.day === day) return data;
  return { ...data, cores: data.newDayCores, spoken: data.newDaySpoken };
}

/**
 * The iPhone timeline: today's figures now, then the Cores back at 0 when the next day starts, so the widget never
 * shows yesterday's Cores as today's if the app is not opened (homeWidgetForDay).
 */
export function homeWidgetTimeline(data: HomeWidgetData, nowMs: number, nextDayStartMs: number): { date: Date; props: HomeWidgetData }[] {
  const now = { date: new Date(nowMs), props: data };
  if (!data.signedIn || !(nextDayStartMs > nowMs)) return [now];
  return [now, { date: new Date(nextDayStartMs), props: homeWidgetForDay(data, localDayKey(new Date(nextDayStartMs))) }];
}

/**
 * Whether the widget needs redrawing: saves a reload (which iOS budgets) when nothing it shows has changed. A new day
 * always redraws, even with the same figures: the iPhone timeline has already cleared the Cores at midnight.
 */
export function homeWidgetChanged(a: HomeWidgetData | null, b: HomeWidgetData): boolean {
  if (!a) return true;
  return a.signedIn !== b.signedIn || a.day !== b.day || a.streakLine !== b.streakLine || a.title !== b.title || a.cores.some((c, i) => c.pct !== b.cores[i]?.pct || c.label !== b.cores[i]?.label);
}

export type HomeWidgetScheme = "light" | "dark";

export type HomeWidgetRedraw = {
  platform: string;
  /** What the widget was last given, and the phone's light or dark then. Null before anything was given. */
  last: HomeWidgetData | null;
  lastScheme: HomeWidgetScheme | null;
  next: HomeWidgetData;
  scheme: HomeWidgetScheme | null;
  /** The app has just come back to the front. */
  cameToFront?: boolean;
};

/**
 * Whether to give the widget its figures again. New figures always redraw (homeWidgetChanged). On Android also when the
 * phone switches between light and dark, and whenever the app comes to the front: the Android widget's colours are
 * fixed when it is drawn (expo-widgets gives Glance one colour, not a light and dark pair), so after a switch it keeps
 * the old ones, and the launcher can put back its last drawing with the rings wrongly filled. Drawing it afresh from
 * the figures puts both right, and Android does not limit how often a widget is drawn. The iPhone widget follows light
 * and dark by itself and iOS budgets reloads, so only new figures redraw it.
 */
export function homeWidgetNeedsRedraw(r: HomeWidgetRedraw): boolean {
  if (homeWidgetChanged(r.last, r.next)) return true;
  if (r.platform !== "android") return false;
  return r.cameToFront === true || r.scheme !== r.lastScheme;
}
