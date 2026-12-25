// Squad on the phone: friends, the league, posts and comments. Who may see what is the database's job, and the words
// and photos are checked by the server. This file only loads, saves and caches.
import {
  acceptFriendRequest, addComment, blockMember, createPost, deleteComment, deletePost, getLastLeague, getMyLeague, getPost, hideItem, listBlocked, listComments, listFeed,
  listSquadPeople, memberByCode, nudgeFriend, postOfWorkout, removeFriend, reportItem, searchMembers, sendFriendRequest, setLiked, setPostVisibility, signPaths, unblockMember, uploadPostPhoto,
  type SquadPost,
} from "@4core/api";
import { offersPostToSquad, parseFriendCode, SEARCH_MIN, searchTerm, type PostVisibility } from "@4core/core/squad";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { useAge } from "./body";
import { useSettings } from "./progress";
import { queryKeys } from "./queries";
import { track } from "@/lib/analytics";
import { askForPush } from "@/lib/push";

const useUid = () => useAuth().session?.user.id ?? null;
const PAGE = 20;
const HOUR = 3_600_000;

const keys = {
  all: (uid: string) => [uid, "squad"] as const,
  people: (uid: string) => [uid, "squad", "people"] as const,
  blocked: (uid: string) => [uid, "squad", "blocked"] as const,
  find: (uid: string, text: string) => [uid, "squad", "find", text] as const,
  league: (uid: string) => [uid, "squad", "league"] as const,
  lastLeague: (uid: string) => [uid, "squad", "last-league"] as const,
  feed: (uid: string) => [uid, "squad", "feed"] as const,
  post: (uid: string, id: string) => [uid, "squad", "post", id] as const,
  comments: (uid: string, id: string) => [uid, "squad", "comments", id] as const,
  links: (uid: string, bucket: string, paths: string) => [uid, "squad", "links", bucket, paths] as const,
};

/** Whether the member has Squad on. Null while that is not known. */
export function useSquadOn(): boolean | null {
  const s = useSettings();
  return s.data ? (s.data.squad_on ?? null) : null;
}

/**
 * Whether the finish screens show Post to Squad (offersPostToSquad in core). Reads the profile and settings already in
 * the cache, never waits for them: an adult always, an under 18 only with Squad and posting on.
 */
export function useOffersPostToSquad(): boolean {
  const age = useAge();
  const s = useSettings();
  return offersPostToSquad({ age, squadOn: s.data?.squad_on, postsOn: s.data?.posts_on });
}

// ---------------------------------------------------------------- Friends

export function useSquadPeople() {
  const uid = useUid();
  return useQuery({ queryKey: keys.people(uid ?? "-"), queryFn: () => listSquadPeople(db), enabled: uid !== null });
}

/** Members whose username starts with what is typed, or the one with that friend code. */
export function useFindMembers(text: string) {
  const uid = useUid();
  const code = parseFriendCode(text);
  const term = searchTerm(text);
  return useQuery({
    queryKey: keys.find(uid ?? "-", code ?? term),
    queryFn: async () => {
      // "jakesmith" could be either: a code is tried as both.
      const [byCode, byName] = await Promise.all([code ? memberByCode(db, code) : null, term.length >= SEARCH_MIN ? searchMembers(db, term) : []]);
      return byCode && !byName.some((m) => m.id === byCode.id) ? [byCode, ...byName] : byName;
    },
    enabled: uid !== null && (code !== null || term.length >= SEARCH_MIN),
    gcTime: 60_000,
  });
}

export function useFriendActions() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: keys.all(uid) });
  // The database gives the First friend badge as the friendship starts: ask for badges at once, so it shows now.
  const newFriend = () => void client.invalidateQueries({ queryKey: [uid, "earned", "badges"] });
  return {
    ask: useMutation({ mutationFn: (id: string) => sendFriendRequest(db, id), onSuccess: (status) => (status === "accepted" ? newFriend() : undefined), onSettled: refresh }),
    accept: useMutation({
      mutationFn: (id: string) => acceptFriendRequest(db, id),
      onSuccess: () => {
        newFriend();
        track("invite_accepted");
        // A new friend is when pushes start to matter: ask, after the primer, if the phone has not been asked yet.
        void askForPush();
      },
      onSettled: refresh,
    }),
    remove: useMutation({ mutationFn: (id: string) => removeFriend(db, id), onSettled: refresh }),
    nudge: useMutation({ mutationFn: (id: string) => nudgeFriend(db, id), onSettled: refresh }),
    block: useMutation({ mutationFn: (id: string) => blockMember(db, id), onSettled: refresh }),
    unblock: useMutation({ mutationFn: (id: string) => unblockMember(db, id), onSettled: refresh }),
    report: useMutation({ mutationFn: (r: { kind: Parameters<typeof reportItem>[1]; id: string; reason: Parameters<typeof reportItem>[3] }) => reportItem(db, r.kind, r.id, r.reason), onSettled: refresh }),
  };
}

export function useBlocked() {
  const uid = useUid();
  return useQuery({ queryKey: keys.blocked(uid ?? "-"), queryFn: () => listBlocked(db), enabled: uid !== null });
}

// ---------------------------------------------------------------- League

/** This week's league. With `watch` it keeps looking, so places change while it is on screen. */
export function useLeague({ watch = false }: { watch?: boolean } = {}) {
  const uid = useUid();
  return useQuery({ queryKey: keys.league(uid ?? "-"), queryFn: () => getMyLeague(db), enabled: uid !== null, refetchInterval: watch ? 30_000 : false });
}

export function useLastLeague() {
  const uid = useUid();
  return useQuery({ queryKey: keys.lastLeague(uid ?? "-"), queryFn: () => getLastLeague(db), enabled: uid !== null });
}

// ---------------------------------------------------------------- Feed

type Feed = InfiniteData<SquadPost[], number | null>;

export function useFeed() {
  const uid = useUid();
  return useInfiniteQuery({
    queryKey: keys.feed(uid ?? "-"),
    queryFn: ({ pageParam }) => listFeed(db, { limit: PAGE, ...(pageParam ? { before: pageParam } : {}) }),
    initialPageParam: null as number | null,
    getNextPageParam: (last) => (last.length < PAGE ? undefined : last.at(-1)!.createdAt),
    enabled: uid !== null,
  });
}

export function usePost(id: string) {
  const uid = useUid();
  const client = useQueryClient();
  return useQuery({
    queryKey: keys.post(uid ?? "-", id),
    queryFn: () => getPost(db, id),
    enabled: uid !== null && id !== "",
    placeholderData: () => client.getQueryData<Feed>(keys.feed(uid ?? "-"))?.pages.flat().find((p) => p.id === id),
  });
}

export function useComments(postId: string) {
  const uid = useUid();
  return useQuery({ queryKey: keys.comments(uid ?? "-", postId), queryFn: () => listComments(db, postId), enabled: uid !== null && postId !== "" });
}

/** Links to pictures by their path, made again before they run out. */
export function useLinks(bucket: "post-photos" | "avatars", wanted: readonly string[]): Record<string, string> {
  const uid = useUid();
  const paths = [...new Set(wanted)].sort();
  const links = useQuery({
    queryKey: keys.links(uid ?? "-", bucket, paths.join(",")),
    queryFn: () => signPaths(db, bucket, paths),
    enabled: uid !== null && paths.length > 0,
    staleTime: HOUR - 120_000,
    refetchInterval: HOUR - 120_000,
    gcTime: HOUR,
  });
  return links.data ?? {};
}

export function useLike() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  const change = (id: string, liked: boolean) => {
    const apply = (p: SquadPost): SquadPost => (p.id === id && p.liked !== liked ? { ...p, liked, likes: Math.max(0, p.likes + (liked ? 1 : -1)) } : p);
    client.setQueryData<Feed>(keys.feed(uid), (old) => old && { ...old, pages: old.pages.map((page) => page.map(apply)) });
    client.setQueryData<SquadPost | null>(keys.post(uid, id), (old) => old && apply(old));
  };
  return useMutation({
    // One after the other, so a quick like and unlike land in the order they were tapped.
    scope: { id: "squad-like" },
    mutationFn: ({ id, liked }: { id: string; liked: boolean }) => setLiked(db, id, liked),
    onMutate: async ({ id, liked }) => {
      await client.cancelQueries({ queryKey: keys.feed(uid) });
      await client.cancelQueries({ queryKey: keys.post(uid, id) });
      change(id, liked);
    },
    onError: (_e, { id, liked }) => change(id, !liked),
  });
}

export function usePostActions() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: keys.all(uid) });
  return {
    remove: useMutation({ mutationFn: (id: string) => deletePost(db, id), onSuccess: refresh }),
    hide: useMutation({ mutationFn: (item: Parameters<typeof hideItem>[1]) => hideItem(db, item), onSuccess: refresh }),
    show: useMutation({ mutationFn: (p: { id: string; visibility: PostVisibility }) => setPostVisibility(db, p.id, p.visibility), onSuccess: refresh }),
    comment: useMutation({ mutationFn: (x: { postId: string; body: string }) => addComment(db, x.postId, x.body), onSuccess: refresh }),
    deleteComment: useMutation({ mutationFn: (id: string) => deleteComment(db, id), onSuccess: refresh }),
  };
}

/** The post a workout already has, if any. */
export function useWorkoutPost(workoutId: string) {
  const uid = useUid();
  return useQuery({ queryKey: [...keys.all(uid ?? "-"), "of-workout", workoutId], queryFn: () => postOfWorkout(db, workoutId), enabled: uid !== null && workoutId !== "", staleTime: 0 });
}

const MAX_EDGE = 1600;

/** Smaller, and saved again as a plain JPEG, which leaves the place and the camera's details behind. The server strips it too. */
async function readyPhoto(uri: string): Promise<ArrayBuffer> {
  const image = await ImageManipulator.manipulate(uri).renderAsync();
  const scale = MAX_EDGE / Math.max(image.width, image.height);
  const sized = scale < 1 ? await ImageManipulator.manipulate(image).resize({ width: Math.round(image.width * scale) }).renderAsync() : image;
  const saved = await sized.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  const file = new File(saved.uri);
  const bytes = await file.arrayBuffer();
  file.delete();
  return bytes;
}

export function useCreatePost() {
  const uid = useUid() ?? "-";
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (p: { workoutId: string; title: string; caption: string; visibility: PostVisibility; photos: string[] }) => {
      const photos = await Promise.all(p.photos.map(async (uri) => uploadPostPhoto(db, randomUUID(), await readyPhoto(uri))));
      return createPost(db, { ...p, photos });
    },
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: keys.all(uid) }), client.invalidateQueries({ queryKey: queryKeys.gameState(uid) })]),
  });
}
