import { currentUserId, unwrap, unwrapMaybe, type Db, type Tables, type TablesUpdate } from "./client";

export type Profile = Tables<"profiles">;
export type PublicProfile = { id: string; firstName: string; username: string | null; avatarPath: string | null; level: number; streak: number };
/** Fields a user may change. Age band, avatar status and timestamps are set by the database. */
export type ProfileUpdate = Omit<TablesUpdate<"profiles">, "id" | "age_band" | "avatar_status" | "friend_code" | "kcal_adjust" | "time_zones" | "username_changed_at" | "created_at" | "updated_at">;

/** A signed-in account with no profile row: a new Google or Apple account that has not finished onboarding. */
export class NoProfileError extends Error {
  constructor() {
    super("This account has no profile yet.");
    this.name = "NoProfileError";
  }
}

export async function getProfile(db: Db): Promise<Profile> {
  const id = await currentUserId(db);
  const profile = unwrapMaybe(await db.from("profiles").select("*").eq("id", id).maybeSingle());
  if (!profile) throw new NoProfileError();
  return profile;
}

export async function updateProfile(db: Db, changes: ProfileUpdate): Promise<Profile> {
  const id = await currentUserId(db);
  return unwrap(await db.from("profiles").update(changes).eq("id", id).select("*").single());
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
