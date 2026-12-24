import { describe, expect, it } from "bun:test";
import { DateOfBirthLockedError, profileRefusal, setProfilePhoto, updateProfile, YouthTargetError, type ProfileUpdate } from "../src/profile";
import { saveBodyTarget } from "../src/body-metrics";
import { MemberError, memberMessage, OfflineError, type Db } from "../src/client";
import { youthTargetRefusal } from "@4core/core/body-metrics";

const TRY = "That didn’t work. Try again in a moment.";
const OFFLINE = "You’re offline or the signal dropped. Try again when you’re connected.";
const LOCKED = "Your date of birth can’t be changed in the app. To correct it, email support@4corenutrition.com.";
// Core's own refusal, as the target sheet's box shows it.
const YOUTH = youthTargetRefusal().message;
type DbErr = { message: string; hint?: string; code?: string };

/** What a promise rejected with, or "resolved" if it did not. */
const caught = (p: Promise<unknown>) => p.then(() => "resolved" as unknown, (e: unknown) => e);

/** A client whose profile update answers as given, recording whether it was sent. */
function fake(answer: { data: unknown; error: DbErr | null }) {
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
    await expect(updateProfile(db, changes)).rejects.toThrow(LOCKED);
    expect(sent).toEqual([]);
  });

  it("turns the database's refusal (42501, hint date_of_birth_locked) into the same words, through the one rule", async () => {
    const e = await caught(updateProfile(fake({ data: null, error: { message: "raw", hint: "date_of_birth_locked", code: "42501" } }).db, { first_name: "Sam" }));
    expect(e).toBeInstanceOf(DateOfBirthLockedError);
    expect(e).toBeInstanceOf(MemberError);
    expect((e as MemberError).code).toBe("42501");
    expect(memberMessage(e, "fallback")).toBe(LOCKED);
  });

  it("is found by its hint: row level security's own 42501 gets our general words, never the lock's or the raw text", async () => {
    const e = await caught(updateProfile(fake({ data: null, error: { message: "new row violates row-level security policy", code: "42501" } }).db, { first_name: "Sam" }));
    expect(e).toBeInstanceOf(MemberError);
    expect(e).not.toBeInstanceOf(DateOfBirthLockedError);
    expect(memberMessage(e)).toBe(TRY);
  });

  it("leaves other changes as they were, and other errors go through the one rule", async () => {
    expect(await updateProfile(fake({ data: { first_name: "Sam" }, error: null }).db, { first_name: "Sam" })).toEqual({ first_name: "Sam" } as never);
    // Untrusted words become ours; a database function's own P0001 words are kept, as unwrap does everywhere.
    const other = await caught(updateProfile(fake({ data: null, error: { message: "Other problem." } }).db, { first_name: "Sam" }));
    expect(other).toBeInstanceOf(MemberError);
    expect(other).not.toBeInstanceOf(DateOfBirthLockedError);
    expect(memberMessage(other)).toBe(TRY);
    const own = await caught(updateProfile(fake({ data: null, error: { message: "Other problem.", code: "P0001" } }).db, { first_name: "Sam" }));
    expect(memberMessage(own)).toBe("Other problem.");
  });
});

describe("an under 18's weight target", () => {
  const db = (error: DbErr | null) => ({
    auth: { getUser: async () => ({ data: { user: { id: "me" } }, error: null }) },
    from: () => ({ update: () => ({ eq: async () => ({ data: null, error }) }) }),
  }) as unknown as Db;
  const refusal = { message: "raw", hint: "youth_target", code: "23514" };

  it("turns the database's refusal (23514, hint youth_target) into a YouthTargetError with core's own words", async () => {
    const e = await caught(saveBodyTarget(db(refusal), { targetKg: 50, targetDate: null }));
    expect(e).toBeInstanceOf(YouthTargetError);
    expect(e).toBeInstanceOf(MemberError);
    expect((e as MemberError).code).toBe("23514");
    expect(memberMessage(e, "fallback")).toBe(YOUTH);
    expect(YOUTH).toStartWith("We don’t set weight-loss targets under 18.");
  });

  it("is never a silent success, whatever the error", async () => {
    for (const error of [refusal, { message: "Body fat is not tracked under 18.", hint: "youth_body_fat", code: "23514" }, { message: "Failed to fetch" }, { message: "anything", hint: "other" }]) {
      expect(await caught(saveBodyTarget(db(error), { targetKg: 50, targetDate: null }))).toBeInstanceOf(MemberError);
    }
  });

  it("leaves other errors to the one rule, and saves as before", async () => {
    const offline = await caught(saveBodyTarget(db({ message: "Failed to fetch" }), { targetKg: 65, targetDate: null }));
    expect(offline).toBeInstanceOf(OfflineError);
    expect(offline).not.toBeInstanceOf(YouthTargetError);
    expect(memberMessage(offline)).toBe(OFFLINE);
    // A check_violation that is not the youth target, such as profile body fat, is neither that box nor raw text.
    const fat = await caught(saveBodyTarget(db({ message: "Body fat is not tracked under 18.", hint: "youth_body_fat", code: "23514" }), { targetKg: 65, targetDate: null }));
    expect(fat).not.toBeInstanceOf(YouthTargetError);
    expect(memberMessage(fat)).toBe(TRY);
    await expect(saveBodyTarget(db(null), { targetKg: 65, targetDate: null })).resolves.toBeUndefined();
  });

  it("updateProfile gives the same typed error, should a profile write ever hold a target", async () => {
    await expect(updateProfile(fake({ data: null, error: refusal }).db, { target_weight_kg: 50 })).rejects.toBeInstanceOf(YouthTargetError);
  });

  it("profileRefusal knows only the two deliberate refusals", () => {
    expect(profileRefusal({ hint: "date_of_birth_locked" })).toBeInstanceOf(DateOfBirthLockedError);
    expect(profileRefusal({ hint: "youth_target" })).toBeInstanceOf(YouthTargetError);
    expect(profileRefusal({ hint: "something else" })).toBeNull();
    expect(profileRefusal({ hint: "youth_body_fat" })).toBeNull();
    expect(profileRefusal(null)).toBeNull();
  });
});

describe("the profile photo's errors are MemberErrors", () => {
  const photoDb = (upload: { error: unknown }, invoke: { data: unknown; error: unknown }) => ({
    auth: { getUser: async () => ({ data: { user: { id: "me" } }, error: null }) },
    storage: { from: () => ({ upload: async () => upload }) },
    functions: { invoke: async () => invoke },
  }) as unknown as Db;

  it("a failed upload and a failed check carry our words, never the storage or function text", async () => {
    const up = await caught(setProfilePhoto(photoDb({ error: { message: "StorageApiError: bucket not found" } }, { data: null, error: null }), "id", new ArrayBuffer(1)));
    expect(up).toBeInstanceOf(MemberError);
    expect(memberMessage(up)).toBe("The photo didn’t upload. Check your connection and try again.");
    const check = await caught(setProfilePhoto(photoDb({ error: null }, { data: null, error: { message: "FunctionsHttpError: 500" } }), "id", new ArrayBuffer(1)));
    expect(check).toBeInstanceOf(MemberError);
    expect(memberMessage(check)).toBe("That didn’t work. Check your connection and try again.");
  });
});
