// The inbox as drawn: Today and Earlier, each row the push's own words with when it came, a dot on what is new since
// the last look, then a link to the notification settings. Loading, failed and empty have their own states. Drawn
// from given rows, so the development preview shows made-up ones. Rules: packages/core/src/inbox.ts.
import { INBOX_DAYS, INBOX_LIMIT, inboxRowLabel, inboxSections, inboxWhen, newRowIds, type InboxRow } from "@4core/core/inbox";
import { useMemo } from "react";
import { View } from "react-native";
import { t } from "@/lib/i18n";
import { Bone, EmptyState, ListGroup, ListRow, radius, space, Text, useColours } from "@/ui";

export type InboxListProps = {
  state: "ready" | "loading" | "failed";
  rows: readonly InboxRow[];
  /** The last look before this one: null if never. Rows newer than it are new. */
  seenBefore: number | null;
  now: number;
  timeZone: string;
  onOpen: (row: InboxRow) => void;
  onSettings: () => void;
  onRetry: () => void;
};

function NewDot({ on }: { on: boolean }) {
  const c = useColours();
  return <View style={{ width: 8, height: 8, borderRadius: radius.pill, backgroundColor: on ? c.accentMark : "transparent" }} />;
}

export function InboxList({ state, rows, seenBefore, now, timeZone, onOpen, onSettings, onRetry }: InboxListProps) {
  const sections = useMemo(() => inboxSections(rows, now, timeZone), [rows, now, timeZone]);
  const fresh = useMemo(() => newRowIds(rows, seenBefore), [rows, seenBefore]);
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
    return <EmptyState title={t("inbox:empty.title")} body={t("inbox:empty.body")} action={{ label: t("inbox:settings"), onPress: onSettings }} />;
  }

  return (
    <>
      {seenBefore === null ? <Text tone="muted" style={{ paddingHorizontal: space.xs }}>{t("inbox:hint")}</Text> : null}
      {sections.map((section) => (
        <ListGroup key={section.key} title={t(`inbox:sections.${section.key}`)}>
          {section.rows.map((row) => {
            const when = inboxWhen(row.at, now, timeZone);
            const isNew = fresh.has(row.id);
            return (
              <ListRow
                key={row.id}
                icon={<NewDot on={isNew} />}
                label={row.title}
                detail={row.body}
                value={when}
                onPress={() => onOpen(row)}
                accessibilityLabel={inboxRowLabel(row, isNew, when)}
                accessibilityHint={t("inbox:row.opens")}
              />
            );
          })}
        </ListGroup>
      ))}
      <ListGroup>
        <ListRow label={t("inbox:settings")} detail={t("inbox:settingsHint")} onPress={onSettings} />
      </ListGroup>
      <Text variant="caption" tone="muted" align="center">{t("inbox:footer", { count: INBOX_DAYS, limit: INBOX_LIMIT })}</Text>
    </>
  );
}
