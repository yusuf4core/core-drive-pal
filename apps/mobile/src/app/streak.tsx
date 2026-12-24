import { t } from "@/lib/i18n";
import { effectiveStreakDate, streakSummary } from "@4core/core/game";
import { Flame, Snowflake } from "lucide-react-native";
import { View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { Bar } from "@/components/fuel/Visuals";
import { HowLink } from "@/components/HowLink";
import { useGameState } from "@/data/queries";
import { Card, space, Text, useColours } from "@/ui";
import { spokenLine } from "@4core/core/spoken-text";

/** The streak: today’s status, the best run, the next milestone and freezes. */
export default function StreakSheet() {
  const c = useColours();
  const game = useGameState();
  const g = game.data;
  const s = streakSummary({
    streakDays: g?.streak_days ?? 0,
    bestStreak: g?.best_streak ?? 0,
    freezes: g?.freezes ?? 0,
    securedOn: g?.streak_last_secured_on ?? null,
    today: effectiveStreakDate(),
  });
  const active = s.days > 0;
  return (
    <SheetScreen title={t("screens:app.streak.streak")} subtitle={s.best}>
      <View style={{ alignItems: "center", gap: space.sm, paddingVertical: space.md }} accessible accessibilityLabel={spokenLine(s.title, s.status)}>
        <Flame size={56} color={active ? c.core.energy : c.textMuted} fill={active ? c.core.energy : "transparent"} />
        <Text variant="display">{s.days}</Text>
        <Text variant="heading">{s.title}</Text>
        <Text tone={s.securedToday ? "accent" : "muted"} style={{ textAlign: "center" }}>{s.status}</Text>
      </View>
      {s.next ? (
        <Card style={{ gap: space.sm }}>
          <Text variant="label">{t("screens:app.streak.next", { title: s.next.title })}</Text>
          <Bar pct={s.next.pct} colour={c.core.energy} />
          <Text variant="caption" tone="muted">{s.next.line}</Text>
        </Card>
      ) : null}
      <Card style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <Snowflake size={22} color={c.core.hydration} />
        <Text variant="body" style={{ flex: 1 }}>{s.freezes}</Text>
      </Card>
      <HowLink topic="streak" />
    </SheetScreen>
  );
}
