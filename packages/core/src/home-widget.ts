// The home-screen widget: today's 4 Cores and the streak, nothing else. Anyone can see a home screen, so it never
// carries weight, body metrics, food, calories, messages or anything about other members: only four percentages and a
// day count. The app passes these to the widget (iPhone through the App Group, Android through Glance), which draws
// them with no network and no account.
import type { CoreId } from "./cores.ts";
import { t as tx } from "./i18n.ts";

/** A tap anywhere on the widget opens Today. */
export const HOME_WIDGET_URL = "fourcore:///";

export const HOME_WIDGET_CORES: readonly CoreId[] = ["energy", "performance", "hydration", "recovery"];

export type HomeWidgetCore = {
  id: CoreId;
  /** “Energy”, under the ring on the medium widget. */
  label: string;
  /** 0 to 100, whole numbers. */
  pct: number;
};

export type HomeWidgetData = {
  /** False when nobody is signed in: the widget asks them to open the app and shows no numbers. */
  signedIn: boolean;
  /** “Today”, or “4Core” when signed out. */
  title: string;
  cores: HomeWidgetCore[];
  streakDays: number;
  /** “12 day streak”, or “No streak yet”. */
  streakLine: string;
  /** Only when signed out: “Sign in to see today’s 4 Cores”. Empty otherwise: never null, which the iPhone's App Group
   * storage cannot hold. */
  message: string;
  url: string;
};

export type HomeWidgetInput = {
  cores: Record<CoreId, number> | null;
  streakDays: number;
};

const pct = (n: number) => (Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : 0);

/** What the widget shows for a signed-in member. Cores still loading count as 0 rather than hiding the widget. */
export function homeWidget(input: HomeWidgetInput): HomeWidgetData {
  const days = Math.max(0, Math.floor(input.streakDays || 0));
  return {
    signedIn: true,
    title: tx("game:homeWidget.today"),
    cores: HOME_WIDGET_CORES.map((id) => ({ id, label: tx(`game:game.cores.${id}`), pct: pct(input.cores?.[id] ?? 0) })),
    streakDays: days,
    streakLine: days > 0 ? tx("game:homeWidget.streak", { count: days }) : tx("game:homeWidget.noStreak"),
    message: "",
    url: HOME_WIDGET_URL,
  };
}

/** After sign-out, and before anyone has signed in: no numbers at all. */
export function signedOutHomeWidget(): HomeWidgetData {
  return {
    signedIn: false,
    title: tx("game:homeWidget.openApp"),
    cores: HOME_WIDGET_CORES.map((id) => ({ id, label: tx(`game:game.cores.${id}`), pct: 0 })),
    streakDays: 0,
    streakLine: "",
    message: tx("game:homeWidget.signIn"),
    url: HOME_WIDGET_URL,
  };
}

/**
 * The iPhone timeline: today's figures now, then the Cores back at 0 when the next day starts, so the widget never
 * shows yesterday's Cores as today's if the app is not opened. The streak is kept: the app corrects it on next open.
 * Android has no timelines; the app refreshes it when opened and after every log.
 */
export function homeWidgetTimeline(data: HomeWidgetData, nowMs: number, nextDayStartMs: number): { date: Date; props: HomeWidgetData }[] {
  const now = { date: new Date(nowMs), props: data };
  if (!data.signedIn || !(nextDayStartMs > nowMs)) return [now];
  return [now, { date: new Date(nextDayStartMs), props: { ...data, cores: data.cores.map((c) => ({ ...c, pct: 0 })) } }];
}

/** Whether the widget needs redrawing: saves a reload (which iOS budgets) when nothing it shows has changed. */
export function homeWidgetChanged(a: HomeWidgetData | null, b: HomeWidgetData): boolean {
  if (!a) return true;
  return a.signedIn !== b.signedIn || a.streakLine !== b.streakLine || a.title !== b.title || a.cores.some((c, i) => c.pct !== b.cores[i]?.pct || c.label !== b.cores[i]?.label);
}
