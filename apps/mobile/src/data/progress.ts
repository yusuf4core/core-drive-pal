// Progress on the phone: progress photos, the muscle map, typed-in best lifts and music picks. Rules live in
// packages/core; this file only loads, saves and caches. Photos kept on the phone only are files in the app's
// documents folder, named by photo id, and never leave the device.
import {
  addProgressPhoto, deleteProgressPhoto, getSettings, listKnownLifts, listMusicPicks, listProgressPhotos, saveKnownLifts, saveMusicPick,
  signedPhotoUrls, updateSettings, PHOTO_LINK_SECONDS,
} from "@4core/api";
import { localDateKey } from "@4core/core/data";
import { ageOn } from "@4core/core/game-replay";
import { mapSetsFromWorkouts, muscleMap, weekByRegion, type MapInput } from "@4core/core/muscle-map";
import { weekSchedule } from "@4core/core/week-schedule";
import type { MusicPick } from "@4core/core/music";
import type { Pose, ProgressPhoto } from "@4core/core/progress-photos";
import type { StandardLift } from "@4core/core/strength-standards";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { Directory, File, Paths } from "expo-file-system";
import { useMemo } from "react";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { useActivePlan, useProfile, useWeekWorkouts } from "./queries";
import { useWorkoutHistory } from "./train";

const useUid = () => useAuth().session?.user.id ?? null;

export const progressKeys = {
  photos: (uid: string) => [uid, "progress", "photos"] as const,
  links: (uid: string, paths: string) => [uid, "progress", "links", paths] as const,
  settings: (uid: string) => [uid, "settings"] as const,
  knownLifts: (uid: string) => [uid, "progress", "known-lifts"] as const,
  music: (uid: string) => [uid, "progress", "music"] as const,
};

// ---------------------------------------------------------------- Settings

export function useSettings() {
  const uid = useUid();
  return useQuery({ queryKey: progressKeys.settings(uid ?? "-"), queryFn: () => getSettings(db), enabled: uid !== null });
}

type SettingsChange = Partial<{ photo_reminders: boolean; photos_on_phone_only: boolean; body_map: "male" | "female" | null; squad_on: boolean; posts_on: boolean; leagues: boolean; hide_in_leagues: boolean; messages_on: boolean; findable: boolean; burn_back: boolean }>;

export function useUpdateSettings() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  return useMutation({
    mutationFn: (change: SettingsChange) => updateSettings(db, change),
    onMutate: (change) => {
      const key = progressKeys.settings(uid);
      const before = client.getQueryData(key);
      client.setQueryData(key, (old: object | undefined) => (old ? { ...old, ...change } : old));
      return { before };
    },
    onError: (_e, _v, ctx) => client.setQueryData(progressKeys.settings(uid), ctx?.before),
    onSuccess: (row) => client.setQueryData(progressKeys.settings(uid), row),
  });
}

/** The body drawn on the map: picked in Settings, else the sex given for nutrition targets. */
export function useBodyMap(): "male" | "female" {
  const settings = useSettings();
  const profile = useProfile();
  const picked = settings.data?.body_map;
  if (picked === "male" || picked === "female") return picked;
  return profile.data?.sex === "female" ? "female" : "male";
}

// ---------------------------------------------------------------- Photos

const photoFolder = () => {
  const dir = new Directory(Paths.document, "progress-photos");
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
};

/** Removes every progress photo kept on this phone. Used when the account is deleted. */
export function deleteLocalPhotos(): void {
  const dir = new Directory(Paths.document, "progress-photos");
  if (dir.exists) dir.delete();
}

/** The file of a photo kept on this phone. */
export const localPhotoFile = (id: string) => new File(photoFolder(), `${id}.jpg`);

export function usePhotos() {
  const uid = useUid();
  return useQuery({ queryKey: progressKeys.photos(uid ?? "-"), queryFn: () => listProgressPhotos(db), enabled: uid !== null });
}

/**
 * Something an <Image> can show for each photo: a short-lived signed link for photos on the server, the file for
 * photos on this phone. Links are refetched before they run out. A phone-only photo taken on another phone has none.
 */
export function usePhotoSources(photos: readonly ProgressPhoto[]): Record<string, string> {
  const uid = useUid();
  const paths = photos.flatMap((p) => (p.storagePath ? [p.storagePath] : [])).sort();
  const links = useQuery({
    queryKey: progressKeys.links(uid ?? "-", paths.join(",")),
    queryFn: () => signedPhotoUrls(db, paths),
    enabled: uid !== null && paths.length > 0,
    staleTime: (PHOTO_LINK_SECONDS - 60) * 1000,
    refetchInterval: (PHOTO_LINK_SECONDS - 60) * 1000,
    gcTime: PHOTO_LINK_SECONDS * 1000,
  });
  return useMemo(() => {
    const out: Record<string, string> = {};
    for (const p of photos) {
      if (p.storagePath) {
        const url = links.data?.[p.storagePath];
        if (url) out[p.id] = url;
      } else {
        const file = localPhotoFile(p.id);
        if (file.exists) out[p.id] = file.uri;
      }
    }
    return out;
  }, [photos, links.data]);
}

export type PhotoToSave = { pose: Pose; uri: string };

/** Saves a set of poses taken today, with today's bodyweight, to the server or to this phone only. */
export function useSavePhotos() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  const profile = useProfile();
  const settings = useSettings();
  return useMutation({
    mutationFn: async (shots: PhotoToSave[]) => {
      const phoneOnly = settings.data?.photos_on_phone_only ?? false;
      const takenOn = localDateKey();
      const bodyweightKg = profile.data?.weight_kg ? Number(profile.data.weight_kg) : null;
      // The poses upload side by side, so a set of three takes about as long as one photo.
      return Promise.all(
        shots.map(async (shot): Promise<ProgressPhoto> => {
          const id = randomUUID();
          const source = new File(shot.uri);
          let jpeg: ArrayBuffer | null = null;
          if (phoneOnly) await source.copy(localPhotoFile(id));
          else jpeg = await source.arrayBuffer();
          return addProgressPhoto(db, { id, takenOn, pose: shot.pose, bodyweightKg, jpeg });
        }),
      );
    },
    onSuccess: () => client.invalidateQueries({ queryKey: progressKeys.photos(uid) }),
  });
}

export function useDeletePhoto() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (photo: ProgressPhoto) => {
      await deleteProgressPhoto(db, photo);
      if (!photo.storagePath) {
        const file = localPhotoFile(photo.id);
        if (file.exists) file.delete();
      }
    },
    onSuccess: () => client.invalidateQueries({ queryKey: progressKeys.photos(uid) }),
  });
}

// ---------------------------------------------------------------- Muscle map

export function useKnownLifts() {
  const uid = useUid();
  return useQuery({ queryKey: progressKeys.knownLifts(uid ?? "-"), queryFn: () => listKnownLifts(db), enabled: uid !== null });
}

export function useSaveKnownLifts() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  return useMutation({
    mutationFn: (lifts: Array<{ lift: StandardLift; weightKg: number; reps: number; exerciseId?: string }>) => saveKnownLifts(db, lifts, localDateKey()),
    onSuccess: () => client.invalidateQueries({ queryKey: progressKeys.knownLifts(uid) }),
  });
}

/** The muscle map and this week's sets, worked out in packages/core from the member's history. */
export function useMuscleMap() {
  const profile = useProfile();
  const history = useWorkoutHistory();
  const known = useKnownLifts();
  const plan = useActivePlan();
  const weekWorkouts = useWeekWorkouts();
  const today = localDateKey();
  const input = useMemo((): MapInput | null => {
    if (!profile.data || !history.data) return null;
    return {
      sex: profile.data.sex === "female" ? "female" : "male",
      age: ageOn(profile.data.date_of_birth, Date.now()),
      bodyweightKg: Number(profile.data.weight_kg ?? 0) || (profile.data.sex === "female" ? 60 : 80),
      today,
      sets: mapSetsFromWorkouts(history.data),
      knownLifts: known.data ?? [],
    };
  }, [profile.data, history.data, known.data, today]);
  const regions = useMemo(() => (input ? muscleMap(input) : null), [input]);
  const week = useMemo(() => (input ? weekByRegion(input.sets, plan.data ? weekSchedule(plan.data.programme, weekWorkouts.data ?? [], new Date(), plan.data.plan.created_at) : null, today) : null), [input, plan.data, weekWorkouts.data, today]);
  return { input, regions, week, loading: profile.isPending || history.isPending, refetch: () => Promise.all([history.refetch(), known.refetch(), plan.refetch(), weekWorkouts.refetch()]) };
}

// ---------------------------------------------------------------- Music

export function useMusicPicks() {
  const uid = useUid();
  return useQuery({ queryKey: progressKeys.music(uid ?? "-"), queryFn: () => listMusicPicks(db), enabled: uid !== null });
}

export function useSaveMusicPick() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  return useMutation({
    mutationFn: (pick: MusicPick) => saveMusicPick(db, pick),
    onMutate: (pick) => client.setQueryData<MusicPick[]>(progressKeys.music(uid), (old = []) => [...old.filter((p) => p.sessionType !== pick.sessionType), pick]),
  });
}
