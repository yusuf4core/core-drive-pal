// The day boundary in a member's own time zone. Their phone says which zone it is in, and the server keeps every
// zone they have been in and since when, so a streak is worked out where the member was at the time. Pure: uses only
// the language's own Intl. Imports use explicit .ts paths so the Deno edge runtime can bundle this file as it is.

/** An IANA zone, and the moment (epoch ms) the member was first known to be in it. */
export type ZoneChange = { zone: string; from: number };

export const DEFAULT_TIME_ZONE = "Europe/London";
/** Late logs count for the day before until this hour. */
export const STREAK_GRACE_HOURS = 3;

const DAY_MS = 86_400_000;
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(zone: string): Intl.DateTimeFormat {
  const held = formatters.get(zone);
  if (held) return held;
  const made = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  formatters.set(zone, made);
  return made;
}

/** Whether this is a time zone the runtime knows. */
export function isTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || value.length === 0 || value.length > 64) return false;
  try {
    formatter(value);
    return true;
  } catch {
    return false;
  }
}

const pad = (n: number) => String(n).padStart(2, "0");

/** The date and hour on the wall at this moment: in a zone, or on this device when none is given. */
export function wallClock(ms: number, zone?: string): { date: string; hour: number; minute: number; second: number } {
  if (!zone) {
    const d = new Date(ms);
    return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, hour: d.getHours(), minute: d.getMinutes(), second: d.getSeconds() };
  }
  const parts: Record<string, string> = {};
  for (const p of formatter(zone).formatToParts(ms)) parts[p.type] = p.value;
  return { date: `${parts["year"]}-${parts["month"]}-${parts["day"]}`, hour: Number(parts["hour"]), minute: Number(parts["minute"]), second: Number(parts["second"]) };
}

/** A YYYY-MM-DD date some days on. */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T12:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** The moment a date begins: midnight in a zone, or on this device. */
export function dayStart(date: string, zone?: string): number {
  if (!zone) return new Date(`${date}T00:00:00`).getTime();
  const utc = Date.parse(`${date}T00:00:00Z`);
  // The zone's offset at a guess, then again at the answer, in case the clocks change in between.
  let at = utc;
  for (let i = 0; i < 2; i++) {
    const w = wallClock(at, zone);
    const wall = Date.parse(`${w.date}T${pad(w.hour)}:${pad(w.minute)}:${pad(w.second)}Z`);
    at = utc - (wall - at);
  }
  return at;
}

/** The day a log at this moment counts for: the date on the wall, or the day before until 3am. */
export function streakDay(ms: number, zone?: string): string {
  const { date, hour } = wallClock(ms, zone);
  return hour < STREAK_GRACE_HOURS ? addDays(date, -1) : date;
}

/** The zone the member was in at a moment. Before the first change on record, the first zone. */
export function zoneAt(ms: number, changes: readonly ZoneChange[]): string | undefined {
  let zone = changes[0]?.zone;
  for (const c of changes) if (c.from <= ms) zone = c.zone;
  return zone;
}

/** Every zone the member was in over the day up to a moment, where they were then first. */
export function zonesOver(ms: number, changes: readonly ZoneChange[], windowMs = DAY_MS): string[] {
  const now = zoneAt(ms, changes);
  if (!now) return [];
  const before = zoneAt(ms - windowMs, changes);
  const during = changes.filter((c) => c.from > ms - windowMs && c.from <= ms).map((c) => c.zone);
  return [...new Set([now, ...(before ? [before] : []), ...during])];
}

/** profiles.time_zones as changes, oldest first. Anything unreadable is left out, and no zones at all means the UK. */
export function zoneChanges(current: unknown, history: unknown): ZoneChange[] {
  const rows = Array.isArray(history) ? history : [];
  const out = rows
    .flatMap((r): ZoneChange[] => {
      const row = r as { zone?: unknown; from?: unknown } | null;
      const from = typeof row?.from === "string" ? Date.parse(row.from) : NaN;
      return row && isTimeZone(row.zone) && Number.isFinite(from) ? [{ zone: row.zone, from }] : [];
    })
    .sort((a, b) => a.from - b.from);
  if (out.length) return out;
  return [{ zone: isTimeZone(current) ? current : DEFAULT_TIME_ZONE, from: 0 }];
}

/** The Monday (YYYY-MM-DD) and ISO week of a moment in the UK, where the league week turns over. */
export function ukWeekStart(ms: number): number {
  const { date } = wallClock(ms, DEFAULT_TIME_ZONE);
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay() || 7;
  return dayStart(addDays(date, 1 - weekday), DEFAULT_TIME_ZONE);
}

export const ukDate = (ms: number): string => wallClock(ms, DEFAULT_TIME_ZONE).date;
