import { t } from "@/lib/i18n";
import { nextUpSession } from "@4core/core/next-up";
import { router, useIsFocused } from "expo-router";
import { tileColumns } from "@4core/core/display";
import { Pressable, useWindowDimensions, View } from "react-native";
import { CoreIcon } from "@/components/CoreIcon";
import { CORE_ORDER, CoreRings } from "@/components/CoreRings";
import { NextUpCard } from "@/components/NextUpCard";
import { useSyncConnectedAppsOnOpen } from "@/data/connections";
import { useTodayCores } from "@/data/fuel";
import { useActivePlan, useGameState, useProfile, useWeekWorkouts } from "@/data/queries";
import { Bone, Card, CountUp, PressableScale, radius, Screen, space, Text, type CoreKey } from "@/ui";
import { NextUpSkeleton } from "@/components/Skeletons";
import { GettingStartedCard } from "@/components/today/GettingStartedCard";
import { GreetingTitle } from "@/components/today/GreetingTitle";
import { BodyCard, CheckInCard } from "@/components/today/BodyCards";
import { MetricsRow } from "@/components/today/MetricsRow";
import { TodayBriefScreen } from "@/components/today/TodayBriefScreen";
import { FEATURES } from "@/lib/features";
import { useGettingStarted } from "@/data/getting-started";
import { usePlayFairOnToday } from "@/data/play-fair";
import { useWeekSetting } from "@/lib/prefs";
import { locale } from "@4core/core/i18n";
import { usePullRefresh } from "@/lib/pull-refresh";

function todayLabel(now = new Date()) {
  return now.toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" });
}

export default function TodayScreen() {
  // The coach's daily brief is a proposal behind a flag. Off: Today below, as it was.
  return FEATURES.todayBrief ? <TodayBriefScreen /> : <ClassicTodayScreen />;
}

function ClassicTodayScreen() {
  const profile = useProfile();
  // Worked out from today's logs, so the Cores move the moment food, water or sleep is logged.
  const today = useTodayCores();
  useSyncConnectedAppsOnOpen();
  const focused = useIsFocused();
  const { fontScale } = useWindowDimensions();
  const game = useGameState();
  const plan = useActivePlan();
  const workouts = useWeekWorkouts();
  const weekSetting = useWeekSetting();
  const setup = useGettingStarted();
  // Play fair: on the second or later day of use, after 2 logged sessions, once per account.
  usePlayFairOnToday(focused);

  const cores = today.cores;
  const values: Record<CoreKey, number> = {
    energy: cores?.energy ?? 0,
    performance: cores?.performance ?? 0,
    hydration: cores?.hydration ?? 0,
    recovery: cores?.recovery ?? 0,
  };
  // The tiles' words: Hydration as Fuel's water card writes it (waterPercent in core). The rings keep the cores' progress.
  const shown: Record<CoreKey, number> = { ...values, hydration: cores?.hydrationShown ?? 0 };
  const empty = !today.loading && values.energy + values.performance + values.hydration + values.recovery === 0;
  const next = plan.data ? nextUpSession(plan.data.programme, workouts.data ?? [], new Date(), plan.data.plan.created_at, weekSetting) : null;

  // Pull to refresh: the spinner, its time limit and the one message if it fails (lib/pull-refresh.ts).
  const { refreshing, refresh } = usePullRefresh(() => [today.refetch(), game.refetch(), plan.refetch(), workouts.refetch(), profile.refetch()], () => t("errors:tabs.today.couldNotRefreshCheckYour"));

  // At accessibility text sizes the tiles go one to a row, so no label is cut off. Screen keeps the button's lane clear.
  const columns = tileColumns(fontScale);
  return (
    <Screen nativeHeader logButton refreshing={refreshing} onRefresh={refresh}>
      <GreetingTitle firstName={profile.data?.first_name} />
      <Text variant="label" tone="muted" style={{ marginTop: -space.sm }}>{todayLabel()}</Text>
      <Card style={{ alignItems: "stretch", gap: space.xl, borderRadius: radius.hero }}>
        <Text variant="heading">{t("screens:tabs.today.your4Cores")}</Text>
        <CoreRings values={values} settled={!today.loading && focused} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: space.md }}>
          {CORE_ORDER.map(({ key, name }) => (
            <PressableScale
              key={key}
              onPress={() => router.push({ pathname: "/core/[id]", params: { id: key } })}
              accessibilityRole="button"
              accessibilityLabel={t("screens:tabs.today.percent", { name, value: Math.round(shown[key]) })}
              accessibilityHint={t("screens:tabs.today.showsWhatFillsIt")}
              style={{ width: columns === 1 ? "100%" : "50%", flexDirection: "row", alignItems: "center", gap: space.sm, paddingVertical: space.xs }}
            >
              <CoreIcon core={key} size={30} />
              <View style={{ flex: 1, minWidth: 0 }}>
                {today.loading ? <Bone width={52} height={22} style={{ marginVertical: 2 }} /> : <CountUp value={shown[key]} format="percent" style={{ fontSize: 20, lineHeight: 26 }} />}
                <Text variant="caption" tone="muted" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{name}</Text>
              </View>
            </PressableScale>
          ))}
        </View>
        {empty ? <Text variant="caption" tone="muted">{t("screens:tabs.today.logFoodWaterOrA")}</Text> : null}
      </Card>
      {setup?.show ? <GettingStartedCard view={setup} /> : null}
      <CheckInCard />
      {plan.isPending ? <NextUpSkeleton /> : <NextUpCard next={next} planName={plan.data?.plan.name ?? null} />}
      <BodyCard />
      <MetricsRow />
    </Screen>
  );
}
