// Share a 1v1 result: how it ended and the two counts. Never the friend's name.
import { t } from "@/lib/i18n";
import { ageOn } from "@4core/core/game-replay";
import { oneOnOneShare, SHARE_SIZES, shareFileName, type ShareSize, type ShareStyle } from "@4core/core/share-cards";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { oneOnOneScene } from "@/components/share/scene";
import { ShareCardView } from "@/components/share/ShareCardView";
import { useCardExport } from "@/components/share/useCardExport";
import { useOneOnOnes } from "@/data/one-on-ones";
import { useProfile } from "@/data/queries";
import { EmptyState, radius, SegmentedControl, space, useColours, useScheme } from "@/ui";

export default function ShareOneOnOne() {
  const c = useColours();
  const window = useWindowDimensions();
  const scheme = useScheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const list = useOneOnOnes();
  const profile = useProfile().data;
  const [size, setSize] = useState<ShareSize>("story");
  const [style, setStyle] = useState<ShareStyle>(scheme === "light" ? "light" : "dark");
  const x = list.data?.find((d) => d.id === id && d.status === "settled" && d.outcome);
  const words = x?.outcome ? oneOnOneShare({ metric: x.metric, outcome: x.outcome, myScore: x.myScore, theirScore: x.theirScore, endsOn: x.endsOn }, { firstName: profile?.first_name, age: ageOn(profile?.date_of_birth, Date.now()) }) : null;
  const { buttons, picture } = useCardExport(
    words && { id: `one-on-one-${id}-${style}`, sceneAt: (at) => oneOnOneScene(words, { style, size: at }), size, style, fileName: shareFileName(words.title, "summary"), body: "male" },
  );
  if (!words) return <SheetScreen title={t("screens:share.oneOnOne.share1v1")}>{list.isPending ? null : <EmptyState title={t("screens:share.oneOnOne.noResultToShare")} body={t("screens:share.oneOnOne.resultsShowHereForA")} />}</SheetScreen>;
  const frame = SHARE_SIZES[size];
  const height = Math.min(window.height * 0.52, (window.width - space.xl * 4) * (frame.height / frame.width));
  const width = height * (frame.width / frame.height);
  return (
    <SheetScreen title={t("screens:share.oneOnOne.share1v1")} footer={buttons}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <View style={{ flexGrow: 1, flexBasis: 150 }}>
          <SegmentedControl role="choice" accessibilityLabel={t("screens:ui.access.shareSize")} options={[{ value: "story", label: SHARE_SIZES.story.label }, { value: "post", label: SHARE_SIZES.post.label }]} value={size} onChange={setSize} />
        </View>
        <View style={{ flexGrow: 1, flexBasis: 150 }}>
          <SegmentedControl role="choice" accessibilityLabel={t("screens:ui.access.shareStyle")} options={[{ value: "dark", label: t("screens:share.oneOnOne.dark") }, { value: "light", label: t("screens:share.oneOnOne.light") }]} value={style} onChange={setStyle} />
        </View>
      </View>
      <View style={{ alignSelf: "center", width, height, borderRadius: radius.inner, overflow: "hidden", borderWidth: 1, borderColor: c.border }}>
        <ShareCardView scene={oneOnOneScene(words, { style, size })} width={width} body="male" name="view-one-on-one" label={t("screens:share.oneOnOne.meThem", { title: words.title, mine: words.mine, theirs: words.theirs, body: words.body })} />
      </View>
      {picture}
    </SheetScreen>
  );
}
