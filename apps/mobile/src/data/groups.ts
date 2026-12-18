// Squad groups on the phone: the member's groups and invites, a group's page, and every change to them. The database
// decides who may do what; this file only loads, saves and caches.
import {
  acceptGroupInvite, createGroup, declineGroupInvite, getGroupMembers, groupByCode, inviteToGroup, joinGroupByCode, leaveGroup, listGroups, removeGroupMember, updateGroup, watchGroup,
} from "@4core/api";
import type { GroupColour } from "@4core/core/groups";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { track } from "@/lib/analytics";

const useUid = () => useAuth().session?.user.id ?? null;

export const groupKeys = {
  all: (uid: string) => [uid, "squad", "groups"] as const,
  list: (uid: string) => [uid, "squad", "groups", "list"] as const,
  members: (uid: string, id: string) => [uid, "squad", "groups", "members", id] as const,
  code: (uid: string, code: string) => [uid, "squad", "groups", "code", code] as const,
};

export function useGroups() {
  const uid = useUid();
  return useQuery({ queryKey: groupKeys.list(uid ?? "-"), queryFn: () => listGroups(db), enabled: uid !== null });
}

/** One group from the list, while the list is loaded. */
export function useGroup(id: string) {
  const groups = useGroups();
  return { ...groups, data: groups.data?.find((g) => g.id === id && g.role !== "invited") ?? null };
}

/** A group's members, live: joins, leaves and removals show without pulling to refresh, with the count in the list. */
export function useGroupMembers(id: string) {
  const uid = useUid();
  const client = useQueryClient();
  const query = useQuery({ queryKey: groupKeys.members(uid ?? "-", id), queryFn: () => getGroupMembers(db, id), enabled: uid !== null && id !== "" });
  useEffect(() => {
    if (!uid || !id) return;
    return watchGroup(db, id, () => {
      void client.invalidateQueries({ queryKey: groupKeys.members(uid, id) });
      void client.invalidateQueries({ queryKey: groupKeys.list(uid) });
    });
  }, [uid, id, client]);
  return query;
}

export function useGroupByCode(code: string | null) {
  const uid = useUid();
  return useQuery({ queryKey: groupKeys.code(uid ?? "-", code ?? ""), queryFn: () => groupByCode(db, code!), enabled: uid !== null && code !== null });
}

export function useGroupActions() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  // Groups change the chat list and challenges too.
  const refresh = () => client.invalidateQueries({ queryKey: [uid, "squad"] });
  type Fields = { name: string; description: string; colour: GroupColour };
  return {
    create: useMutation({ mutationFn: (g: Fields) => createGroup(db, g), onSuccess: refresh }),
    update: useMutation({ mutationFn: (g: Fields & { id: string }) => updateGroup(db, g.id, g), onSuccess: refresh }),
    joinByCode: useMutation({ mutationFn: (code: string) => joinGroupByCode(db, code), onSuccess: () => { void track("group_joined"); return refresh(); } }),
    accept: useMutation({ mutationFn: (id: string) => acceptGroupInvite(db, id), onSuccess: () => { void track("group_joined"); return refresh(); } }),
    decline: useMutation({ mutationFn: (id: string) => declineGroupInvite(db, id), onSuccess: refresh }),
    invite: useMutation({ mutationFn: (x: { groupId: string; friendId: string }) => inviteToGroup(db, x.groupId, x.friendId), onSuccess: refresh }),
    leave: useMutation({ mutationFn: (id: string) => leaveGroup(db, id), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (x: { groupId: string; memberId: string }) => removeGroupMember(db, x.groupId, x.memberId), onSuccess: refresh }),
  };
}
