import type { GameState } from "./game";
import type { LogEntry } from "./store";
import type { WorkoutEntry } from "./programmes";
export const UNDO_WINDOW_MS = 5000;
export type UndoState = { log: LogEntry[]; waterMl: Record<string, number>; workoutLog: WorkoutEntry[]; restDaysLogged: string[]; game: GameState; xp: number; streakDays: number; streakLastSecuredDate: string | null };
export type UndoChange = { before: UndoState; after: UndoState; expiresAt: number };
export function captureLogChange(before: UndoState, after: UndoState, nowMs = Date.now()): UndoChange | null {
  return JSON.stringify(before.log) === JSON.stringify(after.log) && JSON.stringify(before.waterMl) === JSON.stringify(after.waterMl) && JSON.stringify(before.workoutLog) === JSON.stringify(after.workoutLog) && JSON.stringify(before.restDaysLogged) === JSON.stringify(after.restDaysLogged) ? null : { before, after, expiresAt: nowMs + UNDO_WINDOW_MS };
}
function restoreArray<T>(before: T[], after: T[], current: T[], key: (item: T) => string): T[] {
  const added = new Set(after.filter(v => !before.some(old => key(old) === key(v))).map(key));
  const next = current.filter(v => !added.has(key(v)));
  for (const [index, item] of before.entries()) if (!after.some(v => key(v) === key(item)) && !next.some(v => key(v) === key(item))) next.splice(index, 0, item);
  return next;
}
export function undoLogChange(current: UndoState, change: UndoChange, nowMs = Date.now()): UndoState {
  if (nowMs >= change.expiresAt) return current;
  const { before, after } = change;
  const waterMl = { ...current.waterMl };
  for (const key of new Set([...Object.keys(before.waterMl), ...Object.keys(after.waterMl)])) { const delta = (after.waterMl[key] ?? 0) - (before.waterMl[key] ?? 0); if (delta) { const value = Math.max(0, (waterMl[key] ?? 0) - delta); if (value || key in before.waterMl) waterMl[key] = value; else delete waterMl[key]; } }
  const log = restoreArray(before.log, after.log, current.log, l => l.id), workoutLog = restoreArray(before.workoutLog, after.workoutLog, current.workoutLog, w => w.id), restDaysLogged = restoreArray(before.restDaysLogged, after.restDaysLogged, current.restDaysLogged, d => d);
  const ledger = restoreArray(before.game.xpLedger, after.game.xpLedger, current.game.xpLedger, e => e.id);
  const xp = Math.max(0, current.game.xp - (after.game.xp - before.game.xp));
  if (current.game === after.game && current.log === after.log && current.workoutLog === after.workoutLog && current.waterMl === after.waterMl && current.restDaysLogged === after.restDaysLogged) return { ...current, log, waterMl, workoutLog, restDaysLogged, game: before.game, xp: before.xp, streakDays: before.streakDays, streakLastSecuredDate: before.streakLastSecuredDate };
  const calendar = { ...current.game.streakCalendar };
  for (const key of Object.keys(after.game.streakCalendar)) if (before.game.streakCalendar[key] !== after.game.streakCalendar[key]) { if (before.game.streakCalendar[key]) calendar[key] = before.game.streakCalendar[key]; else if (!log.some(l => l.date === key) && !workoutLog.some(w => w.date === key) && !restDaysLogged.includes(key) && !(waterMl[key] ?? 0)) delete calendar[key]; }
  const stillSecured = current.streakLastSecuredDate && calendar[current.streakLastSecuredDate];
  const streakDays = stillSecured ? current.streakDays : Math.max(0, current.streakDays - (after.streakDays - before.streakDays));
  const game = { ...current.game, xp, xpLedger: ledger, weeklyXp: Math.max(0, current.game.weeklyXp - (after.game.weeklyXp - before.game.weeklyXp)), streakCalendar: calendar, streakDays, streakLastSecuredDate: stillSecured ? current.streakLastSecuredDate : before.streakLastSecuredDate };
  return { ...current, log, waterMl, workoutLog, restDaysLogged, game, xp, streakDays, streakLastSecuredDate: game.streakLastSecuredDate };
}