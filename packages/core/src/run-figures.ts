// The live GPS screen's big figures: how large they are drawn in the space left for them, and what a screen reader says
// for each. Pure: apps/mobile/src/app/run/index.tsx renders them.
//
// Sizes (audit finding A-025): the live screen must never scroll, and Pause or Finish must never be covered or pushed
// off it. On an iPhone SE with the music panel open, at the largest text size, the full-size figures ran under the
// panel and the buttons. So the figures are fitted to the height their area actually has: full size when there is
// room, smaller in step when there is not. They are already larger than the largest Dynamic Type size, so they never
// grow with text size (the screen sets maxFontSizeMultiplier to 1 on them). At the very smallest, the music panel gives
// way to its slim bar first, then the notes under the figures (runGiveWay).
//
// Spoken labels: a clock read as digits with colons is read badly (“12:34” as “twelve thirty-four”), so time and pace
// are said in words, “Time: 12 minutes 34 seconds”. They are read when focused, never as a live region.
import { t } from "./i18n.ts";
import { formatGpsDistance, formatGpsPace, type DistanceUnit } from "./gps-run.ts";
import { spokenDuration } from "./run-cues.ts";

/**
 * Point sizes for the time, the distance and the two paces, the gap between their rows, and the labels under them
 * (`label` is the font size, `labelLine` its line height).
 */
export type RunFigureSizes = { time: number; distance: number; pace: number; gap: number; label: number; labelLine: number };

/** The sizes when there is room for them, at the default text size. */
export const RUN_FIGURES_FULL: RunFigureSizes = { time: 96, distance: 80, pace: 44, gap: 48, label: 14, labelLine: 18 };
/** Each figure’s line is this much taller than its size: Saira’s safe line height (apps/mobile/src/ui/line-height.ts). */
export const RUN_FIGURE_LINE = 1.35;
/** The smallest the figures go, as a share of full size: pace is never under 22 points. */
export const RUN_FIGURES_MIN_SCALE = 0.5;
/** Labels grow with the text size up to this many times, as the label text style does elsewhere. */
export const RUN_LABEL_MAX_SCALE = 1.5;
/** A label is never more than this share of the smallest figure, so it never outranks what it names. */
export const RUN_LABEL_OF_FIGURE = 0.6;

/** The height the three rows take at these sizes: each figure on its own line, a label under each. */
export function runFiguresHeight(s: RunFigureSizes): number {
  return Math.ceil(RUN_FIGURE_LINE * s.time) + Math.ceil(RUN_FIGURE_LINE * s.distance) + Math.ceil(RUN_FIGURE_LINE * s.pace) + 2 * s.gap + 3 * s.labelLine;
}

const textScale = (fontScale: number) => (Number.isFinite(fontScale) && fontScale > 0 ? Math.min(fontScale, RUN_LABEL_MAX_SCALE) : 1);

/**
 * The sizes that fit `available` points of height at the phone’s text size (`fontScale`, 1 by default). Full size
 * when they fit; otherwise everything shrinks by the same share, never below RUN_FIGURES_MIN_SCALE. Labels follow the
 * text size, but never above RUN_LABEL_OF_FIGURE of the pace figure. Whole points. With no room, or a room that is
 * not a number, the figures go to their smallest.
 */
export function runFigureSizes(available: number, fontScale = 1): RunFigureSizes {
  const full = RUN_FIGURES_FULL;
  const ts = textScale(fontScale);
  const labelLine = Math.ceil(full.labelLine * ts);
  // Room for the figures once the labels are placed, less 3 points for the three figure lines rounding up.
  const room = available - 3 * labelLine - 3;
  const need = RUN_FIGURE_LINE * (full.time + full.distance + full.pace) + 2 * full.gap;
  const scale = Number.isFinite(room) ? Math.max(RUN_FIGURES_MIN_SCALE, Math.min(1, room / need)) : RUN_FIGURES_MIN_SCALE;
  const time = Math.floor(full.time * scale);
  const distance = Math.floor(full.distance * scale);
  const pace = Math.floor(full.pace * scale);
  const gap = Math.floor(full.gap * scale);
  const label = Math.min(Math.floor(full.label * ts), Math.floor(pace * RUN_LABEL_OF_FIGURE));
  return { time, distance, pace, gap, label, labelLine: Math.ceil((label * full.labelLine) / full.label) };
}

/** Whether the figures fit `available` points, even at their smallest. When they do not, something else must give. */
export function runFiguresFit(available: number, fontScale = 1): boolean {
  return Number.isFinite(available) && runFiguresHeight(runFigureSizes(available, fontScale)) <= available;
}

/**
 * A note under the figures (“Paused while you’re still…”, “4Core was closed during this session…”): body text (16 on
 * 22), its text size capped at `maxScale`, never more than `lines` lines. `gap` is the screen’s gap above it (space.lg)
 * and `between` the gap between two notes (space.xs).
 */
export const RUN_NOTE = { line: 22, maxScale: 1.3, lines: 2, gap: 16, between: 4 } as const;

/** The most height `count` notes can take at this text size, with the gap above them. 0 for none. */
export function runNotesHeight(count: number, fontScale = 1): number {
  if (!(count > 0)) return 0;
  const line = Math.ceil(RUN_NOTE.line * (Number.isFinite(fontScale) && fontScale > 0 ? Math.min(fontScale, RUN_NOTE.maxScale) : 1));
  // 1 point a note for the line rounding on screen.
  return count * (RUN_NOTE.lines * line + 1) + (count - 1) * RUN_NOTE.between + RUN_NOTE.gap;
}

/** The gap under the music panel and under the together strip (space.lg). */
export const RUN_PANEL_GAP = 16;

/**
 * What runFiguresRoom needs to stay true: everything outside the measured area keeps its height whatever the session
 * is doing. The status line is always one line, shrunk to fit (never below `minScale`, then cut short on screen,
 * while a screen reader still hears every word), so “Unfinished session, auto-paused”, or a longer wording in another
 * language, never adds a line at a stop. The controls row is always as tall as Pause (`controls`), so Finish and
 * Resume (56 points) take the same room as Pause (96), and a pause never lets the music panel back.
 */
export const RUN_FIXED = { statusLines: 1, statusMinScale: 0.6, controls: 96 } as const;

/**
 * The start screen (before a session): the round Start button is pinned below the content, which scrolls, so Start is
 * on screen at every text size and for every activity, however tall the activity name, the location card and the
 * spoken-splits row grow. `button` is its size in points; its one word grows with the text size up to `labelMaxScale`
 * (the heading style’s cap), where “Start” still fits inside the circle. The footer under the scroll is the button
 * with `gap` above it: 20 points, the screen’s own gap (space.xl), as it was before the footer was pinned. So at the
 * default size the screen is laid out exactly as it was, and on an iPhone SE it still fits without scrolling.
 */
export const RUN_START = { button: 112, labelMaxScale: 1.5, gap: 20 } as const;

/**
 * The parts of an activity’s name a line can break between: words, and after a hyphen (“Open-water swim” is “Open-”,
 * “water”, “swim”). A part is never broken inside.
 */
export function runKindWords(label: string): string[] {
  return label.split(/\s+/).flatMap((w) => w.split(/(?<=-)/)).filter((w) => w.length > 0);
}

/**
 * Whether the start screen’s activity choices sit on one row of equal columns, as they always have at the default
 * size: only while every part of every name (runKindWords, measured in points at the phone’s text size) fits its
 * column whole, so a name only ever wraps between its words. Otherwise each choice is as wide as its name and they
 * wrap onto more rows, so no name is ever broken into letters. `width` is the row’s width, `gap` the space between
 * choices. A row not yet measured (0) keeps one row.
 */
export function runKindsOneRow(o: { words: ReadonlyArray<ReadonlyArray<number>>; width: number; gap: number }): boolean {
  if (!(o.width > 0) || o.words.length === 0) return true;
  const column = (o.width - o.gap * (o.words.length - 1)) / o.words.length;
  return o.words.every((parts) => parts.every((w) => w <= column));
}

/**
 * The height of the figures’ area, worked out rather than measured, so it never depends on whether a note is showing
 * or how long it is. `area` is the measured height of the part of the screen that holds the music panel, the figures
 * and the notes (it does not change when any of them do). `panelHeight` is the music panel’s measured height (null
 * when music is closed) and `strip` the together strip’s (0 when there is none). The notes area is always laid out at runNotesHeight for the notes that can appear
 * (`possibleNotes`: the auto-pause note, and the unfinished-session note after a crash), empty or not, until the notes
 * give way (`notesHidden`). So a stop at a kerb, which brings the auto-pause note, changes nothing: no figure resizes
 * and the music panel does not switch. And the room changes in the same step as the panel, never a frame apart.
 */
export function runFiguresRoom(o: { area: number; panelHeight: number | null; strip: number; possibleNotes: number; notesHidden: boolean; fontScale: number }): number {
  const above = (o.panelHeight === null ? 0 : o.panelHeight + RUN_PANEL_GAP) + (o.strip > 0 ? o.strip + RUN_PANEL_GAP : 0);
  return o.area - above - (o.notesHidden ? 0 : runNotesHeight(o.possibleNotes, o.fontScale));
}

/** What has given way on the live screen so the figures fit: the music panel held to its slim bar, then the notes. */
export type RunGiveWay = { barHeld: boolean; notesHidden: boolean };

/**
 * One step of the live screen’s give-way rule. When the figures do not fit `budget` even at their smallest, the full
 * music panel gives way to its slim bar first, then the notes (the status line above still says Auto-paused or
 * Unfinished session). When they fit, the last thing to give way comes back first, and only if the figures would
 * still fit with it, so nothing switches back and forth. `notesReserve` is runNotesHeight for the notes that can
 * appear; `panel` is the music panel as laid out (null when closed), with the full panel’s last measured height.
 */
export function runGiveWay(o: {
  /** runFiguresRoom: the figures’ height as things stand. */
  budget: number;
  fontScale: number;
  state: RunGiveWay;
  notesReserve: number;
  panel: { full: boolean; height: number; fullHeight: number | null } | null;
}): RunGiveWay {
  const fit = (h: number) => runFiguresFit(h, o.fontScale);
  const barHeld = o.panel ? o.state.barHeld : false;
  const notesHidden = o.state.notesHidden;
  // The bar was just held and the panel has not laid out as a bar yet: wait for it, so nothing else gives way early.
  if (barHeld && o.panel?.full) return { barHeld, notesHidden };
  if (!fit(o.budget)) {
    if (o.panel?.full && !barHeld) return { barHeld: true, notesHidden };
    if (!notesHidden && o.notesReserve > 0) return { barHeld, notesHidden: true };
    return { barHeld, notesHidden };
  }
  if (notesHidden) return { barHeld, notesHidden: !fit(o.budget - o.notesReserve) };
  if (barHeld && o.panel && o.panel.fullHeight !== null && fit(o.budget - (o.panel.fullHeight - o.panel.height))) return { barHeld: false, notesHidden };
  return { barHeld, notesHidden };
}

/**
 * What a tap on the music panel’s slim bar does. Normally it opens the full panel. Held (runGiveWay), it keeps what
 * the member needs from it: with an app it can control, play and pause stay on the bar and the tap does nothing more;
 * with nothing to control (no app chosen, or one 4Core can only open), the tap opens the list of audio apps, so an app
 * can still be chosen from the run screen.
 */
export function musicBarTap(o: { held: boolean; canControl: boolean }): "expand" | "chooseApp" | "none" {
  if (!o.held) return "expand";
  return o.canControl ? "none" : "chooseApp";
}

/** How a screen reader hears the slim bar: a button only when a tap does something, with a hint saying what. */
export function musicBarA11y(tap: "expand" | "chooseApp" | "none"): { role: "button" | "text"; hint: string | undefined } {
  if (tap === "expand") return { role: "button", hint: t("screens:music.musicPlayer.opensTheMusicPlayer") };
  if (tap === "chooseApp") return { role: "button", hint: t("screens:music.musicPlayer.opensAudioApps") };
  return { role: "text", hint: undefined };
}

/**
 * The status line at the top of the live screen: `words` is the session’s own (Recording, Paused, Auto-paused). After a
 * crash it says so, and still says when the session is paused or auto-paused, because the auto-pause note under the
 * figures can give way (runGiveWay) and the dot’s colour is not heard.
 *
 * The line is always one line, shrunk and then cut short (RUN_FIXED). So what is shown puts the session’s own word
 * first and stays short: “Paused, unfinished” still fits an iPhone SE at the largest text size, and if a longer wording
 * is cut, the part left still says what the session is doing. A screen reader hears `spoken`, the whole of it:
 * “Unfinished session, paused”. (A recovered session is always paused, recoverRun in gps-run.ts, until it resumes.)
 */
export function runStatusLine(o: { status: "recording" | "paused" | "auto-paused"; words: string; recovered: boolean }): { shown: string; spoken: string } {
  if (!o.recovered) return { shown: o.words, spoken: o.words };
  if (o.status === "auto-paused") return { shown: t("screens:run.index.autoPausedUnfinished"), spoken: t("screens:run.index.unfinishedAutoPaused") };
  if (o.status === "paused") return { shown: t("screens:run.index.pausedUnfinished"), spoken: t("screens:run.index.unfinishedPaused") };
  return { shown: t("screens:run.index.recordingUnfinished"), spoken: t("screens:run.index.unfinishedSession") };
}

/** “Time: 12 minutes 34 seconds”. */
export function spokenRunTime(sec: number): string {
  return t("screens:run.figures.time", { duration: spokenDuration(sec) });
}

/** “Kilometres: 3.42” or “Miles: 2.13”, the figure as it is shown. */
export function spokenRunDistance(distanceM: number, unit: DistanceUnit): string {
  return t(unit === "mi" ? "screens:run.figures.miles" : "screens:run.figures.kilometres", { value: formatGpsDistance(distanceM, unit) });
}

/**
 * “Pace: 5 minutes 12 seconds per kilometre”, or “Pace: none yet” while there is none (the screen shows “--:--”).
 * `average` gives the average pace instead.
 */
export function spokenRunPace(sec: number, unit: DistanceUnit, average = false): string {
  if (formatGpsPace(sec) === "--:--") return t(average ? "screens:run.figures.averageNone" : "screens:run.figures.paceNone");
  const duration = spokenDuration(sec);
  if (unit === "mi") return t(average ? "screens:run.figures.averageMi" : "screens:run.figures.paceMi", { duration });
  return t(average ? "screens:run.figures.averageKm" : "screens:run.figures.paceKm", { duration });
}

// ---------------------------------------------------------------- The route guide (route suggestions)

/**
 * The route guide on the live screen (components/routes/SuggestRoute.tsx), as laid out: `wanted` is whether the member
 * has it open, `open` whether it is laid out open now, `height` its measured height and `openHeight` its height when it
 * was last laid out open (null until then). Null when there is no guide.
 */
export type RunGuide = { wanted: boolean; open: boolean; height: number; openHeight: number | null } | null;

/**
 * runGiveWay with the route guide in it. The guide starts folded to one row; opened, its map is the first thing to
 * give way when the figures do not fit even at their smallest (`guideHeld`: folded to its row, Show unavailable), before
 * the music panel and the notes. It opens again last, only once nothing else has given way and the figures would still
 * fit with it open, so nothing switches back and forth.
 */
export function runGiveWayWithGuide(o: Parameters<typeof runGiveWay>[0] & { guideHeld: boolean; guide: RunGuide }): RunGiveWay & { guideHeld: boolean } {
  const fit = (h: number) => runFiguresFit(h, o.fontScale);
  const g = o.guide;
  if (!g || !g.wanted) return { ...runGiveWay(o), guideHeld: false };
  // Just held and not laid out folded yet: wait for it, so nothing else gives way early.
  if (o.guideHeld && g.open) return { ...o.state, guideHeld: true };
  if (!o.guideHeld && g.open && !fit(o.budget)) return { ...o.state, guideHeld: true };
  const rest = runGiveWay(o);
  // Only from a step where nothing else was given way, so the guide is the last to come back, a step after the rest.
  const back = o.guideHeld && !o.state.barHeld && !o.state.notesHidden && !rest.barHeld && !rest.notesHidden && g.openHeight !== null && fit(o.budget) && fit(o.budget - (g.openHeight - g.height));
  return { ...rest, guideHeld: o.guideHeld && !back };
}

/** Whether the guide's map shows: the member opened it and it has not given way. */
export const runGuideOpen = (o: { wanted: boolean; held: boolean }) => o.wanted && !o.held;
