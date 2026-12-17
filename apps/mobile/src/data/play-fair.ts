// The Play fair pledge: whether the member has promised, when to ask, and saving “I promise”.
// The rule is packages/core (play-fair.ts); the promise is kept on the account (profiles.play_fair_at).
import { getPlayFair, promisePlayFair } from "@4core/api";
import { localDateKey } from "@4core/core/data";
import { beforeAction, isLoggingRoute, shouldAskPlayFair, type PlayFairBusy, type PlayFairMoment } from "@4core/core/play-fair";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSegments } from "expo-router";
import { useEffect } from "react";
import { useMyTogether } from "./together";
import { useAuth } from "@/lib/auth";
import { useGpsSession } from "@/lib/gps-recorder";
import { useLiveState } from "@/lib/live-workout";
import { askPlayFair } from "@/lib/play-fair";
import { db } from "@/lib/supabase";

const useUid = () => useAuth().session?.user.id ?? null;
const key = (uid: string) => [uid, "play-fair"] as const;

export function usePlayFairState() {
  const uid = useUid();
  return useQuery({ queryKey: key(uid ?? "-"), queryFn: () => getPlayFair(db), enabled: uid !== null });
}

/** What the member is in the middle of right now. Onboarding never gets here: the app proper is not open yet. */
export function usePlayFairBusy(): PlayFairBusy {
  const route = useSegments()[0] ?? "(tabs)";
  const { live } = useLiveState();
  const gps = useGpsSession();
  const together = useMyTogether();
  return {
    logging: isLoggingRoute(route),
    workout: live !== null || gps.run !== null,
    onboarding: route === "(auth)" || route === "(onboarding)",
    together: together.current !== null,
  };
}

/**
 * Before a first 1v1 or group: `first(moment, action)` shows the pledge, then runs the action after “I promise”.
 * Once promised, or if the state cannot be read, the action runs straight away: the pledge never blocks a member.
 */
export function usePlayFairFirst() {
  const state = usePlayFairState();
  const busy = usePlayFairBusy();
  return (moment: Exclude<PlayFairMoment, "today">, action: () => void) => {
    const promisedAt = state.data ? state.data.promisedAt : "unknown";
    if (beforeAction({ moment, promisedAt, busy }) === "ask") askPlayFair({ moment, then: action });
    else action();
  };
}

/** On Today: asks on the second or later day of use, after 2 logged sessions. */
export function usePlayFairOnToday(focused: boolean) {
  const state = usePlayFairState();
  const busy = usePlayFairBusy();
  const s = state.data;
  const ask = focused && s !== undefined && shouldAskPlayFair({ moment: "today", promisedAt: s.promisedAt, firstDay: localDateKey(new Date(s.createdAt)), today: localDateKey(), sessions: s.sessions, busy });
  useEffect(() => {
    if (ask) askPlayFair({ moment: "today", then: null });
  }, [ask]);
}

/** “I promise”: saved on the account with the server's date. Changes no XP, levels or badges. */
export function usePromisePlayFair() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => promisePlayFair(db),
    onSuccess: (promisedAt) => {
      client.setQueryData(key(uid), (old: Awaited<ReturnType<typeof getPlayFair>> | undefined) => (old ? { ...old, promisedAt } : old));
    },
  });
}
