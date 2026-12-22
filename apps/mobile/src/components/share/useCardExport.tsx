// Makes the picture of a share card and hands it on. The card is drawn a second time off screen, at the size that comes
// out at exactly its pixels, and saved once its logo and photo have loaded.
import { t } from "@/lib/i18n";
import { SHARE_SIZES, type ShareSize, type ShareStyle } from "@4core/core/share-cards";
import { confirmLinkWords, SHARE_LINK_REFUSALS, type ShareLinkInput } from "@4core/core/share-links";
import { Download, Link2, Share2 } from "lucide-react-native";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Alert, Linking, PixelRatio, useWindowDimensions, View } from "react-native";
import { useRouter } from "expo-router";
import type Svg from "react-native-svg";
import { haptic } from "@/lib/haptics";
import { cardJpegBase64, canShareToInstagram, openShareSheet, pointsFor, renderPng, saveToPhotos, shareToInstagram } from "@/lib/share-image";
import { publicShareLinksOn } from "@/lib/features";
import { shareAddress } from "@/lib/share-address";
import { deletedShareLinks, useMakeShareLink } from "@/data/share-links";
import { useSettings } from "@/data/settings";
import { Button, space, Text, useColours, useToast } from "@/ui";
import { ShareCardView, imagesIn } from "./ShareCardView";
import type { Scene } from "./scene";
import { track } from "@/lib/analytics";

type Card = {
  /** What is drawn: changes with anything that changes the picture, but not its size. */
  id: string;
  sceneAt: (size: ShareSize) => Scene;
  /** The picture a public link gets, when it differs from the one on show: drawn without a route (forLink). */
  linkSceneAt?: (size: ShareSize) => Scene;
  size: ShareSize;
  style: ShareStyle;
  fileName: string;
  body: "male" | "female";
  photo?: string | null;
  sticker?: boolean;
  /** Nothing to share yet, such as a photo card with no photo. */
  disabled?: boolean;
  /**
   * What a public link for this card carries, when the member may make one (offersPublicLink in core: 18+, a card
   * that may have a link, never Strava). Null or left out: no Share link, the picture only.
   */
  link?: ShareLinkInput | null;
};

/** `buttons` go at the foot of the sheet; `picture` goes anywhere in it and is never seen. */
export function useCardExport(card: Card | null): { buttons: ReactNode; picture: ReactNode } {
  const c = useColours();
  const { fontScale } = useWindowDimensions();
  const toast = useToast();
  const [busy, setBusy] = useState<"save" | "share" | "instagram" | "link" | null>(null);
  const makeLink = useMakeShareLink();
  const router = useRouter();
  // The friend-request line only while the page will carry the invite (they can be found). Unknown: say it.
  const findable = useSettings().data?.findable !== false;
  /** Links already made on this screen, by card and size, so a second tap shares the same link. */
  const made = useRef(new Map<string, string>());
  const [instagram, setInstagram] = useState(false);
  const svg = useRef<Svg>(null);
  /** The name of the picture that svg holds. */
  const drawn = useRef("");
  useEffect(() => {
    void track("share_opened");
  }, []);
  const loaded = useRef(new Set<string>());
  /** The pictures (logo, photo) of each drawing that have loaded, to know when a card can be saved. */
  const [ready, setReady] = useState("");
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    void canShareToInstagram().then(setInstagram);
  }, []);

  // A link's picture is drawn on its own, under its own name, so it is never mistaken for the one on show.
  const forLink = busy === "link" && card?.linkSceneAt !== undefined;
  const nameAt = (at: ShareSize, link = forLink) => `export-${card?.id ?? ""}-${at}${link ? "-link" : ""}`;
  // A Story fills the screen, so Instagram always gets that size, whichever one is on show.
  const size = busy === "instagram" ? "story" : (card?.size ?? "story");
  const linkKey = `${card?.id ?? ""}-${card?.size ?? ""}`;
  const name = nameAt(size);
  // Most cards are drawn at once. Only one that takes a moment shows as preparing, so a swipe never flickers, and
  // never for longer than makePng would wait.
  useEffect(() => {
    setSlow(false);
    if (ready === name) return;
    const on = setTimeout(() => setSlow(true), 250);
    const off = setTimeout(() => setSlow(false), 4000);
    return () => {
      clearTimeout(on);
      clearTimeout(off);
    };
  }, [ready, name]);

  if (!card) return { buttons: null, picture: null };
  const disabled = card.disabled === true;
  const photo = card.photo ?? null;
  // The card is still being drawn, or its picture is being made: the buttons say so rather than fading.
  const preparing = !disabled && (busy !== null || slow);
  const loadedOf = (n: string) => [...loaded.current].filter((k) => k.startsWith(`${n}-`)).length;
  const sceneFor = (at: ShareSize, link: boolean) => (link && card.linkSceneAt ? card.linkSceneAt(at) : card.sceneAt(at));
  const scene = sceneFor(size, forLink);
  const markReady = () => {
    const at = drawn.current;
    if (at === name && loadedOf(at) >= imagesIn(scene)) setReady(at);
  };

  const makePng = async (at: ShareSize, link = false) => {
    const drawLink = link && card.linkSceneAt !== undefined;
    const want = nameAt(at, drawLink);
    const picture = sceneFor(at, drawLink);
    const until = Date.now() + 4000;
    const pause = () => new Promise((r) => setTimeout(r, 50));
    // A change of size is drawn first.
    while (drawn.current !== want && Date.now() < until) await pause();
    const node = svg.current;
    if (!node || drawn.current !== want) throw new Error("The card is not ready");
    // The logo and photo load on their own time: wait for them, so no picture is ever missing.
    while (loadedOf(want) < imagesIn(picture) && Date.now() < until) await pause();
    return renderPng(node, picture, card.fileName);
  };

  const run = async (kind: "save" | "share" | "instagram") => {
    if (busy) return;
    setBusy(kind);
    try {
      const uri = await makePng(kind === "instagram" ? "story" : card.size);
      if (kind === "save") {
        if (await saveToPhotos(uri)) {
          haptic.success();
          toast(t("screens:share.useCardExport.savedToPhotos"));
        } else toast(t("errors:share.useCardExport.n4coreNeedsPermissionToSave"), "error", { action: { label: t("screens:share.useCardExport.settings"), onPress: () => void Linking.openSettings() } });
      } else if (kind === "share") await openShareSheet(uri);
      else await shareToInstagram(uri, { sticker: card.sticker === true, style: card.style });
    } catch {
      toast(kind === "instagram" ? t("errors:share.useCardExport.couldNotOpenInstagram") : t("errors:share.useCardExport.couldNotMakeThePicture"), "error");
    } finally {
      setBusy(null);
    }
  };

  /** Hands the link to the share sheet, which has Copy on both platforms. */
  const shareUrl = async (url: string) => {
    haptic.success();
    await shareAddress(url);
  };

  /** Makes a public link for the card on show, then shares it. Nothing is sent until the member says yes. */
  const makeAndShare = async (input: ShareLinkInput) => {
    setBusy("link");
    try {
      // The link's own drawing: never a route (forLink in scene.ts).
      const png = await makePng(card.size, true);
      const image = await cardJpegBase64(png, SHARE_SIZES[card.size]);
      const result = await makeLink.mutateAsync({ ...input, image });
      if (!result.ok) {
        haptic.warning();
        const full = result.code === "full";
        toast(result.reason || SHARE_LINK_REFUSALS.held(), "error", full ? { action: { label: t("links:refusal.fullAction"), onPress: () => router.push("/settings/shared-links") } } : {});
        return;
      }
      made.current.set(linkKey, result.url);
      setBusy(null);
      await shareUrl(result.url);
    } catch {
      toast(t("links:row.failed"), "error");
    } finally {
      setBusy(null);
    }
  };

  /**
   * Share link. A link already made for this card on this screen (and not deleted since) is shared again. Otherwise
   * the member is asked every time first, since it makes a public page: one tap never puts a card on the web.
   */
  const shareLink = () => {
    const input = card.link;
    if (busy || !input) return;
    const known = made.current.get(linkKey);
    if (known && !deletedShareLinks.has(known.split("/").pop() ?? "")) return void shareUrl(known);
    made.current.delete(linkKey);
    const words = confirmLinkWords(findable);
    Alert.alert(words.title, words.body, [
      { text: words.cancel, style: "cancel" },
      { text: words.make, onPress: () => void makeAndShare(input) },
    ]);
  };

  // At large text sizes the two buttons stack, so "Save image" stays on one line beside its icon.
  const stacked = fontScale >= 1.35;
  const half = { flexGrow: 1, flexBasis: stacked ? "100%" : "40%", paddingHorizontal: space.md } as const;
  return {
    buttons: (
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {instagram ? <Button label={preparing ? t("screens:share.useCardExport.preparing") : t("screens:share.useCardExport.instagramStories")} onPress={() => void run("instagram")} waiting={preparing} disabled={disabled} style={{ flexGrow: 1, flexBasis: "100%" }} /> : null}
        <Button label={preparing ? t("screens:share.useCardExport.preparing") : t("screens:share.useCardExport.saveImage")} variant="secondary" icon={preparing ? undefined : <Download size={18} color={c.text} />} onPress={() => void run("save")} waiting={preparing} disabled={disabled} style={half} />
        <Button label={preparing ? t("screens:share.useCardExport.preparing") : t("screens:share.useCardExport.share")} variant={instagram ? "secondary" : "primary"} icon={preparing ? undefined : <Share2 size={18} color={instagram ? c.text : c.onAccent} />} onPress={() => void run("share")} waiting={preparing} disabled={disabled} style={half} />
        {card.link && publicShareLinksOn() ? (
          <View style={{ flexBasis: "100%", gap: space.xs }}>
            <Button label={busy === "link" ? t("links:row.making") : t("links:row.shareLink")} variant="ghost" icon={busy === "link" ? undefined : <Link2 size={18} color={c.text} />} onPress={shareLink} waiting={busy === "link"} disabled={disabled || (busy !== null && busy !== "link")} />
            <Text variant="caption" tone="muted" align="center">{t("links:row.hint")}</Text>
          </View>
        ) : null}
      </View>
    ),
    picture: (
      <View pointerEvents="none" style={{ position: "absolute", left: 10000, top: 0 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <ShareCardView
          key={name}
          svgRef={(node) => {
            svg.current = node;
            if (node) {
              drawn.current = name;
              markReady();
            }
          }}
          scene={scene}
          width={PixelRatio.roundToNearestPixel(pointsFor(scene.width))}
          photo={photo}
          body={card.body}
          name={name}
          onImage={(k) => {
            loaded.current.add(k);
            markReady();
          }}
        />
      </View>
    ),
  };
}
