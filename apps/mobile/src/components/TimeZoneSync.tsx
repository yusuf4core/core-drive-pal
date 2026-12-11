// Keeps the member's time zone on their profile in step with the phone, so the server knows when their day ends.
// Checked on launch and each time the app comes back to the front, which is when a journey shows up.
import { updateProfile } from "@4core/api";
import { isTimeZone } from "@4core/core/time-zones";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import { queryKeys, useProfile } from "@/data/queries";
import { db } from "@/lib/supabase";

export function TimeZoneSync({ uid }: { uid: string }) {
  const { data: profile } = useProfile();
  const client = useQueryClient();
  const saving = useRef(false);
  const saved = profile?.time_zone;

  const check = useCallback(async () => {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!saved || saving.current || !isTimeZone(zone) || zone === saved) return;
    saving.current = true;
    try {
      client.setQueryData(queryKeys.profile(uid), await updateProfile(db, { time_zone: zone }));
    } catch {
      // Offline, or a zone the server does not know. It is tried again next time the app opens.
    } finally {
      saving.current = false;
    }
  }, [saved, uid, client]);

  useEffect(() => {
    void check();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") void check();
    });
    return () => sub.remove();
  }, [check]);
  return null;
}
