// Badges, from Profile > Progress: every badge, earned ones in colour with how many times (“× 5”), locked ones greyed
// with how to earn them. The list and every word come from packages/core (badge-list.ts).
import { t } from "@/lib/i18n";
import { badgeProgress, type BadgeRow } from "@4core/core/badge-list";
import type { BadgeFamily } from "@4core/core/game";
import { router } from "expo-router";
import { Compass, Dumbbell, Flame, Lock, Salad, Users } from "lucide-react-native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { blankArt, medalArt, type Medal } from "@/components/league/art";
import { Badge } from "@/components/league/LeagueBadge";
import { useBadgeSections } from "@/data/badges";
import { Card, ChevronLeft, fixed, Header, IconButton, radius, Screen, space, Text, useColours } from "@/ui";

const MEDAL: Record<BadgeFamily, Exclude<Medal, "level">> = { Consistency: "streak", Strength: "strength", Fuel: "fuel", Explorer: "explorer", Social: "social" };
const ICON: Record<BadgeFamily, typeof Flame> = { Consistency: Flame, Strength: Dumbbell, Fuel: Salad, Explorer: Compass, Social: Users };
const SIZE = 48;

export default function BadgesScreen() {
  const c = useColours();
  const sections = useBadgeSections();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await sections.refetch();
    setRefreshing(false);
  };
  const list = sections.data ?? [];
  const progress = badgeProgress(list);
  return (
    <Screen
      refreshing={refreshing}
      onRefresh={refresh}
      header={<Header title={t("game:badgeList.title")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.appearance.back")} onPress={() => router.back()} />} />}
    >
      {sections.isError ? <Text tone="danger">{t("game:badgeList.error")}</Text> : null}
      {sections.data ? (
        <>
          <Text variant="label" tone="muted">{progress.line}</Text>
          {progress.earned === 0 ? <Text tone="muted">{t("game:badgeList.empty")}</Text> : null}
          {list.map((s) => (
            <View key={s.family} style={{ gap: space.sm }}>
              <Text variant="subheading" accessibilityRole="header">{s.title}</Text>
              <Card style={{ gap: 0, paddingVertical: space.sm, paddingHorizontal: space.lg }}>
                {s.rows.map((r, i) => (
                  <BadgeListRow key={r.id} row={r} first={i === 0} />
                ))}
              </Card>
            </View>
          ))}
        </>
      ) : null}
    </Screen>
  );
}

function BadgeListRow({ row, first }: { row: BadgeRow; first: boolean }) {
  const c = useColours();
  const Icon = ICON[row.family];
  return (
    <View
      accessible
      accessibilityLabel={row.accessibilityLabel}
      style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md, borderTopWidth: first ? 0 : StyleSheet.hairlineWidth, borderTopColor: c.border }}
    >
      <View style={{ width: SIZE, height: SIZE, alignItems: "center", justifyContent: "center", opacity: row.earned ? 1 : 0.5 }}>
        <View style={StyleSheet.absoluteFill}>
          <Badge art={row.earned ? medalArt(MEDAL[row.family]) : blankArt()} size={SIZE} name={row.earned ? row.family : "locked"} />
        </View>
        {row.earned ? <Icon size={SIZE * 0.36} strokeWidth={2} color={fixed.white} /> : <Lock size={SIZE * 0.32} strokeWidth={2} color={c.textMuted} />}
      </View>
      <View style={{ flex: 1, minWidth: 0, opacity: row.earned ? 1 : 0.6 }}>
        <Text variant="bodyStrong" tone={row.earned ? "default" : "muted"}>{row.name}</Text>
        <Text variant="caption" tone="muted">{row.how}</Text>
      </View>
      {row.countLabel ? (
        <View style={{ minWidth: 40, paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: c.surface2, alignItems: "center" }}>
          <Text variant="label">{row.countLabel}</Text>
        </View>
      ) : null}
    </View>
  );
}
