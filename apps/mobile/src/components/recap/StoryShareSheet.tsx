// Share one recap or Wrapped card: both sizes, dark or light, through the same share scene and share row as every
// other card. Only cards whose words may leave the phone get here.
import { t } from "@/lib/i18n";
import type { StoryShare } from "@4core/core/recap";
import { SHARE_SIZES, shareFileName, type ShareSize, type ShareStyle } from "@4core/core/share-cards";
import { useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { storyScene } from "@/components/share/scene";
import { ShareCardView } from "@/components/share/ShareCardView";
import { useCardExport } from "@/components/share/useCardExport";
import { radius, SegmentedControl, Sheet, space, useColours, useScheme } from "@/ui";

type Props = { share: StoryShare | null; id: string; onClose: () => void };

export function StoryShareSheet({ share, id, onClose }: Props) {
  return (
    <Sheet visible={share !== null} onClose={onClose} title={t("recap:screen.shareTitle")}>
      {share ? <Body share={share} id={id} /> : null}
    </Sheet>
  );
}

function Body({ share, id }: { share: StoryShare; id: string }) {
  const c = useColours();
  const window = useWindowDimensions();
  const scheme = useScheme();
  const [size, setSize] = useState<ShareSize>("story");
  const [style, setStyle] = useState<ShareStyle>(scheme === "light" ? "light" : "dark");
  const { buttons, picture } = useCardExport({ id: `story-${id}-${style}`, sceneAt: (at) => storyScene(share, { style, size: at }), size, style, fileName: shareFileName(`${share.eyebrow} ${share.date}`, "summary"), body: "male" });
  const frame = SHARE_SIZES[size];
  const height = Math.min(window.height * 0.42, (window.width - space.xxl * 4) * (frame.height / frame.width));
  const width = height * (frame.width / frame.height);
  return (
    <View style={{ gap: space.lg }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <View style={{ flexGrow: 1, flexBasis: 150 }}>
          <SegmentedControl role="choice" accessibilityLabel={t("screens:ui.access.shareSize")} options={[{ value: "story", label: SHARE_SIZES.story.label }, { value: "post", label: SHARE_SIZES.post.label }]} value={size} onChange={setSize} />
        </View>
        <View style={{ flexGrow: 1, flexBasis: 150 }}>
          <SegmentedControl role="choice" accessibilityLabel={t("screens:ui.access.shareStyle")} options={[{ value: "dark", label: t("screens:share.oneOnOne.dark") }, { value: "light", label: t("screens:share.oneOnOne.light") }]} value={style} onChange={setStyle} />
        </View>
      </View>
      <View style={{ alignSelf: "center", width, height, borderRadius: radius.inner, borderCurve: "continuous", overflow: "hidden", borderWidth: 1, borderColor: c.border }}>
        <ShareCardView scene={storyScene(share, { style, size })} width={width} body="male" name={`view-story-${id}`} label={`${share.eyebrow}: ${share.value}, ${share.title}. ${share.detail}`} />
      </View>
      {buttons}
      {picture}
    </View>
  );
}
