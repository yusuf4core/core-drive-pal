// The moderation queue, for admins only (the database refuses anyone else): what AI moderation held back and what
// members reported, with dismiss, delete, warn and suspend, and a log of every action.
import { listParts, t } from "@/lib/i18n";
import type { QueueItem, ShareLinkLookUp } from "@4core/api";
import { confirmAction, heldRepeatLabel, itemWords, logLine, QUEUE_ACTIONS, queueOrder, type QueueAction } from "@4core/core/moderation";
import { postedAgo } from "@4core/core/squad";
import { memberMessage } from "@4core/api";
import { router } from "expo-router";
import { ShieldAlert } from "lucide-react-native";
import { useState } from "react";
import { Alert, View } from "react-native";
import { useHeldPhoto, useIsAdmin, useLookUpShareLink, useModerate, useModerationLog, useModerationQueue, useTakeDownShareLink } from "@/data/moderation";
import { Button, Card, ChevronLeft, EmptyState, Header, IconButton, radius, Screen, SegmentedControl, space, Text, TextField, useColours, useToast } from "@/ui";
import { Image } from "expo-image";

const KINDS = ["message", "post", "comment", "group", "photo", "member", "share_link"];
const kindName = (kind: string) => (KINDS.includes(kind) ? t(`screens:settings.moderation.kinds.${kind}`) : kind);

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
    <Screen refreshing={refreshing} onRefresh={refresh} header={<Header title={t("screens:settings.moderation.moderation")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.moderation.back")} onPress={() => router.back()} />} />}>
      {!admin ? (
        <EmptyState title={t("screens:settings.moderation.adminsOnly")} body={t("screens:settings.moderation.thisIsForThe4core")} />
      ) : (
        <>
          <SegmentedControl options={[{ value: "open", label: items.length ? t("screens:settings.moderation.open", { items: items.length }) : t("screens:settings.moderation.open2") }, { value: "log", label: t("screens:settings.moderation.log") }]} value={tab} onChange={setTab} />
          {tab === "open" ? (
            <>
              {items.length ? items.map((x) => <Item key={`${x.source}-${x.id}`} x={x} />) : queue.isPending ? null : queue.isError ? (
                <EmptyState title={t("screens:settings.moderation.couldNotLoadTheQueue")} body={t("screens:settings.moderation.checkYourConnection")} action={{ label: t("screens:settings.moderation.tryAgain"), onPress: () => void queue.refetch() }} />
              ) : (
                <EmptyState title={t("screens:settings.moderation.nothingToReview")} body={t("screens:settings.moderation.heldAndReportedItemsShow")} />
              )}
              <TakeDown />
            </>
          ) : (
            (log.data ?? []).map((a) => (
              <Card key={a.id} style={{ padding: space.lg, gap: 2 }}>
                <Text variant="bodyStrong">{logLine(a)}</Text>
                <Text variant="caption" tone="muted">{[a.adminName ? t("screens:settings.moderation.by", { adminName: a.adminName }) : null, postedAgo(a.at, Date.now())].filter(Boolean).join(" · ")}</Text>
                {a.note ? <Text variant="caption">{a.note}</Text> : null}
              </Card>
            ))
          )}
        </>
      )}
    </Screen>
  );
}

/**
 * Takes a public share link down from the link in a Report this page email. The page is looked up first, so the admin
 * sees its picture, first name and title before anything is taken down.
 */
function TakeDown() {
  const c = useColours();
  const toast = useToast();
  const lookUp = useLookUpShareLink();
  const takeDown = useTakeDownShareLink();
  const [link, setLink] = useState("");
  const [found, setFound] = useState<Extract<ShareLinkLookUp, { ok: true }> | null>(null);
  const [missing, setMissing] = useState(false);
  const edit = (text: string) => {
    setLink(text);
    setFound(null);
    setMissing(false);
  };
  const find = () => {
    if (!link.trim()) return;
    lookUp.mutate(link.trim(), {
      onSuccess: (r) => {
        setFound(r.ok ? r : null);
        setMissing(!r.ok);
      },
      onError: (e) => toast(memberMessage(e), "error"),
    });
  };
  const confirmTitle = (f: Extract<ShareLinkLookUp, { ok: true }>) =>
    f.name && f.title
      ? t("screens:settings.moderation.takeDownConfirmTitleNamed", { name: f.name, title: f.title })
      : f.name
        ? t("screens:settings.moderation.takeDownConfirmTitleUntitled", { name: f.name })
        : f.title
          ? t("screens:settings.moderation.takeDownConfirmTitleNoName", { title: f.title })
          : t("screens:settings.moderation.takeDownConfirmTitle");
  const go = (f: Extract<ShareLinkLookUp, { ok: true }>) =>
    Alert.alert(confirmTitle(f), t("screens:settings.moderation.takeDownConfirmBody"), [
      { text: t("screens:settings.moderation.cancel"), style: "cancel" },
      {
        text: t("screens:settings.moderation.takeDownButton"),
        style: "destructive",
        onPress: () =>
          takeDown.mutate(f.id, {
            onSuccess: () => {
              edit("");
              toast(f.name ? t("screens:settings.moderation.takenDownNamed", { name: f.name }) : t("screens:settings.moderation.takenDown"));
            },
            onError: () => toast(t("screens:settings.moderation.takeDownFailed"), "error"),
          }),
      },
    ], { cancelable: true });
  return (
    <Card style={{ padding: space.lg, gap: space.md }}>
      <Text variant="bodyStrong">{t("screens:settings.moderation.takeDownTitle")}</Text>
      <TextField label={t("screens:settings.moderation.takeDownLabel")} hint={t("screens:settings.moderation.takeDownBody")} value={link} onChangeText={edit} autoCapitalize="none" autoCorrect={false} keyboardType="url" returnKeyType="search" onSubmitEditing={find} />
      {missing ? <Text tone="muted">{t("screens:settings.moderation.takeDownNotFound")}</Text> : null}
      {found ? (
        <View style={{ flexDirection: "row", gap: space.md, alignItems: "center" }}>
          <View style={{ width: 72, height: 128, borderRadius: radius.inner, overflow: "hidden", backgroundColor: c.surface2 }} accessible accessibilityRole="image" accessibilityLabel={t("screens:settings.moderation.takeDownPictureLabel")}>
            {found.imageUrl ? <Image source={{ uri: found.imageUrl }} style={{ width: 72, height: 128 }} contentFit="cover" /> : null}
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text variant="bodyStrong">{found.name ? t("screens:settings.moderation.takeDownFound", { name: found.name }) : t("screens:settings.moderation.takeDownFoundNoName")}</Text>
            {found.title ? <Text tone="muted">{found.title}</Text> : null}
          </View>
        </View>
      ) : null}
      {found ? (
        <Button label={t("screens:settings.moderation.takeDownButton")} variant="danger" waiting={takeDown.isPending} onPress={() => go(found)} />
      ) : (
        <Button label={t("screens:settings.moderation.takeDownFind")} variant="secondary" disabled={!link.trim()} waiting={lookUp.isPending} onPress={find} />
      )}
    </Card>
  );
}

function Item({ x }: { x: QueueItem }) {
  const c = useColours();
  const toast = useToast();
  const act = useModerate();
  const photo = useHeldPhoto(x.source === "held" && x.kind === "photo" && !x.urgent ? x.id : null);
  const run = (action: QueueAction) => {
    const spec = QUEUE_ACTIONS.find((q) => q.id === action)!;
    const go = () => act.mutate({ item: x, action }, { onSuccess: () => toast(logLine({ action, source: x.source, kind: x.kind, memberName: x.memberName })), onError: (e) => toast(memberMessage(e), "error") });
    if (!spec.confirm || (action !== "delete" && action !== "suspend")) return go();
    const ask = confirmAction(action, x);
    Alert.alert(ask.title, ask.body, [
      { text: t("screens:settings.moderation.cancel"), style: "cancel" },
      { text: ask.button, style: "destructive", onPress: go },
    ], { cancelable: true });
  };
  const text = itemWords(x.content);
  const canDelete = x.source === "report" && x.kind !== "member";
  return (
    <Card style={{ padding: space.lg, gap: space.md, borderWidth: x.urgent ? 2 : 0, borderColor: c.danger }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, flexWrap: "wrap" }}>
        {x.urgent ? <ShieldAlert size={18} color={c.danger} /> : null}
        <Text variant="label">{listParts([x.source === "held" ? t("screens:settings.moderation.held") : x.reports > 1 ? t("screens:settings.moderation.reports", { reports: x.reports }) : t("screens:settings.moderation.reported"), kindName(x.kind)])}</Text>
        {x.source === "held" && heldRepeatLabel(x.repeats) ? <Text variant="label" tone="danger">{heldRepeatLabel(x.repeats)}</Text> : null}
        <Text variant="caption" tone="muted">{postedAgo(x.at, Date.now())}</Text>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xs }}>
        {x.reasons.map((r) => (
          <View key={r} style={{ paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: c.surface2 }}>
            <Text variant="caption">{r}</Text>
          </View>
        ))}
        {x.support ? <View style={{ paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: c.accentSoft }}><Text variant="caption" tone="accent">{t("screens:settings.moderation.shownSupport")}</Text></View> : null}
      </View>
      {x.urgent ? (
        <Text tone="danger">{t("screens:settings.moderation.suspectedChildSexualAbuseMaterial")}</Text>
      ) : text ? (
        <Text selectable style={{ padding: space.md, borderRadius: radius.inner, backgroundColor: c.surface2 }}>{text}</Text>
      ) : null}
      {photo.data ? <Image source={{ uri: photo.data }} style={{ width: "100%", aspectRatio: 1, borderRadius: radius.inner }} contentFit="contain" accessibilityLabel={t("screens:settings.moderation.heldPhoto")} /> : null}
      <Text variant="caption" tone="muted">
        {listParts([
          x.memberName ? (x.memberUsername ? t("screens:settings.moderation.nameUsername", { name: x.memberName, username: x.memberUsername }) : x.memberName) : t("screens:settings.moderation.accountDeleted"),
          x.warnings ? t("screens:settings.moderation.warning", { count: x.warnings }) : null,
          x.suspendedUntil ? t("screens:settings.moderation.suspended") : null,
        ])}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {QUEUE_ACTIONS.filter((q) => q.id !== "delete" || canDelete).filter((q) => q.id === "dismiss" || x.memberId || q.id === "delete").map((q) => (
          <Button key={q.id} label={q.label} variant={q.tone} style={{ flexGrow: 1 }} disabled={act.isPending} onPress={() => run(q.id)} />
        ))}
      </View>
    </Card>
  );
}
