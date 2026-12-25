import { t } from "@/lib/i18n";
import { memberMessage, type ChatInfo, type ChatMessage } from "@4core/api";
import { MESSAGE_MAX, NOTHING_SEEN, QUICK_ACTIONS, REACTIONS, arrivalLine, arrivedFromOthers, chatTime, readReceipt, reactionSummary, type MessageKind, type Reaction } from "@4core/core/messages";
import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { Ellipsis } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { confirmBlock } from "@/components/squad/PostCard";
import { REACTION_ICONS } from "@/components/squad/reactions";
import { showSupport } from "@/components/squad/support";
import { useChat, useChatActions, useMessages, useOpenDirectChat } from "@/data/chats";
import { useFriendActions } from "@/data/squad";
import { useMyTogether } from "@/data/together";
import { codeFromMessage, trainMessage } from "@4core/core/together";
import { useAuth } from "@/lib/auth";
import { choose, type Choice } from "@/lib/choose";
import { BODY_MAX_FONT_SCALE, Bone, EmptyState, fonts, IconButton, KeyboardAvoidingView, listReflow, radius, Send, Skeleton, space, Text, useAnnounce, useColours, useKeyboardOpen, useToast } from "@/ui";
import Animated from "react-native-reanimated";
import { useReduceMotion } from "@/lib/motion";

/** A chat. "new" with a friend opens (or makes) the chat with that friend first. */
export default function ChatScreen() {
  const { id, friend } = useLocalSearchParams<{ id: string; friend?: string }>();
  const open = useOpenDirectChat();
  const toast = useToast();
  const c = useColours();
  useEffect(() => {
    if (id !== "new" || !friend || open.isPending || open.isSuccess) return;
    open.mutate(friend, {
      onSuccess: (r) => (r.ok ? router.setParams({ id: r.id, friend: "" }) : (toast(r.reason, "error"), router.back())),
      onError: () => toast(t("errors:squad.chatId.thatDidnTWorkCheck"), "error"),
    });
  }, [id, friend, open, toast]);
  if (id === "new") return <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: "center" }}><Stack.Screen options={{ title: "" }} /><ActivityIndicator color={c.accentText} /></View>;
  return <Chat id={id} />;
}

function Chat({ id }: { id: string }) {
  const c = useColours();
  const still = useReduceMotion();
  const toast = useToast();
  const me = useAuth().session?.user.id ?? "";
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const info = useChat(id);
  const messages = useMessages(id);
  const actions = useChatActions(id);
  const { block } = useFriendActions();
  const chat = info.data;
  const list = useMemo(() => messages.data?.pages.flat() ?? [], [messages.data]);
  const newest = list[0]?.id;

  // Read on opening, and as each new message arrives while it is open.
  const { mutate: markRead } = actions.read;
  const focused = useRef(false);
  useFocusEffect(useCallback(() => {
    focused.current = true;
    markRead();
    return () => { focused.current = false; };
  }, [markRead]));
  useEffect(() => { if (newest) markRead(); }, [newest, markRead]);

  // A screen reader says each message from someone else once, as it arrives while the chat is open.
  const seen = useRef<string | undefined>(undefined);
  const [arrived, setArrived] = useState<{ words: string; n: number } | null>(null);
  const loaded = messages.isSuccess;
  useEffect(() => {
    const fresh = arrivedFromOthers(list, seen.current, me);
    // A chat that loaded empty still has its first message said.
    seen.current = newest ?? (loaded ? NOTHING_SEEN : undefined);
    if (!fresh.length || !focused.current) return;
    const words = arrivalLine(fresh);
    setArrived((last) => ({ words, n: (last?.n ?? 0) + 1 }));
  }, [list, newest, me, loaded]);
  const { region: spoken } = useAnnounce(arrived?.words, { attempt: arrived?.n });

  if (!chat) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: "center" }}>
        <Stack.Screen options={{ title: t("screens:squad.chatId.chat") }} />
        {info.isPending ? <ActivityIndicator color={c.accentText} /> : <EmptyState title={t("screens:squad.chatId.thisChatIsnTThere")} body={t("screens:squad.chatId.youMayHaveLeftOr")} />}
      </View>
    );
  }

  const failed = () => toast(t("errors:squad.chatId.thatDidnTWorkCheck"), "error");
  const other = chat.members.find((m) => m.id !== me);
  const menu = () => {
    const choices: Choice[] = [
      { label: chat.muted ? t("screens:squad.chatId.unmute") : t("screens:squad.chatId.mute"), onPress: () => actions.mute.mutate(!chat.muted, { onSuccess: () => toast(chat.muted ? t("screens:squad.chatId.unmuted") : t("screens:squad.chatId.mutedNoAlertsOrCount")), onError: failed }) },
    ];
    if (chat.kind === "group" && chat.groupId) choices.push({ label: t("screens:squad.chatId.openGroup"), onPress: () => router.push({ pathname: "/squad/group/[id]", params: { id: chat.groupId! } }) });
    if (chat.kind === "direct" && other) {
      choices.push({ label: t("screens:squad.chatId.report", { firstName: other.firstName }), destructive: true, onPress: () => router.push({ pathname: "/squad/report", params: { kind: "member", id: other.id } }) });
      choices.push({ label: t("screens:squad.chatId.block", { firstName: other.firstName }), destructive: true, onPress: () => confirmBlock(other.firstName, () => block.mutate(other.id, { onSuccess: () => { toast(t("screens:squad.chatId.isBlocked", { firstName: other.firstName })); router.back(); }, onError: failed })) });
    }
    choices.push({
      label: chat.kind === "group" ? t("screens:squad.chatId.leaveGroup") : t("screens:squad.chatId.leaveChat"),
      destructive: true,
      onPress: () => Alert.alert(chat.kind === "group" ? t("screens:squad.chatId.leave", { title: chat.title }) : t("screens:squad.chatId.leaveThisChat"), chat.kind === "group" ? t("screens:squad.chatId.youLeaveTheGroupAnd") : t("screens:squad.chatId.itComesBackIfThey"), [
        { text: t("screens:squad.chatId.stay"), style: "cancel" },
        { text: t("screens:squad.chatId.leave2"), style: "destructive", onPress: () => actions.leave.mutate(undefined, { onSuccess: () => router.back(), onError: failed }) },
      ], { cancelable: true }),
    });
    choose(undefined, choices);
  };

  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={headerHeight} style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: chat.title, headerRight: () => <IconButton icon={<Ellipsis size={20} color={c.text} />} label={t("screens:squad.chatId.chatOptions")} variant="plain" size={36} onPress={menu} /> }} />
      <Animated.FlatList
        inverted
        // New messages push the others up smoothly instead of jumping.
        itemLayoutAnimation={still ? undefined : listReflow}
        data={list}
        keyExtractor={(m) => m.id}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, gap: space.sm }}
        onEndReached={() => messages.hasNextPage && !messages.isFetchingNextPage && void messages.fetchNextPage()}
        renderItem={({ item, index }) => <Bubble m={item} chat={chat} me={me} older={list[index + 1]} lastMine={item.userId === me && list.findIndex((x) => x.userId === me) === index} onReact={(reaction, give) => actions.react.mutate({ messageId: item.id, reaction, give }, { onError: failed })} />}
        ListEmptyComponent={messages.isPending ? (
          <Skeleton>
            {[0.55, 0.4, 0.65].map((w, i) => <Bone key={i} width={`${w * 100}%`} height={40} radius={20} style={{ alignSelf: i % 2 ? "flex-end" : "flex-start" }} />)}
          </Skeleton>
        ) : <Text tone="muted" align="center" style={{ transform: [{ scaleY: -1 }] }}>{chat.kind === "group" ? t("screens:squad.chatId.sayHelloToTheGroup") : t("screens:squad.chatId.sayHelloTo", { title: chat.title })}</Text>}
      />
      <Composer chat={chat} bottom={insets.bottom} send={actions.send} />
      {spoken}
    </KeyboardAvoidingView>
  );
}

function Bubble({ m, chat, me, older, lastMine, onReact }: { m: ChatMessage; chat: ChatInfo; me: string; older: ChatMessage | undefined; lastMine: boolean; onReact: (r: Reaction, give: boolean) => void }) {
  const c = useColours();
  const mine = m.userId === me;
  const quick = m.kind !== "text";
  const showName = chat.kind === "group" && !mine && older?.userId !== m.userId;
  const reactions = reactionSummary(m.reactions, me);
  const others = chat.members.filter((x) => x.id !== me).map((x) => x.lastReadAt);
  const menu = () => {
    const choices: Choice[] = REACTIONS.map((r) => {
      const given = m.reactions.some((x) => x.userId === me && x.reaction === r.id);
      return { label: given ? t("screens:squad.chatId.takeBack", { label: r.label }) : r.label, onPress: () => onReact(r.id, !given) };
    });
    if (!mine && m.userId) choices.push({ label: t("screens:squad.chatId.reportMessage"), destructive: true, onPress: () => router.push({ pathname: "/squad/report", params: { kind: "message", id: m.id } }) });
    choose(t("screens:squad.chatId.react"), choices);
  };
  return (
    // With a Join button, more room above the reaction chips, so their 6 pt slop never reaches into Join.
    <View style={{ alignItems: mine ? "flex-end" : "flex-start", gap: m.kind === "train" && !mine ? space.sm : 4 }}>
      {showName ? <Text variant="caption" tone="muted" style={{ marginStart: space.md }}>{m.firstName}</Text> : null}
      <Pressable
        onLongPress={menu}
        delayLongPress={300}
        accessibilityRole="button"
        accessibilityLabel={t("screens:squad.chatId.messageSpoken", { from: mine ? t("screens:squad.chatId.you") : m.firstName, body: m.body, time: chatTime(m.at, Date.now()) })}
        accessibilityHint={t("screens:squad.chatId.doubleTapAndHoldTo")}
        accessibilityActions={[{ name: "longpress", label: t("screens:squad.chatId.reactOrReport") }]}
        onAccessibilityAction={menu}
        style={({ pressed }) => ({
          maxWidth: "82%",
          paddingHorizontal: space.lg,
          paddingVertical: space.md,
          borderRadius: radius.inner,
          borderBottomEndRadius: mine ? 6 : radius.inner,
          borderBottomStartRadius: mine ? radius.inner : 6,
          backgroundColor: quick ? c.accentSoft : mine ? c.accent : c.surface2,
          borderWidth: quick ? 1 : 0,
          borderColor: c.accentText,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Text variant={quick ? "bodyStrong" : "body"} style={{ color: quick ? c.accentText : mine ? c.onAccent : c.text }}>{m.body}</Text>
      </Pressable>
      {/* "Train together?" with a session's code: friends join from here. Outside the bubble, so a screen reader reaches it. */}
      {m.kind === "train" && !mine && codeFromMessage(m.body) ? (
        <Pressable onPress={() => router.push({ pathname: "/together/join", params: { code: codeFromMessage(m.body)! } })} accessibilityRole="button" accessibilityLabel={t("screens:squad.chatId.joinTheSession")}
          style={({ pressed }) => ({ alignSelf: "flex-start", paddingHorizontal: space.lg, minHeight: 44, justifyContent: "center", borderRadius: radius.pill, backgroundColor: c.accent, opacity: pressed ? 0.8 : 1 })}>
          <Text variant="label" style={{ color: c.onAccent }}>{t("screens:squad.chatId.join")}</Text>
        </Pressable>
      ) : null}
      {reactions.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xs, justifyContent: mine ? "flex-end" : "flex-start" }}>
          {reactions.map((r) => {
            const Icon = REACTION_ICONS[r.reaction];
            return (
              <Pressable key={r.reaction} onPress={() => onReact(r.reaction, !r.mine)} accessibilityRole="button" accessibilityLabel={t(r.mine ? "screens:squad.chatId.reactionSpokenYours" : "screens:squad.chatId.reactionSpoken", { label: r.label, count: r.count })} hitSlop={6}
                style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: space.sm, minHeight: 32, borderRadius: radius.pill, backgroundColor: r.mine ? c.accentSoft : c.surface2, borderWidth: 1, borderColor: r.mine ? c.accentText : c.border }}>
                <Icon size={14} color={r.mine ? c.accentText : c.textMuted} />
                <Text variant="caption" maxFontSizeMultiplier={1.4}>{r.count}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {lastMine ? <Text variant="caption" tone="muted">{readReceipt(m.at, others, chat.kind)}</Text> : null}
    </View>
  );
}

function Composer({ chat, bottom, send }: { chat: ChatInfo; bottom: number; send: ReturnType<typeof useChatActions>["send"] }) {
  // In a training-together session, "Train together?" carries its code, so friends can join from the chat.
  const together = useMyTogether().current;
  const c = useColours();
  const toast = useToast();
  const keyboard = useKeyboardOpen();
  const [body, setBody] = useState("");
  const frame = { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: keyboard ? space.sm : Math.max(bottom, space.md), borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.bg, gap: space.sm };
  if (!chat.canSend) {
    return <View style={frame}><Text variant="caption" tone="muted" align="center">{chat.kind === "direct" ? t("screens:squad.chatId.youCanTMessageHere") : t("screens:squad.chatId.youCanTSendMessages")}</Text></View>;
  }
  const go = (kind: MessageKind, text: string) => {
    if (send.isPending) return;
    send.mutate({ body: text, kind }, {
      onSuccess: (r) => {
        if (!r.ok) {
          toast(r.reason, "error");
          if (r.support) showSupport(r.support);
          return;
        }
        if (kind === "text") setBody("");
        if (r.support) showSupport(r.support);
      },
      onError: (e) => toast(memberMessage(e), "error"),
    });
  };
  return (
    <View style={frame}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {QUICK_ACTIONS.map((q) => (
          <Pressable key={q.kind} onPress={() => go(q.kind, q.kind === "train" && together ? trainMessage(together.code) : q.body)} accessibilityRole="button" accessibilityLabel={t("screens:squad.chatId.send", { label: q.label })} style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: space.md, justifyContent: "center", borderRadius: radius.pill, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: pressed ? c.pressed : "transparent" })}>
            <Text variant="label">{q.label}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space.sm }}>
        <TextInput
          value={body}
          onChangeText={setBody}
          accessibilityLabel={t("screens:squad.chatId.message")}
          placeholder={t("screens:squad.chatId.message")}
          placeholderTextColor={c.textMuted}
          maxLength={MESSAGE_MAX}
          multiline
          maxFontSizeMultiplier={BODY_MAX_FONT_SCALE}
          style={{ flex: 1, minHeight: 48, maxHeight: 140, borderRadius: radius.inner, backgroundColor: c.surface2, color: c.text, paddingHorizontal: space.lg, paddingTop: 13, paddingBottom: 13, fontFamily: fonts.body, fontSize: 16 }}
        />
        <IconButton icon={send.isPending ? <ActivityIndicator color={c.onAccent} /> : <Send size={20} color={c.onAccent} />} label={t("screens:squad.chatId.send2")} variant="accent" disabled={!body.trim()} onPress={() => body.trim() && go("text", body.trim())} />
      </View>
    </View>
  );
}
