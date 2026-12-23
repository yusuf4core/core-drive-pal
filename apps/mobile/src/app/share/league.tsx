// Share last week's league: the badge and what happened.
import { t } from "@/lib/i18n";
import { ageOn } from "@4core/core/game-replay";
import { freshResult } from "@4core/core/league-week";
import { linkPictureName, offersPublicLink } from "@4core/core/share-links";
import { leagueShare, SHARE_SIZES, shareFileName, type ShareSize, type ShareStyle } from "@4core/core/share-cards";
import { useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { leagueScene } from "@/components/share/scene";
import { ShareCardView } from "@/components/share/ShareCardView";
import { useLinkCardExport } from "@/components/share/useShareLink";
import { useProfile } from "@/data/queries";
import { useLastLeague } from "@/data/squad";
import { EmptyState, radius, SegmentedControl, space, useColours, useScheme } from "@/ui";
import { leagueTierName } from "@4core/core/game";

export default function ShareLeague() {
  const c = useColours();
  const window = useWindowDimensions();
  const scheme = useScheme();
  const last = useLastLeague();
  const profile = useProfile().data;
  const [size, setSize] = useState<ShareSize>("story");
  const [style, setStyle] = useState<ShareStyle>(scheme === "light" ? "light" : "dark");
  const result = freshResult(last.data, Date.now());
  const words = result ? leagueShare(result, { firstName: profile?.first_name, age: ageOn(profile?.date_of_birth, Date.now()) }) : null;
  const linkable = offersPublicLink({ age: ageOn(profile?.date_of_birth, Date.now()), kind: "league", card: "league" });
  const { buttons, picture } = useLinkCardExport(
    words && {
      id: `league-${words.tier}-${style}`,
      sceneAt: (at) => leagueScene(words, { style, size: at }),
      // A link's picture has a name only if the word filter passes it.
      linkSceneAt: (at) => leagueScene({ ...words, firstName: linkPictureName(words.firstName) }, { style, size: at }),
      size,
      style,
      fileName: shareFileName(t("screens:share.league.league", { tier: leagueTierName(words.tier) }), "summary"),
      body: "male",
      link: linkable ? { kind: "league", card: "league", workoutId: null, title: words.title, stats: [] } : null,
    },
  );
  if (!words) return <SheetScreen title={t("screens:share.league.shareLeague")}>{last.isPending ? null : <EmptyState title={t("screens:share.league.noResultToShare")} body={t("screens:share.league.yourNextOneIsOn")} />}</SheetScreen>;
  const frame = SHARE_SIZES[size];
  const height = Math.min(window.height * 0.52, (window.width - space.xl * 4) * (frame.height / frame.width));
  const width = height * (frame.width / frame.height);
  return (
    <SheetScreen title={t("screens:share.league.shareLeague")} footer={buttons}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <View style={{ flexGrow: 1, flexBasis: 150 }}>
          <SegmentedControl role="choice" accessibilityLabel={t("screens:ui.access.shareSize")} options={[{ value: "story", label: SHARE_SIZES.story.label }, { value: "post", label: SHARE_SIZES.post.label }]} value={size} onChange={setSize} />
        </View>
        <View style={{ flexGrow: 1, flexBasis: 150 }}>
          <SegmentedControl role="choice" accessibilityLabel={t("screens:ui.access.shareStyle")} options={[{ value: "dark", label: t("screens:share.league.dark") }, { value: "light", label: t("screens:share.league.light") }]} value={style} onChange={setStyle} />
        </View>
      </View>
      <View style={{ alignSelf: "center", width, height, borderRadius: radius.inner, overflow: "hidden", borderWidth: 1, borderColor: c.border }}>
        <ShareCardView scene={leagueScene(words, { style, size })} width={width} body="male" name="view-league" label={`${words.title}. ${words.body}`} />
      </View>
      {picture}
    </SheetScreen>
  );
}
