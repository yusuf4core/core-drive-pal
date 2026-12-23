// Development only: Collections (FEATURES.collections) in every state, to check light, dark and the largest text size
// with the flag off. Open fourcore://dev/collections?view=strip (the Fuel and Train strips), fuel (a food
// collection), train (a Train collection with its ready session), empty or loading; add &hint=1 for the first-use hint,
// &hidden=1 for Hide numbers and &training=1 for a training day's order. Made-up state only: a made-up adult, core's
// own food and exercise lists, and buttons that do nothing. It reads and writes no data, no cache and no account.
import { collectionPage, visibleCollections } from "@4core/core/collections";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { CollectionStripView, CollectionView } from "@/components/collections/CollectionViews";
import { t } from "@/lib/i18n";
import { ChevronLeft, Header, IconButton, Screen, space, useColours } from "@/ui";

type PreviewView = "strip" | "fuel" | "train" | "empty" | "loading";
const VIEWS: PreviewView[] = ["strip", "fuel", "train", "empty", "loading"];
const nothing = () => undefined;
const AGE = 30;

export default function CollectionsPreview() {
  const c = useColours();
  const params = useLocalSearchParams<{ view?: string; hint?: string; hidden?: string; training?: string }>();
  const view: PreviewView = VIEWS.find((v) => v === params.view) ?? "strip";
  const hidden = params.hidden === "1";
  const trainingToday = params.training === "1";
  const ctx = { age: AGE, hidden, energy: "kcal" as const };
  const page = view === "fuel" ? collectionPage("high-protein-snacks", ctx) : view === "train" ? collectionPage("no-equipment", ctx) : view === "empty" ? collectionPage("not-a-collection", ctx) : null;
  const title = page?.state === "ready" ? page.title : t("collections:strip.title");
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <Screen header={<Header title={title} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:app.profile.back")} onPress={() => router.back()} />} />}>
      {view === "strip" ? (
        <View style={{ gap: space.xxl }}>
          <CollectionStripView cards={visibleCollections({ area: "fuel", age: AGE, trainingToday, hidden })} onOpen={nothing} />
          <CollectionStripView cards={visibleCollections({ area: "train", age: AGE, trainingToday, hidden })} onOpen={nothing} />
        </View>
      ) : (
        <CollectionView page={page} area={view === "train" ? "train" : "fuel"} hint={params.hint === "1"} onDismissHint={nothing} onOpen={nothing} onEmptyAction={nothing} />
      )}
    </Screen>
  );
}
