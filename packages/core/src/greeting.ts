// The greeting at the top of Today, from the phone's local time.
// Morning 03:00 to 11:59, afternoon 12:00 to 16:59, evening 17:00 to 02:59. There is no Good night.
import { t } from "./i18n.ts";

export type GreetingPart = "morning" | "afternoon" | "evening";

/** Hours (local) at which each part of the day starts, in order through the day. */
export const GREETING_STARTS: readonly [{ hour: number; part: GreetingPart }, ...{ hour: number; part: GreetingPart }[]] = [
  { hour: 3, part: "morning" },
  { hour: 12, part: "afternoon" },
  { hour: 17, part: "evening" },
];

const WORDS: Record<GreetingPart, string> = {
  get morning() { return t("common:greeting.goodMorning"); },
  get afternoon() { return t("common:greeting.goodAfternoon"); },
  get evening() { return t("common:greeting.goodEvening"); },
};

/** Which part of the day a local hour (0 to 23) falls in. */
export function greetingPart(hour: number): GreetingPart {
  if (hour >= 3 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  return "evening";
}

/** "Good morning, Sam", or "Good morning" with no first name. Uses the Date's local time. */
export function greeting(now: Date, firstName?: string | null): string {
  const part = greetingPart(now.getHours());
  const name = firstName?.trim();
  return name ? t(`common:greeting.${part}Name`, { name }) : WORDS[part];
}

/** Milliseconds from now until the greeting next changes (the next 03:00, 12:00 or 17:00, local). */
export function msUntilGreetingChanges(now: Date): number {
  for (const { hour } of GREETING_STARTS) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour);
    if (at.getTime() > now.getTime()) return at.getTime() - now.getTime();
  }
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, GREETING_STARTS[0].hour);
  return tomorrow.getTime() - now.getTime();
}

/** The short form, for when the time greeting with the name is too long: "Hi Jake", no comma. */
export function hiGreeting(firstName: string): string {
  return t("common:greeting.hi", { firstName: firstName.trim() });
}

/** Which forms of the title fit on one line, measured by the app. */
export interface TitleFit {
  /** "Good afternoon, Jake" fits. */
  full: boolean;
  /** "Hi Jake" fits. */
  hi: boolean;
}

/**
 * The Today title. The native large title is one line and cannot wrap, so a name is never cut off:
 * "Good afternoon, Jake" if it fits, else "Hi Jake", else the time greeting alone ("Good afternoon").
 */
export function greetingTitle(now: Date, firstName: string | null | undefined, fit: TitleFit): string {
  const name = firstName?.trim();
  if (!name) return greeting(now);
  if (fit.full) return greeting(now, name);
  if (fit.hi) return hiGreeting(name);
  return greeting(now);
}
