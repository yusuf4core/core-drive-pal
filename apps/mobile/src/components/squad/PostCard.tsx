import { t } from "@/lib/i18n";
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
import { useUnits } from "@/lib/prefs";
import { Card, IconButton, radius, space, Text, touch, useColours, useToast } from "@/ui";
import { Avatar } from "./Avatar";

/** Report, hide, block, or for your own post, who sees it and delete. */
export function usePostMenu() {
  const me = useAuth().session?.user.id;
  const toast = useToast();
  const { remove, hide, show } = usePostActions();
  const { block } = useFriendActions();
  const failed = () => toast(t("errors:squad.postCard.thatDidnTWorkCheck"), "error");
  return (p: SquadPost, onGone?: () => void) => {
    if (p.userId === me) {
      const SHOW = { friends: [t("screens:squad.postCard.showToFriends"), t("screens:squad.postCard.friendsCanSeeItNow")], groups: [t("screens:squad.postCard.showToYourGroups"), t("screens:squad.postCard.yourGroupsCanSeeIt")], private: [t("screens:squad.postCard.showToOnlyMe"), t("screens:squad.postCard.onlyYouCanSeeIt")] } as const;
      choose(undefined, [
        ...POST_VISIBILITIES.filter((v) => v.id !== p.visibility).map((v) => ({ label: SHOW[v.id][0], onPress: () => show.mutate({ id: p.id, visibility: v.id }, { onSuccess: () => toast(SHOW[v.id][1]), onError: failed }) })),
        {
          label: t("screens:squad.postCard.deletePost"),
          destructive: true,
          onPress: () => Alert.alert(t("screens:squad.postCard.deleteThisPost"), t("screens:squad.postCard.itsPhotosLikesAndComments"), [
            { text: t("screens:squad.postCard.keepIt"), style: "cancel" },
            { text: t("screens:squad.postCard.delete"), style: "destructive", onPress: () => remove.mutate(p.id, { onSuccess: () => { toast(t("screens:squad.postCard.postDeleted")); onGone?.(); }, onError: failed }) },
          ], { cancelable: true }),
        },
      ]);
      return;
    }
    choose(undefined, [
      { label: t("screens:squad.postCard.hideThisPost"), onPress: () => hide.mutate({ postId: p.id }, { onSuccess: () => { toast(t("screens:squad.postCard.hidden")); onGone?.(); }, onError: failed }) },
      { label: t("screens:squad.postCard.reportPost"), onPress: () => router.push({ pathname: "/squad/report", params: { kind: "post", id: p.id } }), destructive: true },
      { label: t("screens:squad.postCard.block", { firstName: p.firstName }), destructive: true, onPress: () => confirmBlock(p.firstName, () => block.mutate(p.userId, { onSuccess: () => { toast(t("screens:squad.postCard.isBlocked", { firstName: p.firstName })); onGone?.(); }, onError: failed })) },
    ]);
  };
}

export function confirmBlock(name: string, onBlock: () => void): void {
  Alert.alert(t("screens:squad.postCard.block2", { name }), t("screens:squad.postCard.youWonTSeeEach"), [
    { text: t("screens:squad.postCard.cancel"), style: "cancel" },
    { text: t("screens:squad.postCard.block3"), style: "destructive", onPress: onBlock },
  ], { cancelable: true });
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
            {uri ? <Image source={{ uri, cacheKey: p.path }} accessibilityLabel={t("screens:squad.postCard.photoOf", { value: i + 1, n })} style={{ flex: 1 }} contentFit="cover" transition={150} /> : null}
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
    <View accessible accessibilityLabel={t("screens:squad.postCard.musclesTrained", { muscleLine: muscleLine(primary.length ? primary : secondary) })} style={{ backgroundColor: c.surface2, borderRadius: radius.inner, paddingVertical: space.md, gap: space.sm, alignItems: "center" }}>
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
  const units = useUnits();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: space.xxl, rowGap: space.sm }}>
      {postStats(workout, units).map((s) => (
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
    like.mutate({ id: post.id, liked: !post.liked }, { onError: () => toast(t("errors:squad.postCard.thatDidnTSaveCheck"), "error") });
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
          <Text variant="bodyStrong" numberOfLines={large ? 2 : 1}>{post.userId === me ? t("screens:squad.postCard.you") : post.firstName}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
            {post.visibility === "private" ? <Lock size={13} color={c.textMuted} /> : null}
            <Text variant="caption" tone="muted" style={{ flexShrink: 1 }}>{post.visibility === "private" ? t("screens:squad.postCard.onlyYou", { ago }) : post.visibility === "groups" ? t("screens:squad.postCard.groups", { ago }) : ago}</Text>
          </View>
        </View>
        <IconButton icon={<Ellipsis size={20} color={c.textMuted} />} label={t("screens:squad.postCard.postOptions")} variant="plain" onPress={() => menu(post, onGone)} />
      </View>
      {onOpen ? (
        <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={post.title} accessibilityHint={t("screens:squad.postCard.opensTheFullWorkout")} style={({ pressed }) => [{ gap: space.md }, pressed && { opacity: 0.7 }]}>{head}</Pressable>
      ) : head}
      <Photos post={post} />
      <Muscles muscles={post.workout.muscles} />
      {likes ? <Text variant="caption" tone="muted">{likes}</Text> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <Pressable onPress={toggle} accessibilityRole="button" accessibilityLabel={post.liked ? t("screens:squad.postCard.unlike") : t("screens:squad.postCard.like")} accessibilityState={{ selected: post.liked }} style={({ pressed }) => ({ minHeight: touch, flexGrow: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: post.liked ? c.accentSoft : c.surface2, opacity: pressed ? 0.7 : 1 })}>
          <Heart size={20} color={post.liked ? c.accentText : c.text} fill={post.liked ? c.accentText : "transparent"} />
          <Text variant="label" tone={post.liked ? "accent" : "default"}>{post.liked ? t("screens:squad.postCard.liked") : t("screens:squad.postCard.like")}</Text>
        </Pressable>
        <Pressable onPress={onOpen} accessibilityRole={onOpen ? "button" : "text"} accessibilityLabel={t("screens:squad.postCard.n1Comment", { count: post.comments })} style={({ pressed }) => ({ minHeight: touch, flexGrow: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: c.surface2, opacity: pressed && onOpen ? 0.7 : 1 })}>
          <MessageCircle size={20} color={c.text} />
          <Text variant="label">{post.comments ? (t("screens:squad.postCard.n1Comment", { count: post.comments })) : t("screens:squad.postCard.comment")}</Text>
        </Pressable>
      </View>
    </Card>
  );
}
