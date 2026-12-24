// Training together on the phone: the member's open session and invites, everyone in a session (live through Supabase
// Realtime), and what the member sends for the live strip. Rules are packages/core/src/together.ts.
import {
  importedWorkoutsSince, inviteTogether, joinTogether, leaveTogether, linkTogetherWorkout, myTogether, postTogetherLabels, sendTogetherLive, shareRest, startTogether, togetherLabels, togetherMembers,
  watchTogether, type TogetherMember, type TogetherOpen,
} from "@4core/api";
import type { ProgrammeDay } from "@4core/core/programmes";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useAuth } from "@/lib/auth";
import { labelsQueryOptions } from "@/lib/saved-labels";
import { db } from "@/lib/supabase";

const useUid = () => useAuth().session?.user.id ?? null;
export const togetherKeys = {
  mine: (uid: string) => [uid, "together", "mine"] as const,
  members: (uid: string, id: string) => [uid, "together", "members", id] as const,
  labels: (uid: string, ids: string) => [uid, "together", "labels", ids] as const,
};

/** The session the member is in, if any, and invites waiting for them. `enabled` false: no request (4Core Plus off). */
export function useMyTogether(enabled = true) {
  const uid = useUid();
  const query = useQuery({ queryKey: togetherKeys.mine(uid ?? "-"), queryFn: () => myTogether(db), enabled: enabled && uid !== null, refetchInterval: 60_000 });
  const rows = query.data ?? [];
  return { ...query, current: rows.find((r) => !r.invited) ?? null, invites: rows.filter((r) => r.invited) };
}

/** Everyone in a session, kept live: a change to anyone's line refetches it. */
export function useTogetherMembers(sessionId: string | null) {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  const query = useQuery({ queryKey: togetherKeys.members(uid, sessionId ?? "-"), queryFn: () => togetherMembers(db, sessionId!), enabled: sessionId !== null });
  useEffect(() => {
    if (!sessionId) return;
    return watchTogether(db, sessionId, () => {
      void client.invalidateQueries({ queryKey: togetherKeys.members(uid, sessionId) });
      void client.invalidateQueries({ queryKey: togetherKeys.mine(uid) });
    });
  }, [sessionId, uid, client]);
  return query;
}

export function useTogetherActions() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: [uid, "together"] });
  return {
    start: useMutation({ mutationFn: (x: { activity: string; sharedRest: boolean; follow: ProgrammeDay | null }) => startTogether(db, x), onSuccess: refresh }),
    join: useMutation({ mutationFn: (x: { code: string; activity: string }) => joinTogether(db, x.code, x.activity), onSuccess: refresh }),
    invite: useMutation({ mutationFn: (x: { sessionId: string; friendId: string }) => inviteTogether(db, x.sessionId, x.friendId) }),
    leave: useMutation({ mutationFn: (x: { sessionId: string; endForAll?: boolean }) => leaveTogether(db, x.sessionId, x.endForAll ?? false), onSuccess: refresh }),
    link: useMutation({ mutationFn: (x: { sessionId: string; workoutId: string }) => linkTogetherWorkout(db, x.sessionId, x.workoutId) }),
    rest: useMutation({ mutationFn: (x: { sessionId: string; seconds: number }) => shareRest(db, x.sessionId, x.seconds) }),
  };
}

export type LiveLine = { exercise?: string | null; sets?: number; weight?: string | null; elapsedSec?: number; distanceM?: number; finished?: boolean; showWeights?: boolean };

/**
 * Sends the member's own line for the live strip: straight away when it changes in a way people notice (a new set, a
 * new exercise, finishing), otherwise at most every 15 seconds. Nothing is sent outside a session.
 */
export function useSendLive(session: TogetherOpen | null, line: LiveLine | null) {
  const last = useRef<{ key: string; at: number }>({ key: "", at: 0 });
  const key = line ? `${line.exercise ?? ""}|${line.sets ?? 0}|${line.weight ?? ""}|${line.finished ? 1 : 0}|${line.showWeights ? 1 : 0}` : "";
  useEffect(() => {
    if (!session || !line) return;
    const now = Date.now();
    if (key === last.current.key && now - last.current.at < 15_000) return;
    last.current = { key, at: now };
    void sendTogetherLive(db, session.id, line).catch(() => {});
  });
}

export const isMe = (m: TogetherMember) => m.me;

/** "Trained with" labels for a list of workouts (history and feed posts). */
export function useTogetherLabels(workoutIds: string[]) {
  const uid = useUid();
  const ids = [...new Set(workoutIds)].sort().join(",");
  return useQuery({
    ...labelsQueryOptions(togetherKeys.labels(uid ?? "-", ids), () => togetherLabels(db, ids ? ids.split(",") : [])),
    enabled: uid !== null && ids.length > 0,
    staleTime: 5 * 60_000,
    // A new page of history adds ids: the captions already shown stay while the longer list is read.
    placeholderData: keepPreviousData,
  });
}

/** "Trained with" labels for feed posts, by post id. One query for the posts on screen. */
export function usePostTogetherLabels(postIds: string[]) {
  const uid = useUid();
  const ids = [...new Set(postIds)].sort().join(",");
  return useQuery({
    ...labelsQueryOptions([uid ?? "-", "together", "post-labels", ids], () => postTogetherLabels(db, ids ? ids.split(",") : [])),
    enabled: uid !== null && ids.length > 0,
    staleTime: 5 * 60_000,
  });
}

/** Workouts imported from connected apps since a time (not Strava), for "Add from watch or app". */
export function useImportedSince(since: number | null) {
  const uid = useUid();
  return useQuery({ queryKey: [uid ?? "-", "together", "imported", since], queryFn: () => importedWorkoutsSince(db, since!), enabled: uid !== null && since !== null });
}
