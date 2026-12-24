import { currentUserId, MemberError, unwrap, unwrapMaybe, type Db, type Tables, type TablesUpdate } from "./client";
import { t } from "@4core/core/i18n";

export type Profile = Tables<"profiles">;
export type PublicProfile = { id: string; firstName: string; username: string | null; avatarPath: string | null; level: number; streak: number };
/**
 * Fields a user may change. Age band, avatar status and timestamps are set by the database. The date of birth is set
 * once, at sign-up or by startProfile: the database refuses a member's change, and only support corrects it.
 */
export type ProfileUpdate = Omit<TablesUpdate<"profiles">, "id" | "age_band" | "avatar_status" | "date_of_birth" | "friend_code" | "kcal_adjust" | "play_fair_at" | "time_zones" | "username_changed_at" | "created_at" | "updated_at">;

/** A signed-in account with no profile row: a new Google or Apple account that has not finished onboarding. */
export class NoProfileError extends Error {
  constructor() {
    super(t("errors:api.noProfile"));
    this.name = "NoProfileError";
  }
}

/**
 * A member tried to change their date of birth after sign-up. Says how to have it corrected. A MemberError, so its
 * words reach the member through memberMessage. Code 42501 is the lock trigger's insufficient_privilege, which unwrap
 * never trusts on a table write, so profileRefusal finds it by its hint first.
 */
export class DateOfBirthLockedError extends MemberError {
  constructor() {
    super(t("errors:api.dateOfBirthLocked"), "42501");
    this.name = "DateOfBirthLockedError";
  }
}

/**
 * The database refused an under 18's weight target below their newest weigh-in (profiles_youth_body). Its message is
 * core's own line; screens show youthTargetRefusal() from core, with the support box, not a connection error. A
 * MemberError with the trigger's code, 23514 (check_violation), found by its hint and never by the database's words.
 */
export class YouthTargetError extends MemberError {
  constructor() {
    super(t("plan:bodyMetrics.youthNoLoss"), "23514");
    this.name = "YouthTargetError";
  }
}

/**
 * The typed error for a profile write the database refused on purpose (by the trigger's hint), or null for any other
 * error, which then goes through unwrap so its raw words never reach a member.
 */
export function profileRefusal(error: { hint?: string } | null | undefined): MemberError | null {
  if (error?.hint === "date_of_birth_locked") return new DateOfBirthLockedError();
  if (error?.hint === "youth_target") return new YouthTargetError();
  return null;
}

export async function getProfile(db: Db): Promise<Profile> {
  const id = await currentUserId(db);
  const profile = unwrapMaybe(await db.from("profiles").select("*").eq("id", id).maybeSingle());
  if (!profile) throw new NoProfileError();
  return profile;
}

export async function updateProfile(db: Db, changes: ProfileUpdate): Promise<Profile> {
  if ("date_of_birth" in changes) throw new DateOfBirthLockedError();
  const id = await currentUserId(db);
  const result = await db.from("profiles").update(changes).eq("id", id).select("*").single();
  const refused = profileRefusal(result.error);
  if (refused) throw refused;
  return unwrap(result);
}

export async function getSettings(db: Db) {
  const id = await currentUserId(db);
  return unwrap(await db.from("settings").select("*").eq("user_id", id).single());
}

export async function updateSettings(db: Db, changes: Omit<TablesUpdate<"settings">, "id" | "user_id">) {
  const id = await currentUserId(db);
  return unwrap(await db.from("settings").update(changes).eq("user_id", id).select("*").single());
}

export async function getNotificationSettings(db: Db) {
  const id = await currentUserId(db);
  return unwrap(await db.from("notification_settings").select("*").eq("user_id", id).single());
}

export async function updateNotificationSettings(db: Db, changes: Omit<TablesUpdate<"notification_settings">, "id" | "user_id">) {
  const id = await currentUserId(db);
  return unwrap(await db.from("notification_settings").update(changes).eq("user_id", id).select("*").single());
}

export async function recordConsent(db: Db, kind: Tables<"consents">["kind"], granted: boolean, policyVersion = "1") {
  const id = await currentUserId(db);
  return unwrap(await db.from("consents").insert({ user_id: id, kind, granted, policy_version: policyVersion }).select("*").single());
}

export async function getPublicProfiles(db: Db, ids: string[]): Promise<PublicProfile[]> {
  const rows = unwrap(await db.from("public_profiles").select("*").in("id", ids));
  return rows.map((r) => ({ id: r.id ?? "", firstName: r.first_name ?? "", username: r.username, avatarPath: r.avatar_path, level: r.level ?? 1, streak: r.streak ?? 0 }));
}

/** Asks the username-check edge function: format, blocked words and availability. */
export async function checkUsername(db: Db, username: string): Promise<{ available: boolean; reason?: string }> {
  const { data, error } = await db.functions.invoke<{ available: boolean; reason?: string }>("username-check", { body: { username } });
  if (error || !data) throw new Error(error?.message ?? "Username check failed.");
  return data;
}

// ---------------------------------------------------------------- Profile photo

/**
 * A new profile photo, already cropped square: uploaded where only its owner can reach it, then checked by the squad
 * edge function (metadata stripped, moderated) before it is saved and friends see it. Resolves to the saved path, or
 * a reason it can't be used.
 */
export async function setProfilePhoto(db: Db, id: string, jpeg: ArrayBuffer): Promise<{ ok: true; path: string } | { ok: false; reason: string; support?: unknown }> {
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) throw new Error("Not signed in.");
  const path = `${auth.user.id}/in-${id}.jpg`;
  const up = await db.storage.from("avatars").upload(path, jpeg, { contentType: "image/jpeg", upsert: true });
  if (up.error) throw new MemberError(t("errors:api.photoNotUploaded"));
  const { data, error } = await db.functions.invoke<{ ok: true; path: string } | { ok: false; reason: string; support?: unknown }>("squad", { body: { action: "avatar", path } });
  if (error || !data) throw new MemberError(t("errors:api.tryAgain"));
  return data;
}

/** Takes the photo off the profile and deletes it. */
export async function removeProfilePhoto(db: Db): Promise<Profile> {
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) throw new Error("Not signed in.");
  const before = await db.from("profiles").select("avatar_path").eq("id", auth.user.id).single();
  const saved = await updateProfile(db, { avatar_path: null });
  const old = before.data?.avatar_path;
  if (old) await db.storage.from("avatars").remove([old]);
  return saved;
}
