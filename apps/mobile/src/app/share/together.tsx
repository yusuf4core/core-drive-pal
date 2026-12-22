// Share a training-together session: what it was, and each person's activity, time and distance. Only the member is
// named. No routes, and nothing from Strava.
import { t } from "@/lib/i18n";
import { ageOn } from "@4core/core/game-replay";
import { SHARE_SIZES, shareFileName, togetherShare, type ShareSize, type ShareStyle } from "@4core/core/share-cards";
import { localDateKey } from "@4core/core/data";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { togetherScene } from "@/components/share/scene";
import { ShareCardView } from "@/components/share/ShareCardView";
import { useCardExport } from "@/components/share/useCardExport";
import { summaryRows } from "@/components/together/rows";
import { useProfile } from "@/data/queries";
import { useTogetherMembers } from "@/data/together";
import { useUnits } from "@/lib/prefs";
import { EmptyState, radius, SegmentedControl, space, useColours, useScheme } from "@/ui";

export default function ShareTogether() {
  const c = useColours();
  const window = useWindowDimensions();
  const scheme = useScheme();
  const unit = useUnits().distance;
  const { id } = useLocalSearchParams<{ id: string }>();
  const members = useTogetherMembers(id);
  const profile = useProfile().data;
  const [size, setSize] = useState<ShareSize>("story");
  const [style, setStyle] = useState<ShareStyle>(scheme === "light" ? "light" : "dark");
  const rows = summaryRows(members.data ?? []);
  const words = rows.length ? togetherShare({ rows, date: localDateKey(new Date()), unit }, { firstName: profile?.first_name, age: ageOn(profile?.date_of_birth, Date.now()) }) : null;
  const { buttons, picture } = useCardExport(
    words && { id: `together-${id}-${style}`, sceneAt: (at) => togetherScene(words, { style, size: at }), size, style, fileName: shareFileName(words.title, "summary"), body: "male" },
  );
  if (!words) return <SheetScreen title={t("screens:share.together.shareSession")}>{members.isPending ? null : <EmptyState title={t("screens:share.together.nothingToShareYet")} body={t("screens:share.together.finishYourWorkoutFirst")} />}</SheetScreen>;
  const frame = SHARE_SIZES[size];
  const height = Math.min(window.height * 0.52, (window.width - space.xl * 4) * (frame.height / frame.width));
  const width = height * (frame.width / frame.height);
  return (
    <SheetScreen title={t("screens:share.together.shareSession")} footer={buttons}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <View style={{ flexGrow: 1, flexBasis: 150 }}>
          <SegmentedControl role="choice" accessibilityLabel={t("screens:ui.access.shareSize")} options={[{ value: "story", label: SHARE_SIZES.story.label }, { value: "post", label: SHARE_SIZES.post.label }]} value={size} onChange={setSize} />
        </View>
        <View style={{ flexGrow: 1, flexBasis: 150 }}>
          <SegmentedControl role="choice" accessibilityLabel={t("screens:ui.access.shareStyle")} options={[{ value: "dark", label: t("screens:share.together.dark") }, { value: "light", label: t("screens:share.together.light") }]} value={style} onChange={setStyle} />
        </View>
      </View>
      <View style={{ alignSelf: "center", width, height, borderRadius: radius.inner, overflow: "hidden", borderWidth: 1, borderColor: c.border }}>
        <ShareCardView scene={togetherScene(words, { style, size })} width={width} body="male" name="view-together" label={`${words.title}. ${words.rows.map((r) => `${r.who}, ${r.activity}, ${r.value}`).join(". ")}. ${words.body}`} />
      </View>
      {picture}
    </SheetScreen>
  );
}
