// Development only: Collections (FEATURES.collections) in every state, to check light, dark and the largest text size
// with the flag off. Open fourcore://dev/collections?view=strip (the Fuel and Train strips), fuel (a food
// collection), train (a Train collection with its ready session), empty or loading. Add &id=<collection> for any one
// (home-dumbbells, legs-and-glutes, high-protein-snacks and so on), &age=16 for an under 18, &hint=1 for the first-use
// hint, &hidden=1 for Hide numbers, &live=1 for its ready session in progress and &training=1 for a training day's
// order. A collection draws as the real screen does: the native header with its title and a list under it. Made-up
// state only: a made-up member of the age given (30 if none), core's own food and exercise lists, and buttons that do
// nothing. It reads and writes no data, no cache and no account.
import { collectionPage, visibleCollections } from "@4core/core/collections";
import { Redirect, router, Stack, useLocalSearchParams } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CollectionStripView, CollectionView } from "@/components/collections/CollectionViews";
import { t } from "@/lib/i18n";
import { ChevronLeft, Header, IconButton, Screen, space, useColours } from "@/ui";

type PreviewView = "strip" | "fuel" | "train" | "empty" | "loading";
const VIEWS: PreviewView[] = ["strip", "fuel", "train", "empty", "loading"];
const nothing = () => undefined;
const ADULT = 30;

export default function CollectionsPreview() {
  const c = useColours();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ view?: string; id?: string; age?: string; hint?: string; hidden?: string; live?: string; training?: string }>();
  const view: PreviewView = VIEWS.find((v) => v === params.view) ?? "strip";
  const hidden = params.hidden === "1";
  const trainingToday = params.training === "1";
  const age = params.age && Number.isFinite(Number(params.age)) ? Number(params.age) : ADULT;
  const id = params.id ?? (view === "fuel" ? "high-protein-snacks" : view === "train" ? "no-equipment" : view === "empty" ? "not-a-collection" : null);
  const first = id ? collectionPage(id, { age, hidden, energy: "kcal" }) : null;
  const liveDayId = params.live === "1" && first?.state === "ready" && first.session?.kind === "session" ? first.session.dayId : null;
  const page = view === "loading" || !id ? null : collectionPage(id, { age, hidden, energy: "kcal", liveDayId });
  if (!__DEV__) return <Redirect href="/" />;
  if (view === "strip") {
    return (
      <Screen header={<Header title={t("collections:strip.title")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:app.profile.back")} onPress={() => router.back()} />} />}>
        <View style={{ gap: space.xxl }}>
          <CollectionStripView cards={visibleCollections({ area: "fuel", age, trainingToday, hidden })} onOpen={nothing} />
          <CollectionStripView cards={visibleCollections({ area: "train", age, trainingToday, hidden })} onOpen={nothing} />
        </View>
      </Screen>
    );
  }
  // The same header and scroll view as app/collections/[id].tsx.
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl + insets.bottom }}>
      <Stack.Screen options={{ headerShown: true, title: page?.state === "ready" ? page.title : "", headerBackButtonDisplayMode: "minimal", headerTintColor: c.text, headerStyle: { backgroundColor: c.bg }, headerTitleStyle: { color: c.text, fontFamily: "Saira_600SemiBold" }, headerShadowVisible: false }} />
      <CollectionView page={page} area={page?.state === "ready" ? page.area : view === "train" ? "train" : "fuel"} hint={params.hint === "1"} onDismissHint={nothing} onOpen={nothing} onEmptyAction={nothing} />
    </ScrollView>
  );
}
