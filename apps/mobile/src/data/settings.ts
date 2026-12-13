// The member's settings row: Squad, privacy, photos and nutrition switches. Fuel, Progress and Privacy all read it.
import { getSettings, updateSettings } from "@4core/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";

const useUid = () => useAuth().session?.user.id ?? null;

export const settingsKey = (uid: string) => [uid, "settings"] as const;

export function useSettings() {
  const uid = useUid();
  return useQuery({ queryKey: settingsKey(uid ?? "-"), queryFn: () => getSettings(db), enabled: uid !== null });
}

type SettingsChange = Partial<{ photo_reminders: boolean; photos_on_phone_only: boolean; body_map: "male" | "female" | null; squad_on: boolean; posts_on: boolean; leagues: boolean; hide_in_leagues: boolean; messages_on: boolean; findable: boolean; burn_back: boolean }>;

export function useUpdateSettings() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  return useMutation({
    mutationFn: (change: SettingsChange) => updateSettings(db, change),
    onMutate: (change) => {
      const key = settingsKey(uid);
      const before = client.getQueryData(key);
      client.setQueryData(key, (old: object | undefined) => (old ? { ...old, ...change } : old));
      return { before };
    },
    onError: (_e, _v, ctx) => client.setQueryData(settingsKey(uid), ctx?.before),
    onSuccess: (row) => client.setQueryData(settingsKey(uid), row),
  });
}
