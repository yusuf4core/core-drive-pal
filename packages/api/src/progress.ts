// Progress: photos, typed-in best lifts, muscle levels and music picks. Photos live in the private progress-photos
// bucket under the member's own folder and are only ever shown through short-lived signed links.
import type { KnownLift } from "@4core/core/muscle-map";
import type { MusicPick, MusicProvider, SessionType } from "@4core/core/music";
import { photoPath, type Pose, type ProgressPhoto } from "@4core/core/progress-photos";
import type { StandardLift, StrengthLevel } from "@4core/core/strength-standards";
import type { MuscleRegion } from "@4core/core/muscle-regions";
import { currentUserId, unwrap, unwrapMaybe, type Db, type Tables } from "./client";

export const PHOTO_BUCKET = "progress-photos";
/** Signed links last five minutes: long enough to load a screen, short enough not to be worth sharing. */
export const PHOTO_LINK_SECONDS = 300;

const toPhoto = (r: Tables<"progress_photos">): ProgressPhoto => ({
  id: r.id,
  takenOn: r.taken_on,
  pose: r.pose as Pose,
  storagePath: r.storage_path,
  localOnly: r.local_only,
  bodyweightKg: r.bodyweight_kg === null ? null : Number(r.bodyweight_kg),
});

export async function listProgressPhotos(db: Db): Promise<ProgressPhoto[]> {
  return unwrap(await db.from("progress_photos").select("*").order("taken_on", { ascending: false }).order("taken_at", { ascending: false })).map(toPhoto);
}

export type NewPhoto = {
  /** Made on the phone, so a photo kept on the phone keeps the same id in its file name. */
  id: string;
  takenOn: string;
  pose: Pose;
  bodyweightKg: number | null;
  /** JPEG bytes to upload. Null keeps the photo on the phone only: the row is saved, the file is not. */
  jpeg: ArrayBuffer | null;
};

/** Saves a photo: uploads the file to the member's folder first (unless phone only), then the row. */
export async function addProgressPhoto(db: Db, photo: NewPhoto): Promise<ProgressPhoto> {
  const userId = await currentUserId(db);
  let path: string | null = null;
  if (photo.jpeg) {
    path = photoPath(userId, photo.id);
    const { error } = await db.storage.from(PHOTO_BUCKET).upload(path, photo.jpeg, { contentType: "image/jpeg", upsert: true });
    if (error) throw new Error(error.message);
  }
  const row = { id: photo.id, user_id: userId, taken_on: photo.takenOn, pose: photo.pose, storage_path: path, local_only: path === null, bodyweight_kg: photo.bodyweightKg };
  const { data, error } = await db.from("progress_photos").upsert(row, { onConflict: "id" }).select("*").single();
  if (error) {
    // Do not leave a file with no row.
    if (path) await db.storage.from(PHOTO_BUCKET).remove([path]);
    throw new Error(error.message);
  }
  return toPhoto(data);
}

/** Deletes a photo's file (if on the server) and its row. */
export async function deleteProgressPhoto(db: Db, photo: Pick<ProgressPhoto, "id" | "storagePath">): Promise<void> {
  if (photo.storagePath) {
    const { error } = await db.storage.from(PHOTO_BUCKET).remove([photo.storagePath]);
    if (error) throw new Error(error.message);
  }
  unwrapMaybe(await db.from("progress_photos").delete().eq("id", photo.id));
}

/** Short-lived signed links for photo files, by path. Paths the member does not own get no link. */
export async function signedPhotoUrls(db: Db, paths: string[], seconds = PHOTO_LINK_SECONDS): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const { data, error } = await db.storage.from(PHOTO_BUCKET).createSignedUrls(paths, seconds);
  if (error) throw new Error(error.message);
  const out: Record<string, string> = {};
  for (const d of data ?? []) if (d.path && d.signedUrl && !d.error) out[d.path] = d.signedUrl;
  return out;
}

// ---------------------------------------------------------------- Best lifts typed in

export async function listKnownLifts(db: Db): Promise<KnownLift[]> {
  return unwrap(await db.from("known_lifts").select("lift, weight_kg, reps, entered_on, exercise_id").order("lift")).map((r) => ({ lift: r.lift as StandardLift, weightKg: Number(r.weight_kg), reps: r.reps, date: r.entered_on, exerciseId: r.exercise_id }));
}

/**
 * Saves the typed-in lifts: one per lift, replacing any earlier. Lifts left out are kept. A lift typed in for an
 * alternative keeps the alternative's weight and its exercise id; switching back to the lift clears it.
 */
export async function saveKnownLifts(db: Db, lifts: Array<{ lift: StandardLift; weightKg: number; reps: number; exerciseId?: string | undefined }>, enteredOn: string): Promise<void> {
  if (!lifts.length) return;
  const userId = await currentUserId(db);
  const rows = lifts.map((l) => ({ user_id: userId, lift: l.lift, weight_kg: l.weightKg, reps: l.reps, entered_on: enteredOn, exercise_id: l.exerciseId ?? null }));
  unwrapMaybe(await db.from("known_lifts").upsert(rows, { onConflict: "user_id,lift" }));
}

// ---------------------------------------------------------------- Muscle levels (written by game-sync)

export type MuscleLevel = { region: MuscleRegion; level: StrengthLevel | null; score: number; basis: "strength" | "volume"; status: "level" | "not-enough" | "needs-lift"; updatedAt: string };

export async function listMuscleLevels(db: Db): Promise<MuscleLevel[]> {
  return unwrap(await db.from("muscle_levels").select("region, level, score, basis, status, updated_at")).map((r) => ({
    region: r.region as MuscleRegion,
    level: r.level as StrengthLevel | null,
    score: Number(r.score),
    basis: r.basis as MuscleLevel["basis"],
    status: r.status as MuscleLevel["status"],
    updatedAt: r.updated_at,
  }));
}

// ---------------------------------------------------------------- Music picks

export async function listMusicPicks(db: Db): Promise<MusicPick[]> {
  return unwrap(await db.from("music_preferences").select("session_type, provider, playlist_id")).map((r) => ({ sessionType: r.session_type as SessionType, provider: r.provider as MusicProvider, playlistId: r.playlist_id }));
}

/** Remembers the playlist picked for a session type, to suggest it next time. */
export async function saveMusicPick(db: Db, pick: MusicPick): Promise<void> {
  const userId = await currentUserId(db);
  unwrapMaybe(await db.from("music_preferences").upsert({ user_id: userId, session_type: pick.sessionType, provider: pick.provider, playlist_id: pick.playlistId }, { onConflict: "user_id,session_type" }));
}

// ---------------------------------------------------------------- Strength standards

/** Every strength_standards row, for checking the table against packages/core. */
export async function listStrengthStandards(db: Db): Promise<Array<Tables<"strength_standards">>> {
  const rows: Array<Tables<"strength_standards">> = [];
  for (let from = 0; ; from += 1000) {
    const page = unwrap(await db.from("strength_standards").select("*").order("lift").order("sex").order("age_band").order("bodyweight_band").range(from, from + 999));
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}
