// Development only: public share links with sample data, to check light, dark and the largest text size without an
// account. Open fourcore://dev/shared-links (the Shared links list), ?view=empty (no links yet) or ?view=row (the
// share row with Share link, on a league card). Nothing here is saved or shared: every button only shows a toast.
import type { SharedLink } from "@4core/api";
import type { LeagueShare, ShareSize, ShareStyle } from "@4core/core/share-cards";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { SheetScreen } from "@/components/fuel/SheetScreen";
import { leagueScene } from "@/components/share/scene";
import { ShareCardView } from "@/components/share/ShareCardView";
import { SharedLinksList } from "@/components/share/SharedLinksList";
import { ShareButtons, ShareLinkRow } from "@/components/share/ShareButtons";
import { t } from "@/lib/i18n";
import { ChevronLeft, Header, IconButton, radius, Screen, space, Text, useColours, useScheme, useToast } from "@/ui";

const day = 86_400_000;
const now = Date.now();
const league = (tier: LeagueShare["tier"], title: string): LeagueShare => ({ firstName: "Sam", date: null, eyebrow: "My league week", title, body: "Finished 3rd of 20.", tier });
const SAMPLE: Array<SharedLink & { league: LeagueShare }> = [
  { id: "a".repeat(22), url: "https://app.4corefuel.com/s/aaaa", imageUrl: "", kind: "league", card: "league", title: "Up to Gold", createdAt: new Date(now - day).toISOString(), league: league("Gold", "Up to Gold") },
  { id: "b".repeat(22), url: "https://app.4corefuel.com/s/bbbb", imageUrl: "", kind: "workout", card: "summary", title: "Upper body strength", createdAt: new Date(now - 4 * day).toISOString(), league: league("Platinum", "Upper body strength") },
  { id: "c".repeat(22), url: "https://app.4corefuel.com/s/cccc", imageUrl: "", kind: "league", card: "league", title: "Held Silver", createdAt: new Date(now - 12 * day).toISOString(), league: league("Silver", "Held Silver") },
];

export default function SharedLinksPreview() {
  const { view } = useLocalSearchParams<{ view?: string }>();
  if (!__DEV__) return <Redirect href="/" />;
  if (view === "row") return <RowPreview />;
  return <ListPreview empty={view === "empty"} />;
}

function ListPreview({ empty }: { empty: boolean }) {
  const c = useColours();
  const toast = useToast();
  const scheme = useScheme();
  const [links, setLinks] = useState(empty ? [] : SAMPLE);
  return (
    <Screen header={<Header title={t("links:list.title")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.privacy.back")} onPress={() => router.back()} />} />}>
      <Text tone="muted" style={{ paddingHorizontal: space.xs }}>{t("links:list.intro")}</Text>
      <SharedLinksList
        links={links}
        onShare={(l) => toast(l.title)}
        onDelete={(l) => setLinks((all) => all.filter((x) => x.id !== l.id))}
        picture={(l) => <ShareCardView scene={leagueScene(SAMPLE.find((x) => x.id === l.id)!.league, { style: scheme === "light" ? "light" : "dark", size: "story" })} width={45} body="male" name={`preview-${l.id}`} />}
      />
    </Screen>
  );
}

function RowPreview() {
  const c = useColours();
  const toast = useToast();
  const window = useWindowDimensions();
  const scheme = useScheme();
  const size: ShareSize = "story";
  const style: ShareStyle = scheme === "light" ? "light" : "dark";
  const words = SAMPLE[0]!.league;
  // The real sheet's buttons (useLinkCardExport) drawn from made-up state: a tap says which button, nothing more.
  const buttons = (
    <ShareButtons instagram={false} preparing={false} disabled={false} onInstagram={() => toast(t("screens:share.useCardExport.instagramStories"))} onSave={() => toast(t("screens:share.useCardExport.saveImage"))} onShare={() => toast(t("screens:share.useCardExport.share"))}>
      <ShareLinkRow making={false} disabled={false} onPress={() => toast(t("links:row.shareLink"))} />
    </ShareButtons>
  );
  const height = Math.min(window.height * 0.45, (window.width - space.xl * 4) * (1920 / 1080));
  const width = height * (1080 / 1920);
  return (
    <SheetScreen title={t("screens:share.league.shareLeague")} footer={buttons}>
      <View style={{ alignSelf: "center", width, height, borderRadius: radius.inner, overflow: "hidden", borderWidth: 1, borderColor: c.border }}>
        <ShareCardView scene={leagueScene(words, { style, size })} width={width} body="male" name="preview-row" />
      </View>
    </SheetScreen>
  );
}
