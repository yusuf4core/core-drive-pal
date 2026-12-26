import { t } from "@/lib/i18n";
import { memberMessage, type SquadComment } from "@4core/api";
import { COMMENT_MAX } from "@4core/core/moderation";
import { postedAgo } from "@4core/core/squad";
import { prOnScreen } from "@4core/core/share-cards";
import { setText } from "@4core/core/workout-session";
import { trainedWithLabel } from "@4core/core/together";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { Ellipsis, Trophy } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePostTogetherLabels } from "@/data/together";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { Avatar } from "@/components/squad/Avatar";
import { PostCard } from "@/components/squad/PostCard";
import { showSupport } from "@/components/squad/support";
import { useSettings } from "@/data/progress";
import { useComments, usePost, usePostActions } from "@/data/squad";
import { useAuth } from "@/lib/auth";
import { choose, type Choice } from "@/lib/choose";
import { useUnits } from "@/lib/prefs";
import { BODY_MAX_FONT_SCALE, Card, EmptyState, fonts, IconButton, KeyboardAvoidingView, radius, Send, space, Text, useColours, useKeyboardOpen, useToast } from "@/ui";

/** A post in full: the whole workout, and its comments. */
export default function PostScreen() {
  const unit = useUnits().weight;
  const c = useColours();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { id } = useLocalSearchParams<{ id: string }>();
  const post = usePost(id);
  const comments = useComments(id);
  const p = post.data;
  const label = usePostTogetherLabels(p ? [p.id] : []).data?.get(id);
  if (!p) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: "center" }}>
        <Stack.Screen options={{ title: t("screens:squad.postId.post") }} />
        {post.isPending ? <ActivityIndicator color={c.accentText} /> : post.isError ? <EmptyState title={t("screens:squad.postId.couldNotLoadThisPost")} body={t("screens:squad.postId.checkYourConnection")} action={{ label: t("screens:squad.postId.tryAgain"), onPress: () => void post.refetch() }} /> : <EmptyState title={t("screens:squad.postId.thisPostIsnTThere")} />}
      </View>
    );
  }
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={headerHeight} style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: t("screens:squad.postId.post") }} />
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={{ padding: space.lg, gap: space.lg }}>
        <PostCard post={p} together={label ? trainedWithLabel(label.names, label.others) : null} onGone={() => router.back()} />
        {p.workout.prs.length ? (
          <Card style={{ backgroundColor: c.accentSoft, gap: space.xs, padding: space.lg }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <Trophy size={18} color={c.accentText} />
              <Text variant="label" tone="accent" style={{ flexShrink: 1 }}>{t("screens:squad.postId.newPersonalBest", { count: p.workout.prs.length })}</Text>
            </View>
            {p.workout.prs.map((x) => prOnScreen(x, unit)).map((x) => <Text key={x} variant="bodyStrong">{x}</Text>)}
          </Card>
        ) : null}
        {p.workout.exercises.length ? (
          <Card style={{ padding: space.lg }}>
            <Text variant="heading">{t("screens:squad.postId.theWorkout")}</Text>
            {p.workout.exercises.map((e, i) => (
              <View key={`${e.exerciseId}-${i}`} style={{ gap: space.xs }}>
                <Text variant="bodyStrong">{e.name}</Text>
                <Text variant="caption" tone="muted">{e.sets.map((s) => setText(s, e.exerciseId, e.name, unit)).join(", ")}</Text>
              </View>
            ))}
          </Card>
        ) : null}
        <SectionLabel>{t("screens:squad.postId.comments")}</SectionLabel>
        {comments.data?.length === 0 ? <Text tone="muted">{t("screens:squad.postId.noCommentsYet")}</Text> : null}
        {comments.isError && !comments.data ? <Text tone="muted">{t("screens:squad.postId.couldNotLoadComments")}</Text> : null}
        {comments.data?.map((x) => <Comment key={x.id} x={x} />)}
      </ScrollView>
      <Composer postId={p.id} bottom={insets.bottom} />
    </KeyboardAvoidingView>
  );
}

function Comment({ x }: { x: SquadComment }) {
  const c = useColours();
  const toast = useToast();
  const me = useAuth().session?.user.id;
  const { hide, deleteComment } = usePostActions();
  const failed = () => toast(t("errors:squad.postId.thatDidnTWorkCheck"), "error");
  const menu = () => {
    const choices: Choice[] = [];
    if (x.userId !== me) {
      choices.push({ label: t("screens:squad.postId.hideComment"), onPress: () => hide.mutate({ commentId: x.id }, { onSuccess: () => toast(t("screens:squad.postId.hidden")), onError: failed }) });
      choices.push({ label: t("screens:squad.postId.reportComment"), destructive: true, onPress: () => router.push({ pathname: "/squad/report", params: { kind: "comment", id: x.id } }) });
    }
    if (x.canDelete) choices.push({ label: t("screens:squad.postId.deleteComment"), destructive: true, onPress: () => deleteComment.mutate(x.id, { onError: failed }) });
    choose(undefined, choices);
  };
  return (
    <View style={{ flexDirection: "row", gap: space.md }}>
      <Avatar name={x.firstName} path={x.avatarPath} size={36} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: space.sm }}>
          <Text variant="label">{x.userId === me ? t("screens:squad.postId.you") : x.firstName}</Text>
          <Text variant="caption" tone="muted">{postedAgo(x.createdAt, Date.now())}</Text>
        </View>
        <Text>{x.body}</Text>
      </View>
      <IconButton icon={<Ellipsis size={18} color={c.textMuted} />} label={t("screens:squad.postId.optionsForSComment", { firstName: x.firstName })} variant="plain" size={36} onPress={menu} />
    </View>
  );
}

function Composer({ postId, bottom }: { postId: string; bottom: number }) {
  const c = useColours();
  const toast = useToast();
  const settings = useSettings().data;
  const { comment } = usePostActions();
  const [body, setBody] = useState("");
  const keyboard = useKeyboardOpen();
  const frame = { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: keyboard ? space.sm : Math.max(bottom, space.md), borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.bg };
  if (settings && !settings.posts_on) return <View style={frame}><Text variant="caption" tone="muted" align="center">{t("screens:squad.postId.commentsAreOffTurnPosting")}</Text></View>;
  const send = () => {
    const text = body.trim();
    if (!text || comment.isPending) return;
    comment.mutate({ postId, body: text }, {
      onSuccess: (r) => {
        if (!r.ok) {
          toast(r.reason, "error");
          if (r.support) showSupport(r.support);
          return;
        }
        setBody("");
        if (r.support) showSupport(r.support);
      },
      onError: (e) => toast(memberMessage(e), "error"),
    });
  };
  return (
    <View style={[frame, { flexDirection: "row", alignItems: "flex-end", gap: space.sm }]}>
      <TextInput
        value={body}
        onChangeText={setBody}
        accessibilityLabel={t("screens:squad.postId.addAComment")}
        placeholder={t("screens:squad.postId.addAComment")}
        placeholderTextColor={c.textMuted}
        maxLength={COMMENT_MAX}
        multiline
        maxFontSizeMultiplier={BODY_MAX_FONT_SCALE}
        style={{ flex: 1, minHeight: 48, maxHeight: 140, borderRadius: radius.inner, backgroundColor: c.surface2, color: c.text, paddingHorizontal: space.lg, paddingTop: 13, paddingBottom: 13, fontFamily: fonts.body, fontSize: 16 }}
      />
      <IconButton icon={comment.isPending ? <ActivityIndicator color={c.onAccent} /> : <Send size={20} color={c.onAccent} />} label={t("screens:squad.postId.send")} variant="accent" onPress={send} style={{ opacity: body.trim() ? 1 : 0.45 }} />
    </View>
  );
}
