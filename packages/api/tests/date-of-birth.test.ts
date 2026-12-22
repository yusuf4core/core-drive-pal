import { describe, expect, it } from "bun:test";
import { DateOfBirthLockedError, profileRefusal, updateProfile, YouthTargetError, type ProfileUpdate } from "../src/profile";
import { saveBodyTarget } from "../src/body-metrics";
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

describe("an under 18's weight target", () => {
  const db = (error: { message: string; hint?: string } | null) => ({
    auth: { getUser: async () => ({ data: { user: { id: "me" } }, error: null }) },
    from: () => ({ update: () => ({ eq: async () => ({ data: null, error }) }) }),
  }) as unknown as Db;

  it("turns the database's refusal into a YouthTargetError with core's own words", async () => {
    const refused = saveBodyTarget(db({ message: "raw", hint: "youth_target" }), { targetKg: 50, targetDate: null });
    await expect(refused).rejects.toBeInstanceOf(YouthTargetError);
    await expect(saveBodyTarget(db({ message: "raw", hint: "youth_target" }), { targetKg: 50, targetDate: null })).rejects.toThrow("We don’t set weight-loss targets under 18.");
  });
  it("leaves other errors as they were, and saves as before", async () => {
    const other = saveBodyTarget(db({ message: "Failed to fetch" }), { targetKg: 65, targetDate: null });
    await expect(other).rejects.toThrow("Failed to fetch");
    await expect(saveBodyTarget(db({ message: "Failed to fetch" }), { targetKg: 65, targetDate: null })).rejects.not.toBeInstanceOf(YouthTargetError);
    await expect(saveBodyTarget(db(null), { targetKg: 65, targetDate: null })).resolves.toBeUndefined();
  });
  it("updateProfile gives the same typed error, should a profile write ever hold a target", async () => {
    await expect(updateProfile(fake({ data: null, error: { message: "raw", hint: "youth_target" } }).db, { target_weight_kg: 50 })).rejects.toBeInstanceOf(YouthTargetError);
  });
  it("profileRefusal knows only the two deliberate refusals", () => {
    expect(profileRefusal({ hint: "date_of_birth_locked" })).toBeInstanceOf(DateOfBirthLockedError);
    expect(profileRefusal({ hint: "youth_target" })).toBeInstanceOf(YouthTargetError);
    expect(profileRefusal({ hint: "something else" })).toBeNull();
    expect(profileRefusal({ hint: "youth_body_fat" })).toBeNull();
    expect(profileRefusal(null)).toBeNull();
  });
});
