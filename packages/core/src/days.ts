/** Days since 1 January 1970 for a YYYY-MM-DD date, so dates can be subtracted. NaN when unreadable. */
export const dayNumber = (date: string): number => Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
