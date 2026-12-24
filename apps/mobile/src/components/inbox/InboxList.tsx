// The inbox as drawn: Today and Earlier, each row a message from the app (the push's own words, with when it came small
// and quiet beside the title, or under it at large text), a dot on what is new since the last look, then a link to the notification settings.
// Loading, failed and empty have their own states. Drawn from given rows, so the development preview shows made-up
// ones. Rules: packages/core/src/inbox.ts.
import { INBOX_DAYS, inboxRowLabel, inboxSections, inboxWhen, newRowIds, type InboxRow } from "@4core/core/inbox";
import { useMemo } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
import { t } from "@/lib/i18n";
import { Bone, EmptyState, ListGroup, ListRow, radius, space, Text, useColours } from "@/ui";

export type InboxListProps = {
  state: "ready" | "loading" | "failed";
  rows: readonly InboxRow[];
  /** The last look before this one: null if never. Rows newer than it are new. */
  seenBefore: number | null;
  /** Chats with unread messages, as Squad's badge counts them; null when not known. A chat read in Squad is not new. */
  unreadChats?: ReadonlySet<string> | null;
  now: number;
  timeZone: string;
  onOpen: (row: InboxRow) => void;
  onSettings: () => void;
  onRetry: () => void;
  /** What the inbox can hold for this member: Squad pushes, or only league results and notes from 4Core. */
  reach: "social" | "quiet";
};

const DOT = 8;
// The title's line height (bodyStrong), so the dot sits on the title's first line at any text size.
const TITLE_LINE = 22;

/** One message from the app: the title with its time, small and quiet, then the body. No chevron, no value column. */
function MessageRow({ row, isNew, when, onPress }: { row: InboxRow; isNew: boolean; when: string; onPress: () => void }) {
  const c = useColours();
  const { fontScale } = useWindowDimensions();
  const scale = Math.min(fontScale, 2);
  // At large text the time goes on its own line under the title, at the start, as ListRow does with its value.
  const stacked = fontScale >= 1.35;
  return (
    <Pressable
      onPress={onPress}
      accessible
      accessibilityRole="button"
      accessibilityLabel={inboxRowLabel(row, isNew, when)}
      accessibilityHint={t("inbox:row.opens")}
      style={({ pressed }) => [{ flexDirection: "row", gap: space.md, paddingStart: space.md, paddingEnd: space.lg, paddingVertical: space.md }, pressed && { backgroundColor: c.pressed }]}
    >
      <View style={{ width: DOT, height: DOT, marginTop: (TITLE_LINE * scale - DOT) / 2, borderRadius: radius.pill, backgroundColor: isNew ? c.accentMark : "transparent" }} />
      <View style={{ flex: 1, minWidth: 0, gap: space.xxs }}>
        {stacked ? (
          <>
            <Text variant="bodyStrong">{row.title}</Text>
            <Text variant="caption" tone="muted">{when}</Text>
          </>
        ) : (
          <View style={{ flexDirection: "row", alignItems: "baseline", columnGap: space.sm }}>
            <Text variant="bodyStrong" style={{ flexShrink: 1 }}>{row.title}</Text>
            <Text variant="caption" tone="muted" style={{ marginStart: "auto" }}>{when}</Text>
          </View>
        )}
        <Text>{row.body}</Text>
      </View>
    </Pressable>
  );
}

export function InboxList({ state, rows, seenBefore, unreadChats = null, now, timeZone, onOpen, onSettings, onRetry, reach }: InboxListProps) {
  const sections = useMemo(() => inboxSections(rows, now, timeZone), [rows, now, timeZone]);
  const fresh = useMemo(() => newRowIds(rows, seenBefore, unreadChats), [rows, seenBefore, unreadChats]);
  const c = useColours();

  if (state === "loading") {
    return (
      <View accessible accessibilityLabel={t("inbox:loading")} style={{ gap: space.sm }}>
        <Bone width={64} height={14} style={{ marginStart: space.xs }} />
        <View style={{ gap: space.lg, padding: space.lg, borderRadius: radius.card, overflow: "hidden", backgroundColor: c.surface }}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ gap: space.xs }}>
              <Bone width="45%" height={18} />
              <Bone width="80%" height={14} />
            </View>
          ))}
        </View>
      </View>
    );
  }

  if (state === "failed") {
    return <EmptyState title={t("inbox:error.title")} body={t("inbox:error.body")} action={{ label: t("inbox:error.retry"), onPress: onRetry }} />;
  }

  if (rows.length === 0) {
    return <EmptyState title={t("inbox:empty.title")} body={t(`inbox:reach.${reach}`)} action={{ label: t("inbox:settings"), onPress: onSettings }} />;
  }

  return (
    <>
      {seenBefore === null ? <Text tone="muted" style={{ paddingHorizontal: space.xs }}>{t(`inbox:reach.${reach}`)}</Text> : null}
      {sections.map((section) => (
        <ListGroup key={section.key} title={t(`inbox:sections.${section.key}`)}>
          {section.rows.map((row) => {
            const when = inboxWhen(row.at, now, timeZone);
            return <MessageRow key={row.id} row={row} isNew={fresh.has(row.id)} when={when} onPress={() => onOpen(row)} />;
          })}
        </ListGroup>
      ))}
      <ListGroup>
        <ListRow label={t("inbox:settings")} detail={t("inbox:settingsHint")} onPress={onSettings} />
      </ListGroup>
      <Text variant="caption" tone="muted" align="center">{t("inbox:footer", { count: INBOX_DAYS })}</Text>
    </>
  );
}
