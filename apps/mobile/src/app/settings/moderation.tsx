// The moderation queue, for admins only (the database refuses anyone else): what AI moderation held back and what
// members reported, with dismiss, delete, warn and suspend, and a log of every action.
import type { QueueItem } from "@4core/api";
import { QUEUE_ACTIONS, queueOrder, type QueueAction } from "@4core/core/moderation";
import { postedAgo } from "@4core/core/squad";
import { router } from "expo-router";
import { ChevronLeft, ShieldAlert } from "lucide-react-native";
import { useState } from "react";
import { Alert, View } from "react-native";
import { useHeldPhoto, useIsAdmin, useModerate, useModerationLog, useModerationQueue } from "@/data/moderation";
import { Button, Card, EmptyState, Header, IconButton, radius, Screen, SegmentedControl, space, Text, useColours, useToast } from "@/ui";
import { Image } from "expo-image";

const KIND: Record<string, string> = { message: "Message", post: "Post", comment: "Comment", group: "Group", photo: "Photo", member: "Member" };

export default function Moderation() {
  const c = useColours();
  const admin = useIsAdmin();
  const [tab, setTab] = useState<"open" | "log">("open");
  const queue = useModerationQueue();
  const log = useModerationLog();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([queue.refetch(), log.refetch()]);
    setRefreshing(false);
  };
  const items = queueOrder((queue.data ?? []).map((x) => ({ ...x, createdAt: x.at })));
  return (
    <Screen refreshing={refreshing} onRefresh={refresh} header={<Header title="Moderation" left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label="Back" onPress={() => router.back()} />} />}>
      {!admin ? (
        <EmptyState title="Admins only" body="This is for the 4Core moderation team." />
      ) : (
        <>
          <SegmentedControl options={[{ value: "open", label: items.length ? `Open (${items.length})` : "Open" }, { value: "log", label: "Log" }]} value={tab} onChange={setTab} />
          {tab === "open" ? (
            items.length ? items.map((x) => <Item key={`${x.source}-${x.id}`} x={x} />) : queue.isPending ? null : queue.isError ? (
              <EmptyState title="Could not load the queue" body="Check your connection." action={{ label: "Try again", onPress: () => void queue.refetch() }} />
            ) : (
              <EmptyState title="Nothing to review" body="Held and reported items show here." />
            )
          ) : (
            (log.data ?? []).map((a) => (
              <Card key={a.id} style={{ padding: space.lg, gap: 2 }}>
                <Text variant="bodyStrong">{QUEUE_ACTIONS.find((q) => q.id === a.action)?.done ?? a.action}{a.memberName ? `: ${a.memberName}` : ""}</Text>
                <Text variant="caption" tone="muted">{[a.source === "held" ? "Held item" : "Report", a.adminName ? `by ${a.adminName}` : null, postedAgo(a.at, Date.now())].filter(Boolean).join(" · ")}</Text>
                {a.note ? <Text variant="caption">{a.note}</Text> : null}
              </Card>
            ))
          )}
        </>
      )}
    </Screen>
  );
}

function words(content: Record<string, unknown>): string {
  const parts = ["name", "description", "title", "caption", "body", "firstName", "username"].map((k) => content[k]).filter((v): v is string => typeof v === "string" && v.length > 0);
  return parts.join("\n");
}

function Item({ x }: { x: QueueItem }) {
  const c = useColours();
  const toast = useToast();
  const act = useModerate();
  const photo = useHeldPhoto(x.source === "held" && x.kind === "photo" && !x.urgent ? x.id : null);
  const run = (action: QueueAction) => {
    const label = QUEUE_ACTIONS.find((q) => q.id === action)!;
    const go = () => act.mutate({ item: x, action }, { onSuccess: () => toast(label.done), onError: (e) => toast(e.message, "error") });
    if (action === "dismiss") return go();
    Alert.alert(`${label.label}?`, action === "delete" ? "It comes down for everyone." : action === "warn" ? "They see a note the next time they open Squad." : "They can’t post, comment, message or join groups for 7 days.", [
      { text: "Cancel", style: "cancel" },
      { text: label.label, style: "destructive", onPress: go },
    ]);
  };
  const text = words(x.content);
  const canDelete = x.source === "report" && x.kind !== "member";
  return (
    <Card style={{ padding: space.lg, gap: space.md, borderWidth: x.urgent ? 2 : 0, borderColor: c.danger }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, flexWrap: "wrap" }}>
        {x.urgent ? <ShieldAlert size={18} color={c.danger} /> : null}
        <Text variant="label">{x.source === "held" ? "Held" : x.reports > 1 ? `${x.reports} reports` : "Reported"} · {KIND[x.kind] ?? x.kind}</Text>
        <Text variant="caption" tone="muted">{postedAgo(x.at, Date.now())}</Text>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xs }}>
        {x.reasons.map((r) => (
          <View key={r} style={{ paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: c.surface2 }}>
            <Text variant="caption">{r}</Text>
          </View>
        ))}
        {x.support ? <View style={{ paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: c.accentSoft }}><Text variant="caption" tone="accent">Shown support</Text></View> : null}
      </View>
      {x.urgent ? (
        <Text tone="danger">Suspected child sexual abuse material. Not shown and not sent anywhere. Report it to the IWF (report.iwf.org.uk) and, if a child is at risk, CEOP. Then suspend the account.</Text>
      ) : text ? (
        <Text selectable style={{ padding: space.md, borderRadius: radius.inner, backgroundColor: c.surface2 }}>{text}</Text>
      ) : null}
      {photo.data ? <Image source={{ uri: photo.data }} style={{ width: "100%", aspectRatio: 1, borderRadius: radius.inner }} contentFit="contain" accessibilityLabel="Held photo" /> : null}
      <Text variant="caption" tone="muted">
        {x.memberName ? `${x.memberName}${x.memberUsername ? ` @${x.memberUsername}` : ""}` : "Account deleted"}
        {x.warnings ? ` · ${x.warnings} ${x.warnings === 1 ? "warning" : "warnings"}` : ""}
        {x.suspendedUntil ? " · Suspended" : ""}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {QUEUE_ACTIONS.filter((q) => q.id !== "delete" || canDelete).filter((q) => q.id === "dismiss" || x.memberId || q.id === "delete").map((q) => (
          <Button key={q.id} label={q.label} variant={q.id === "dismiss" ? "secondary" : "primary"} style={{ flexGrow: 1 }} disabled={act.isPending} onPress={() => run(q.id)} />
        ))}
      </View>
    </Card>
  );
}
