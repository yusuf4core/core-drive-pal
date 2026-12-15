import type { SquadPost } from "@4core/api";
import { likedBy, POST_VISIBILITIES, postedAgo, postStats } from "@4core/core/squad";
import { muscleLine } from "@4core/core/share-cards";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Ellipsis, Heart, Lock, MessageCircle } from "lucide-react-native";
import { Alert, Pressable, useWindowDimensions, View } from "react-native";
import { MuscleBody } from "@/components/progress/MuscleBody";
import { useBodyMap } from "@/data/progress";
import { useFriendActions, useLike, useLinks, usePostActions } from "@/data/squad";
import { useAuth } from "@/lib/auth";
import { choose } from "@/lib/choose";
import { haptic } from "@/lib/haptics";
import { Card, IconButton, radius, space, Text, touch, useColours, useToast } from "@/ui";
import { Avatar } from "./Avatar";

/** Report, hide, block, or for your own post, who sees it and delete. */
export function usePostMenu() {
  const me = useAuth().session?.user.id;
  const toast = useToast();
  const { remove, hide, show } = usePostActions();
  const { block } = useFriendActions();
  const failed = () => toast("That didn’t work. Check your connection.", "error");
  return (p: SquadPost, onGone?: () => void) => {
    if (p.userId === me) {
      const SHOW = { friends: ["Show to friends", "Friends can see it now."], groups: ["Show to your groups", "Your groups can see it now."], private: ["Show to only me", "Only you can see it now."] } as const;
      choose(undefined, [
        ...POST_VISIBILITIES.filter((v) => v.id !== p.visibility).map((v) => ({ label: SHOW[v.id][0], onPress: () => show.mutate({ id: p.id, visibility: v.id }, { onSuccess: () => toast(SHOW[v.id][1]), onError: failed }) })),
        {
          label: "Delete post",
          destructive: true,
          onPress: () => Alert.alert("Delete this post?", "Its photos, likes and comments go too. Your workout stays.", [
            { text: "Keep it", style: "cancel" },
            { text: "Delete", style: "destructive", onPress: () => remove.mutate(p.id, { onSuccess: () => { toast("Post deleted."); onGone?.(); }, onError: failed }) },
          ]),
        },
      ]);
      return;
    }
    choose(undefined, [
      { label: "Hide this post", onPress: () => hide.mutate({ postId: p.id }, { onSuccess: () => { toast("Hidden."); onGone?.(); }, onError: failed }) },
      { label: "Report post", onPress: () => router.push({ pathname: "/squad/report", params: { kind: "post", id: p.id } }), destructive: true },
      { label: `Block ${p.firstName}`, destructive: true, onPress: () => confirmBlock(p.firstName, () => block.mutate(p.userId, { onSuccess: () => { toast(`${p.firstName} is blocked.`); onGone?.(); }, onError: failed })) },
    ]);
  };
}

export function confirmBlock(name: string, onBlock: () => void): void {
  Alert.alert(`Block ${name}?`, "You won’t see each other anywhere in Squad. We won’t tell them. You can unblock them in Privacy and safety.", [
    { text: "Cancel", style: "cancel" },
    { text: "Block", style: "destructive", onPress: onBlock },
  ]);
}

export function Photos({ post }: { post: SquadPost }) {
  const c = useColours();
  const links = useLinks("post-photos", post.photos.map((p) => p.path));
  const n = post.photos.length;
  if (!n) return null;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xs, borderRadius: radius.inner, overflow: "hidden" }}>
      {post.photos.map((p, i) => {
        const uri = links[p.path];
        // Alone, or the first of three: full width. Otherwise two to a row.
        const wide = n === 1 || (n === 3 && i === 0);
        const ratio = n === 1 ? Math.min(1.6, Math.max(0.8, p.width / p.height)) : wide ? 1.6 : 1;
        return (
          <View key={p.path} style={{ flexGrow: 1, flexBasis: wide ? "100%" : "40%", aspectRatio: ratio, backgroundColor: c.surface2 }}>
            {uri ? <Image source={{ uri, cacheKey: p.path }} accessibilityLabel={`Photo ${i + 1} of ${n}`} style={{ flex: 1 }} contentFit="cover" transition={150} /> : null}
          </View>
        );
      })}
    </View>
  );
}

export function Muscles({ muscles }: { muscles: SquadPost["workout"]["muscles"] }) {
  const c = useColours();
  const gender = useBodyMap();
  const { primary, secondary } = muscles;
  if (primary.length + secondary.length === 0) return null;
  const shades = [...secondary.map((region) => ({ region, color: c.accentText + "66" })), ...primary.map((region) => ({ region, color: c.accentText }))];
  return (
    <View accessible accessibilityLabel={`Muscles trained: ${muscleLine(primary.length ? primary : secondary)}`} style={{ backgroundColor: c.surface2, borderRadius: radius.inner, paddingVertical: space.md, gap: space.sm, alignItems: "center" }}>
      <View style={{ flexDirection: "row", gap: space.xxl }}>
        <MuscleBody side="front" gender={gender} shades={shades} scale={0.42} />
        <MuscleBody side="back" gender={gender} shades={shades} scale={0.42} />
      </View>
      <Text variant="caption" tone="muted" align="center" style={{ paddingHorizontal: space.md }}>{muscleLine(primary.length ? primary : secondary)}</Text>
    </View>
  );
}

export function PostStats({ workout }: { workout: SquadPost["workout"] }) {
  const c = useColours();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: space.xxl, rowGap: space.sm }}>
      {postStats(workout).map((s) => (
        <View key={s.label} accessible accessibilityLabel={`${s.label}: ${s.value}`}>
          <Text variant="caption" tone="muted">{s.label}</Text>
          <Text variant="heading" style={s.label.startsWith("Personal") ? { color: c.accentText } : undefined}>{s.value}</Text>
        </View>
      ))}
    </View>
  );
}

export function PostCard({ post, onOpen, onGone, together = null }: { post: SquadPost; onOpen?: () => void; onGone?: () => void; /** "Trained with Sam and 2 others". */ together?: string | null }) {
  const c = useColours();
  const toast = useToast();
  const menu = usePostMenu();
  const like = useLike();
  const me = useAuth().session?.user.id;
  const large = useWindowDimensions().fontScale >= 1.35;
  const likes = likedBy(post.likes, post.likedBy, post.liked);
  const ago = postedAgo(post.createdAt, Date.now());
  const toggle = () => {
    haptic.tap();
    like.mutate({ id: post.id, liked: !post.liked }, { onError: () => toast("That didn’t save. Check your connection.", "error") });
  };
  const head = (
    <>
      <Text variant="heading">{post.title}</Text>
      {together ? <Text variant="label" tone="accent">{together}</Text> : null}
      {post.caption ? <Text>{post.caption}</Text> : null}
      <PostStats workout={post.workout} />
    </>
  );
  return (
    <Card style={{ padding: space.lg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <Avatar name={post.firstName} username={post.username} path={post.avatarPath} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="bodyStrong" numberOfLines={large ? 2 : 1}>{post.userId === me ? "You" : post.firstName}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
            {post.visibility === "private" ? <Lock size={13} color={c.textMuted} /> : null}
            <Text variant="caption" tone="muted" style={{ flexShrink: 1 }}>{post.visibility === "private" ? `Only you · ${ago}` : post.visibility === "groups" ? `Groups · ${ago}` : ago}</Text>
          </View>
        </View>
        <IconButton icon={<Ellipsis size={20} color={c.textMuted} />} label="Post options" variant="plain" onPress={() => menu(post, onGone)} />
      </View>
      {onOpen ? (
        <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={post.title} accessibilityHint="Opens the full workout" style={({ pressed }) => [{ gap: space.md }, pressed && { opacity: 0.7 }]}>{head}</Pressable>
      ) : head}
      <Photos post={post} />
      <Muscles muscles={post.workout.muscles} />
      {likes ? <Text variant="caption" tone="muted">{likes}</Text> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <Pressable onPress={toggle} accessibilityRole="button" accessibilityLabel={post.liked ? "Unlike" : "Like"} accessibilityState={{ selected: post.liked }} style={({ pressed }) => ({ minHeight: touch, flexGrow: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: post.liked ? c.accentSoft : c.surface2, opacity: pressed ? 0.7 : 1 })}>
          <Heart size={20} color={post.liked ? c.accentText : c.text} fill={post.liked ? c.accentText : "transparent"} />
          <Text variant="label" tone={post.liked ? "accent" : "default"}>{post.liked ? "Liked" : "Like"}</Text>
        </Pressable>
        <Pressable onPress={onOpen} disabled={!onOpen} accessibilityRole="button" accessibilityLabel={post.comments === 1 ? "1 comment" : `${post.comments} comments`} style={({ pressed }) => ({ minHeight: touch, flexGrow: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: c.surface2, opacity: pressed ? 0.7 : 1 })}>
          <MessageCircle size={20} color={c.text} />
          <Text variant="label">{post.comments ? (post.comments === 1 ? "1 comment" : `${post.comments} comments`) : "Comment"}</Text>
        </Pressable>
      </View>
    </Card>
  );
}
