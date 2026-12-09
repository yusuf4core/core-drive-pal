// Sign-up rules shared by the apps: name, email, password and the 16+ age gate. Pure: no imports.
// The database enforces the same age floor (profiles_minimum_age), so this check is for a friendly message first.

export const ACCOUNT_MIN_AGE = 16;
export const PASSWORD_MIN_LENGTH = 8;
export const FIRST_NAME_MAX_LENGTH = 50;

export type SignUpInput = { firstName: string; email: string; password: string; dateOfBirth: { day: string; month: string; year: string } };
export type SignUpField = "firstName" | "email" | "password" | "dateOfBirth";
export type SignUpVerdict =
  | { ok: true; value: { firstName: string; email: string; password: string; dateOfBirth: string } }
  | { ok: false; underAge: boolean; errors: Partial<Record<SignUpField, string>> };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Day, month and year as typed, to YYYY-MM-DD. Null unless it is a real calendar date from 1900 on. */
export function parseDateOfBirth(day: string, month: string, year: string): string | null {
  if (![day, month, year].every((p) => /^\d+$/.test(p.trim()))) return null;
  const [d, m, y] = [Number(day), Number(month), Number(year)];
  if (year.trim().length !== 4 || y < 1900 || m < 1 || m > 12 || d < 1) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCDate() !== d || date.getUTCMonth() !== m - 1) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Whole years between a YYYY-MM-DD birth date and the local calendar day of `on`. */
export function ageOn(dateOfBirth: string, on: Date): number {
  const [y, m, d] = dateOfBirth.split("-").map(Number) as [number, number, number];
  const birthdayPassed = on.getMonth() + 1 > m || (on.getMonth() + 1 === m && on.getDate() >= d);
  return on.getFullYear() - y - (birthdayPassed ? 0 : 1);
}

export function validateSignUp(input: SignUpInput, today: Date = new Date()): SignUpVerdict {
  const errors: Partial<Record<SignUpField, string>> = {};
  const firstName = input.firstName.trim();
  const email = input.email.trim().toLowerCase();

  if (!firstName) errors.firstName = "Add your first name.";
  else if (firstName.length > FIRST_NAME_MAX_LENGTH) errors.firstName = `Use ${FIRST_NAME_MAX_LENGTH} characters or fewer.`;

  if (!EMAIL.test(email)) errors.email = "Enter a valid email.";

  if (input.password.length < PASSWORD_MIN_LENGTH) errors.password = `Use at least ${PASSWORD_MIN_LENGTH} characters.`;

  const { day, month, year } = input.dateOfBirth;
  const dateOfBirth = parseDateOfBirth(day, month, year);
  let underAge = false;
  if (!dateOfBirth) errors.dateOfBirth = "Enter a real date, like 14 03 2004.";
  else if (dateOfBirth > localKey(today)) errors.dateOfBirth = "That date is in the future.";
  else if (ageOn(dateOfBirth, today) < ACCOUNT_MIN_AGE) underAge = true;

  if (underAge || Object.keys(errors).length > 0) return { ok: false, underAge, errors };
  return { ok: true, value: { firstName, email, password: input.password, dateOfBirth: dateOfBirth as string } };
}

function localKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
