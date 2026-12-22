import { describe, expect, it } from "bun:test";
import { DateOfBirthLockedError, updateProfile, type ProfileUpdate } from "../src/profile";
import type { Db } from "../src/client";

/** A client whose profile update answers as given, recording whether it was sent. */
function fake(answer: { data: unknown; error: { message: string; hint?: string; code?: string } | null }) {
  const sent: unknown[] = [];
  const chain = { eq: () => chain, select: () => chain, single: async () => answer };
  const db = {
    auth: { getUser: async () => ({ data: { user: { id: "me" } }, error: null }) },
    from: () => ({ update: (changes: unknown) => (sent.push(changes), chain) }),
  } as unknown as Db;
  return { db, sent };
}

describe("the date of birth after sign-up", () => {
  it("is refused before anything is sent, with how to correct it", async () => {
    const { db, sent } = fake({ data: null, error: null });
    const changes = { date_of_birth: "1990-01-01" } as unknown as ProfileUpdate;
    await expect(updateProfile(db, changes)).rejects.toBeInstanceOf(DateOfBirthLockedError);
    await expect(updateProfile(db, changes)).rejects.toThrow("To correct it, email support@4corenutrition.com.");
    expect(sent).toEqual([]);
  });

  it("turns the database's refusal into the same clear message", async () => {
    const { db } = fake({ data: null, error: { message: "raw", hint: "date_of_birth_locked", code: "42501" } });
    await expect(updateProfile(db, { first_name: "Sam" })).rejects.toBeInstanceOf(DateOfBirthLockedError);
  });

  it("leaves other changes and errors as they were", async () => {
    expect(await updateProfile(fake({ data: { first_name: "Sam" }, error: null }).db, { first_name: "Sam" })).toEqual({ first_name: "Sam" } as never);
    await expect(updateProfile(fake({ data: null, error: { message: "Other problem." } }).db, { first_name: "Sam" })).rejects.toThrow("Other problem.");
  });
});
