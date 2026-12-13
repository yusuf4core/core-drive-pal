// The member's consent answers. Each change is a new timestamped row, so there is a record of every answer.
import { getConsents, setConsent } from "@4core/api";
import type { ConsentKind } from "@4core/core/account";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";

export const consentsKey = (uid: string) => ["consents", uid] as const;

export function useConsents() {
  const uid = useAuth().session?.user.id ?? null;
  return useQuery({ queryKey: consentsKey(uid ?? "-"), queryFn: () => getConsents(db), enabled: uid !== null });
}

export function useSetConsent(kind: ConsentKind) {
  const uid = useAuth().session?.user.id ?? "-";
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (granted: boolean) => setConsent(db, kind, granted),
    onSuccess: () => qc.invalidateQueries({ queryKey: consentsKey(uid) }),
  });
}
