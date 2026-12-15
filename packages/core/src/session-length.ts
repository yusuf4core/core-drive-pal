// When a plan's sessions come out well under the length the member chose, say so and why, rather than showing 60
// chosen and 43 delivered without a word. The engine never pads a session past the weekly sets band. Pure.
import { isCardioDay } from "./cardio-entry.ts";
import type { ProgrammeDay } from "./programmes.ts";

/** How far under the chosen length sessions must average before the plan says so. */
export const SHORT_BY_MINUTES = 10;

/** Average planned minutes of a week's sessions, to the nearest 5. Null with none. */
export function averageSessionMinutes(days: readonly Pick<ProgrammeDay, "estMinutes">[]): number | null {
  const m = days.map((d) => d.estMinutes).filter((n) => n > 0);
  return m.length ? Math.round(m.reduce((a, b) => a + b, 0) / m.length / 5) * 5 : null;
}

/**
 * "Your plan needs about 45 min a session, not the 60 you chose. ..." Null when sessions are near the chosen length.
 * Strength sessions only: runs and rides are set by the plan, not by the length.
 */
export function sessionLengthNote(days: readonly ProgrammeDay[], chosenMinutes: number | null | undefined, deload = false): string | null {
  if (!chosenMinutes) return null;
  const avg = averageSessionMinutes(days.filter((d) => !isCardioDay(d)));
  if (avg === null || avg > chosenMinutes - SHORT_BY_MINUTES) return null;
  const why = deload
    ? "This is a lighter week, so there are fewer sets."
    : "That is enough for the sets each muscle needs this week. More would add tiredness, not growth.";
  return `Your plan needs about ${avg} min a session, not the ${chosenMinutes} you chose. ${why}`;
}

/** The average strength session a week's plan holds, for “About 45 min (up to 60)”. Runs and rides are left out. */
export function plannedStrengthMinutes(days: readonly ProgrammeDay[]): number | null {
  return averageSessionMinutes(days.filter((d) => !isCardioDay(d)));
}
