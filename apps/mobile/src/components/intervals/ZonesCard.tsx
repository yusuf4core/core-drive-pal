// Time in each heart rate zone, for a session that has heart rate data: plain names, one line of what each feels
// like, describing and never judging. With no data it draws nothing at all (zoneRows is null). Shown only on the
// member's own screens; Strava data never leaves them. It says the zones come from age only when 4Core worked them
// out that way (fromAge): zones stored with a past workout came from whatever wrote them.
import { t } from "@/lib/i18n";
import type { ZoneRow } from "@4core/core/intervals";
import { View } from "react-native";
import { Card, radius, space, Text, useColours } from "@/ui";

export function ZonesCard({ rows, fromAge = false }: { rows: ZoneRow[]; fromAge?: boolean }) {
  const c = useColours();
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ gap: space.xxs }}>
        <Text variant="subheading">{t("intervals:zones.title")}</Text>
        <Text variant="caption" tone="muted">{fromAge ? t("intervals:zones.introAge") : t("intervals:zones.intro")}</Text>
      </View>
      {rows.map((r) => (
        <View key={r.zone} accessible accessibilityLabel={t("intervals:zones.rowLabel", { zone: r.zone, name: r.name, count: r.minutes, line: r.line })} style={{ gap: space.xs }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: space.sm, flexWrap: "wrap" }}>
            <Text variant="bodyStrong" style={{ flex: 1, minWidth: 120 }}>{t("intervals:zones.zone", { zone: r.zone, name: r.name })}</Text>
            <Text variant="data">{t("intervals:zones.minutes", { count: r.minutes })}</Text>
          </View>
          <View style={{ height: 8, borderRadius: radius.pill, backgroundColor: c.track, overflow: "hidden" }}>
            <View style={{ width: `${Math.max(4, Math.round(r.share * 100))}%`, height: "100%", borderRadius: radius.pill, backgroundColor: c.accentMark, opacity: 0.4 + r.zone * 0.12 }} />
          </View>
          <Text variant="caption" tone="muted">{r.line}</Text>
        </View>
      ))}
    </Card>
  );
}
