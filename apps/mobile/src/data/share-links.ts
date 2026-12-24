// Public share links: the member's live links (Profile > Privacy and safety > Shared links), making one from the share
// row, and deleting one. Rules in packages/core (share-links.ts), calls in packages/api (share-links.ts).
import { deleteShareLink, listShareLinks, makeShareLink, type SharedLink } from "@4core/api";
import type { ShareLinkInput } from "@4core/core/share-links";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";

const key = (uid: string) => [uid, "share-links"] as const;

export function useShareLinks() {
  const uid = useAuth().session?.user.id ?? null;
  return useQuery({ queryKey: key(uid ?? "-"), queryFn: () => listShareLinks(db), enabled: uid !== null });
}

export function useMakeShareLink() {
  const uid = useAuth().session?.user.id ?? "-";
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: ShareLinkInput & { image: string }) => makeShareLink(db, input),
    onSuccess: (result) => {
      if (result.ok) void client.invalidateQueries({ queryKey: key(uid) });
    },
  });
}

/** Links deleted while the app is open, so a share screen still open never copies a link that is gone. */
export const deletedShareLinks = new Set<string>();

export function useDeleteShareLink() {
  const uid = useAuth().session?.user.id ?? "-";
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteShareLink(db, id),
    onSuccess: (_, id) => {
      deletedShareLinks.add(id);
      client.setQueryData<SharedLink[]>(key(uid), (links) => links?.filter((l) => l.id !== id));
    },
  });
}
