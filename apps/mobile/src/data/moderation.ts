// The moderation queue (admins only: the database checks) and the member's own warnings and pause.
import { amIAdmin, getModerationLog, getModerationQueue, getSquadNotices, heldPhotoLink, lookUpShareLink, markWarningSeen, moderate, takeDownShareLink, type QueueItem } from "@4core/api";
import type { QueueAction } from "@4core/core/moderation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";

const useUid = () => useAuth().session?.user.id ?? null;
const keys = {
  admin: (uid: string) => [uid, "moderation", "admin"] as const,
  queue: (uid: string, closed: boolean) => [uid, "moderation", "queue", closed] as const,
  log: (uid: string) => [uid, "moderation", "log"] as const,
  notices: (uid: string) => [uid, "squad", "notices"] as const,
};

export function useIsAdmin(): boolean {
  const uid = useUid();
  return useQuery({ queryKey: keys.admin(uid ?? "-"), queryFn: () => amIAdmin(db), enabled: uid !== null, staleTime: 10 * 60_000 }).data === true;
}

export function useModerationQueue(includeClosed = false) {
  const uid = useUid();
  return useQuery({ queryKey: keys.queue(uid ?? "-", includeClosed), queryFn: () => getModerationQueue(db, includeClosed), enabled: uid !== null });
}

export function useModerationLog() {
  const uid = useUid();
  return useQuery({ queryKey: keys.log(uid ?? "-"), queryFn: () => getModerationLog(db), enabled: uid !== null });
}

export function useModerate() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  return useMutation({
    mutationFn: (x: { item: Pick<QueueItem, "source" | "id" | "kind">; action: QueueAction; note?: string }) => moderate(db, x.item, x.action, x.note ?? ""),
    onSuccess: () => client.invalidateQueries({ queryKey: [uid, "moderation"] }),
  });
}

/** Takes a public share link down by its address or id (from a Report this page email). */
export function useTakeDownShareLink() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  return useMutation({
    mutationFn: (link: string) => takeDownShareLink(db, { link }),
    onSuccess: () => client.invalidateQueries({ queryKey: [uid, "moderation"] }),
  });
}

/** For an admin: what is at a link, before taking it down. */
export function useLookUpShareLink() {
  return useMutation({ mutationFn: (link: string) => lookUpShareLink(db, link) });
}

export function useHeldPhoto(itemId: string | null) {
  const uid = useUid();
  return useQuery({ queryKey: [uid ?? "-", "moderation", "photo", itemId], queryFn: () => heldPhotoLink(db, itemId!), enabled: uid !== null && itemId !== null, staleTime: 4 * 60_000 });
}

export function useSquadNotices() {
  const uid = useUid();
  const client = useQueryClient();
  const notices = useQuery({ queryKey: keys.notices(uid ?? "-"), queryFn: () => getSquadNotices(db), enabled: uid !== null });
  const seen = useMutation({ mutationFn: (id: string) => markWarningSeen(db, id), onSuccess: () => client.invalidateQueries({ queryKey: keys.notices(uid ?? "-") }) });
  return { ...notices, seen };
}
