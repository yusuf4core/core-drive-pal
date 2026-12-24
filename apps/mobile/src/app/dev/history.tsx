// Development only: Train > History before it has any rows, to check light, dark and large text. Open
// fourcore://dev/history?view=loading (the first read on its way), error (the first read failed, with Try again), slow
// (the 15 second wait ran out) or empty (the server said there are none). It draws the same parts Train draws (components/train/HistoryStates.tsx)
// from made-up state: it reads and writes no data, no cache and no account, so it leaves nothing behind
// (tests/dev-history-preview.test.ts).
import { t } from "@/lib/i18n";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { SectionLabel } from "@/components/fuel/SheetScreen";
import { HistoryCouldNotLoad, HistoryNoWorkouts, HistoryStatusRow } from "@/components/train/HistoryStates";
import { ChevronLeft, Header, IconButton, Screen, SegmentedControl, space, useColours } from "@/ui";

type PreviewView = "loading" | "error" | "slow" | "empty";
const nothing = () => undefined;

export default function HistoryPreview() {
  const c = useColours();
  const params = useLocalSearchParams<{ view?: PreviewView }>();
  const view: PreviewView = params.view === "loading" || params.view === "error" || params.view === "slow" ? params.view : "empty";
  if (!__DEV__) return <Redirect href="/" />;
  return (
    // A Back button, as the other previews have: this route opens over everything, with no header of its own.
    <Screen header={<Header title={t("screens:tabs.train.history")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:app.profile.back")} onPress={() => router.back()} />} />}>
      <View style={{ gap: space.lg }}>
        <SegmentedControl options={[{ value: "plan", label: t("screens:tabs.train.plan") }, { value: "history", label: t("screens:tabs.train.history") }]} value="history" onChange={nothing} />
        {view === "empty" ? (
          <HistoryNoWorkouts onViewPlan={nothing} />
        ) : view === "error" ? (
          <HistoryCouldNotLoad onRetry={nothing} />
        ) : view === "slow" ? (
          <HistoryCouldNotLoad reason="slow" onRetry={nothing} />
        ) : (
          <>
            <SectionLabel>{t("screens:tabs.train.pastWorkouts")}</SectionLabel>
            <HistoryStatusRow first state="loading" onRetry={nothing} />
          </>
        )}
      </View>
    </Screen>
  );
}
