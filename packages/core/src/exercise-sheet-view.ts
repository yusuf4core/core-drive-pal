// What the app's exercise sheet draws, worked out from the one source (exercise-sheet.ts): where a tap on an exercise
// goes, which sections show and in what order, the small muscle map's shades and words, the figure at the top, whether
// the sheet swaps in a workout or just shows another exercise, and every word the sheet itself adds. The screens only
// draw what these return. Pure: no React, no phone or browser APIs. Explicit .ts imports, for Deno.
import { t } from "./i18n.ts";
import { canonicalExerciseId } from "./exercises.ts";
import { exercisePageFor, PAGE_FROM_LOGGER } from "./exercise-library.ts";
import {
  APPROVED_FIGURES, figureFrames, isForLaunch,
  type ExerciseSheet, type FigureBody, type FigurePosition, type FigureRegistry, type FigureScheme,
} from "./exercise-sheet.ts";
import { contrast, MUSCLE_SHADES } from "./muscle-colours.ts";
import type { MuscleRegion } from "./muscle-regions.ts";
import { restClockLabel } from "./rest-announcements.ts";
import { formatClock, restRemainingSec, type LiveExercise, type LiveWorkout } from "./workout-session.ts";

// ---------------------------------------------------------------- Where a tap goes

/** The sheet's route, and the exercise page's (today's page, kept for what the sheet may not show). */
export const SHEET_ROUTE = "/exercise/[id]";
export const PAGE_ROUTE = "/library/[id]";

export type ExerciseOpen = { pathname: typeof SHEET_ROUTE | typeof PAGE_ROUTE; params: Record<string, string> };

/**
 * Where a tap on an exercise (its name, or How to do it) goes. With the sheet off: today's exercise page, exactly as
 * main pushes it (with `from: "logger"` over a workout). With it on: the sheet, and in a workout the sheet knows the
 * exercise's place in it (`key`), so it can swap. A not-for-launch exercise never opens the sheet: it keeps today's page
 * until the owner decides what plans do with it. Null when the exercise has no page at all (nothing to open).
 */
export function exerciseOpenTarget(exerciseId: string, name: string, sheetOn: boolean, workout?: { key: string }): ExerciseOpen | null {
  const page = exercisePageFor(exerciseId, name);
  return page ? pageOpenTarget(page.id, sheetOn, workout) : null;
}

/**
 * The same, for a page the screen has already found (exercisePageFor): it is never worked out a second time, so with the
 * sheet off the push is byte for byte what main pushes for that page id.
 */
export function pageOpenTarget(pageId: string, sheetOn: boolean, workout?: { key: string }): ExerciseOpen {
  if (sheetOn && isForLaunch(pageId)) return { pathname: SHEET_ROUTE, params: workout ? { id: pageId, key: workout.key } : { id: pageId } };
  return { pathname: PAGE_ROUTE, params: workout ? { id: pageId, from: PAGE_FROM_LOGGER } : { id: pageId } };
}

/** Whether the exercise's name is a button that opens the sheet (only with the sheet on, and only for one it can show). */
export function nameOpensSheet(exerciseId: string, name: string, sheetOn: boolean): boolean {
  return exerciseOpenTarget(exerciseId, name, sheetOn)?.pathname === SHEET_ROUTE;
}

/**
 * In a workout or not. "swap": opened from a workout under way, for the exercise still at that place, so Swap replaces it
 * in this session. "browse": anywhere else (the library, the session preview, a stale workout link), so an alternative
 * just opens its own sheet in place of this one.
 */
export function sheetMode(id: string, key: string | undefined, live: { exercises: ReadonlyArray<{ key: string; exerciseId: string; name: string }> } | null): "swap" | "browse" {
  if (!key || !live) return "browse";
  const ex = live.exercises.find((e) => e.key === key);
  return ex && canonicalExerciseId(ex.exerciseId, ex.name) === canonicalExerciseId(id, "") ? "swap" : "browse";
}

// ---------------------------------------------------------------- Sections

export type SheetSection =
  | { kind: "steps"; heading: string; items: string[] }
  | { kind: "cues"; heading: string; items: string[]; note: string | null }
  | { kind: "mistakes"; heading: string; items: string[] }
  | { kind: "safety"; heading: string; note: string; spoken: string };

/**
 * The instruction sections, in the sheet's order: How to do it (numbered steps), Cues, Common mistakes, then Before you
 * start. Only the sections the exercise has: no empty heading, and general cues never under How to do it.
 */
export function sheetSections(sheet: ExerciseSheet): SheetSection[] {
  const out: SheetSection[] = [];
  if (sheet.headings.howToDoIt && sheet.steps.length) out.push({ kind: "steps", heading: sheet.headings.howToDoIt, items: sheet.steps });
  if (sheet.headings.cues && sheet.cues.length) out.push({ kind: "cues", heading: sheet.headings.cues, items: sheet.cues, note: sheet.headings.generalCuesNote });
  if (sheet.headings.commonMistakes && sheet.mistakes.length) out.push({ kind: "mistakes", heading: sheet.headings.commonMistakes, items: sheet.mistakes });
  if (sheet.headings.beforeYouStart && sheet.safety) out.push({ kind: "safety", heading: sheet.headings.beforeYouStart, note: sheet.safety, spoken: t("screens:library.id.beforeYouStartSpoken", { note: sheet.safety }) });
  return out;
}

/** The line under the name: "Your exercise", the equipment, the difficulty, and what it is counted in when that tells two apart. */
export function sheetMeta(sheet: ExerciseSheet): string[] {
  return [sheet.own ? t("screens:library.id.yourExercise") : null, sheet.countedIn, sheet.equipment.label, sheet.difficulty.label].filter((p): p is string => Boolean(p));
}

// ---------------------------------------------------------------- Muscles

export type SheetMuscles = {
  /** Colours for the small map: main muscles in a strong shade, helpers in a light one (the Progress map's own shades). */
  shades: Array<{ region: MuscleRegion; color: string }>;
  /** "Chest" (or "Full body" when none is listed). */
  primary: string;
  /** "Also: Triceps, Front shoulders", or null with no helpers. */
  secondary: string | null;
  /** The whole map as one sentence for a screen reader. */
  spoken: string;
};

/**
 * The small map's two colours, from the muscle map's own tokens (muscle-colours.ts): the main muscles in the strong
 * purple, helpers in a lighter tint, in light and dark alike, as the website draws it. The Progress map's levels are
 * not changed. Each stands clear of the unworked body, and the two clear of each other (exercise-sheet-view tests).
 */
export const SHEET_MAP_COLOURS: Record<FigureScheme, { primary: string; secondary: string }> = {
  light: { primary: MUSCLE_SHADES.light.week.trained, secondary: MUSCLE_SHADES.dark.week.trained },
  dark: { primary: MUSCLE_SHADES.dark.week.trained, secondary: MUSCLE_SHADES.dark.levels[2] },
};

/** How far apart the sheet's two map colours are, and each from the unworked body (WCAG contrast). */
export function sheetMapContrast(scheme: FigureScheme): { mainToHelp: number; mainToBody: number; helpToBody: number } {
  const { primary, secondary } = SHEET_MAP_COLOURS[scheme];
  const body = MUSCLE_SHADES[scheme].empty;
  return { mainToHelp: contrast(primary, secondary), mainToBody: contrast(primary, body), helpToBody: contrast(secondary, body) };
}

/** The small muscle map and the words under it, as the exercise page lists them. */
export function sheetMuscles(sheet: ExerciseSheet, scheme: FigureScheme): SheetMuscles {
  const colours = SHEET_MAP_COLOURS[scheme];
  const main = sheet.muscles.map.primary.map((m) => ({ region: m.region, color: colours.primary }));
  const help = sheet.muscles.map.secondary.filter((m) => !main.some((p) => p.region === m.region)).map((m) => ({ region: m.region, color: colours.secondary }));
  return {
    shades: [...main, ...help],
    primary: sheet.muscles.primary.join(", ") || t("screens:library.id.fullBody"),
    secondary: sheet.muscles.secondary.length ? t("screens:library.id.also", { secondary: sheet.muscles.secondary.join(", ") }) : null,
    spoken: sheet.spoken.muscleMap,
  };
}

// ---------------------------------------------------------------- Figure

/** How long each still holds, and the crossfade between them. */
export const SHEET_FIGURE_HOLD_MS = 1200;
export const SHEET_FIGURE_FADE_MS = 300;

export type SheetFigure =
  | { kind: "placeholder"; text: string; spoken: string }
  | { kind: "frames"; frames: Array<{ position: FigurePosition; key: string; spoken: string }>; still: boolean; spoken: string };

/**
 * The figure at the top of the sheet: the approved stills for the member's body and theme, crossfading (or the first one
 * alone with Reduce Motion), or the placeholder. The placeholder whenever an exercise has no approved figure, fewer than
 * two stills, or a still the app has no image for, so a broken image can never show. `hasImage` is the app's image map.
 */
/** Whether the sheet draws a figure block at all: only for an exercise with an approved figure (no placeholder box). */
export function showsFigureBlock(figure: SheetFigure): boolean {
  return figure.kind === "frames";
}

export function sheetFigure(sheet: ExerciseSheet, variant: { body: FigureBody; scheme: FigureScheme }, hasImage: (key: string) => boolean, reduceMotion: boolean, registry: FigureRegistry = APPROVED_FIGURES): SheetFigure {
  const frames = figureFrames(sheet.id, variant, registry);
  if (frames.length < 2 || frames.some((f) => !hasImage(f.key))) return { kind: "placeholder", text: t("exerciseSheet:app.figurePlaceholder"), spoken: sheet.spoken.figurePlaceholder };
  const shown = reduceMotion ? frames.slice(0, 1) : frames;
  const labelled = shown.map((f) => ({ ...f, spoken: sheet.spoken.figure[f.position] }));
  return { kind: "frames", frames: labelled, still: reduceMotion, spoken: labelled.map((f) => f.spoken).join(". ") };
}

// ---------------------------------------------------------------- Words the sheet adds

/** Every word the app's sheet adds to the one source's content, from the language file. */
export function sheetWords() {
  return {
    close: t("exerciseSheet:app.close"),
    openHint: t("exerciseSheet:app.openHint"),
    swapAction: t("exerciseSheet:app.swapAction"),
    openAlternativeHint: t("exerciseSheet:app.openAlternativeHint"),
    noAlternatives: t("screens:logger.swap.noCloseMatchWithYour"),
    notFound: t("screens:library.id.exerciseNotFound"),
    notFoundBody: t("screens:library.id.itMayHaveBeenDeleted"),
    back: t("screens:library.id.back"),
    editExercise: t("screens:library.id.editExercise"),
    addOwnCues: t("screens:library.id.addYourOwnCues"),
    firstUseHint: t("exerciseSheet:app.firstUseHint"),
    firstUseDismiss: t("exerciseSheet:app.firstUseDismiss"),
    previewNote: t("exerciseSheet:app.previewNote"),
    swapJump: t("exerciseSheet:app.swapJump"),
    swapJumpHint: t("exerciseSheet:app.swapJumpHint"),
  };
}

/** Outside a workout, after an alternative replaced the sheet's exercise: the way back to the one before. */
export function backToWords(name: string): { label: string; hint: string } {
  return { label: t("exerciseSheet:app.backTo", { name }), hint: t("exerciseSheet:app.backToHint", { name }) };
}

/**
 * The rest, as the sheet shows it over a workout: the same clock the rest bar reads (restRemainingSec), "Rest 01:12",
 * then "Rest over" once the countdown has run out or been skipped, until the next set starts. Null with no rest.
 */
export function sheetRestLine(w: Pick<LiveWorkout, "rest" | "restFrom">, now: number): { text: string; spoken: string } | null {
  const over = { text: t("exerciseSheet:app.restOver"), spoken: t("exerciseSheet:app.restOver") };
  if (w.rest) {
    const left = restRemainingSec(w, now);
    return left > 0 ? { text: t("exerciseSheet:app.rest", { clock: formatClock(left) }), spoken: restClockLabel(left) } : over;
  }
  return w.restFrom?.endedAt !== undefined ? over : null;
}

/**
 * One coaching note at a time under an exercise's name. "First time? Pick a weight…" comes first: it is needed for the
 * first set, and it stays under the name for the whole exercise. The sheet's first-use hint waits for an exercise
 * without it: one with a weight already worked out (the next exercise, or the next workout).
 */
export function sheetHintMayShow(e: Pick<LiveExercise, "pickWeight" | "suggestion">): boolean {
  return !(e.pickWeight && e.suggestion);
}

/** Under the Swap heading in a workout: what Swap does with sets already done (the logger's Swap, as it is). */
export function swapNote(name: string): string {
  return t("screens:logger.swap.insteadOfDoneSetsStay", { name });
}

/** The short confirmation once Swap has replaced it: "Swapped for Incline barbell press". */
export function swappedToast(name: string): string {
  return t("exerciseSheet:app.swapped", { name });
}
