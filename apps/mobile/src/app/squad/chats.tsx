import { t } from "@/lib/i18n";
import type { ChatSummary } from "@4core/api";
import { chatPreview, chatTime } from "@4core/core/messages";
import { router, Stack, useFocusEffect } from "expo-router";
import { BellOff, MessageCircle } from "lucide-react-native";
import { useCallback } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { Avatar } from "@/components/squad/Avatar";
import { GroupDot } from "@/components/squad/GroupsTab";
import { useChats } from "@/data/chats";
import { useSquadPeople } from "@/data/squad";
import { useAuth } from "@/lib/auth";
import { EmptyState, radius, space, Text, useColours } from "@/ui";

/** Every chat: one with each friend you have messaged, and one for each group. */
export default function ChatsScreen() {
  const c = useColours();
  const chats = useChats();
  const { refetch } = chats;
  useFocusEffect(useCallback(() => void refetch(), [refetch]));
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ title: t("screens:squad.chats.chats") }} />
      <FlatList
        data={chats.data ?? []}
        keyExtractor={(x) => x.id}
        contentContainerStyle={{ padding: space.lg, gap: space.xs, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={() => void refetch()} />}
        renderItem={({ item }) => <ChatRow chat={item} />}
        ListHeaderComponent={<FriendsToMessage hide={(chats.data ?? []).map((x) => x.otherId)} />}
        ListEmptyComponent={chats.isPending ? undefined : chats.isError ? (
          <EmptyState title={t("screens:squad.chats.couldNotLoadYourChats")} body={t("screens:squad.chats.checkYourConnection")} action={{ label: t("screens:squad.chats.tryAgain"), onPress: () => void refetch() }} />
        ) : (
          <EmptyState icon={<MessageCircle size={40} color={c.accentText} />} title={t("screens:squad.chats.noChatsYet")} body={t("screens:squad.chats.messageAFriendOrSay")} />
        )}
      />
    </View>
  );
}

/** Friends without a chat yet, to start one. */
function FriendsToMessage({ hide }: { hide: Array<string | null> }) {
  const c = useColours();
  const friends = (useSquadPeople().data ?? []).filter((p) => p.relation === "friend" && !hide.includes(p.id));
  if (!friends.length) return null;
  return (
    <View style={{ gap: space.sm, marginBottom: space.md }}>
      <Text variant="label" tone="muted">{t("screens:squad.chats.messageAFriend")}</Text>
      <FlatList
        horizontal
        data={friends}
        keyExtractor={(p) => p.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: space.md }}
        renderItem={({ item: p }) => (
          <Pressable onPress={() => router.push({ pathname: "/squad/chat/[id]", params: { id: "new", friend: p.id } })} accessibilityRole="button" accessibilityLabel={t("screens:squad.chats.message", { firstName: p.firstName })} style={({ pressed }) => ({ alignItems: "center", gap: space.xs, width: 64, opacity: pressed ? 0.6 : 1 })}>
            <Avatar name={p.firstName} username={p.username} path={p.avatarPath} size={52} />
            <Text variant="caption" numberOfLines={1} style={{ color: c.text }}>{p.firstName}</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

function ChatRow({ chat: x }: { chat: ChatSummary }) {
  const c = useColours();
  const me = useAuth().session?.user.id;
  const preview = chatPreview(x.last ? { kind: x.last.kind, body: x.last.body, mine: x.last.userId === me, firstName: x.last.firstName } : null, x.kind);
  const unread = x.unread > 0;
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/squad/chat/[id]", params: { id: x.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${x.title}. ${preview}. ${unread ? t("screens:squad.chats.unread", { unread: x.unread }) : ""}${x.muted ? t("screens:squad.chats.muted") : ""}`}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderRadius: radius.inner, backgroundColor: pressed ? c.pressed : "transparent" })}
    >
      {x.kind === "group" ? <GroupDot colour={x.colour ?? c.accent} name={x.title} size={48} /> : <Avatar name={x.title} path={x.avatarPath} size={48} />}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: space.sm }}>
          <Text variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>{x.title}</Text>
          <Text variant="caption" tone={unread ? "accent" : "muted"}>{chatTime(x.lastAt, Date.now())}</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <Text variant="caption" tone={unread ? "default" : "muted"} numberOfLines={2} style={{ flex: 1 }}>{preview}</Text>
          {x.muted ? <BellOff size={14} color={c.textMuted} /> : null}
          {unread ? (
            <View style={{ minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: radius.pill, backgroundColor: x.muted ? c.textMuted : c.accent, alignItems: "center", justifyContent: "center" }}>
              <Text variant="caption" maxFontSizeMultiplier={1.3} style={{ color: c.onAccent, fontVariant: ["tabular-nums"] }}>{x.unread > 99 ? "99+" : x.unread}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}
