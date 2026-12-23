// Makes the picture of a share card and hands it on. The card is drawn a second time off screen, at the size that comes
// out at exactly its pixels, and saved once its logo and photo have loaded.
import { t } from "@/lib/i18n";
import type { ShareSize, ShareStyle } from "@4core/core/share-cards";
import type { ShareLinkInput } from "@4core/core/share-links";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Linking, PixelRatio, View } from "react-native";
import type Svg from "react-native-svg";
import { haptic } from "@/lib/haptics";
import { canShareToInstagram, openShareSheet, pointsFor, renderPng, saveToPhotos, shareToInstagram } from "@/lib/share-image";
import { useToast } from "@/ui";
import { ShareButtons } from "./ShareButtons";
import { ShareCardView, imagesIn } from "./ShareCardView";
import type { Scene } from "./scene";
import { track } from "@/lib/analytics";

export type Card = {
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
   * that may have a link, never Strava). Null or left out: no Share link, the picture only. Only useLinkCardExport
   * (useShareLink.tsx) draws Share link; this hook knows nothing of links beyond drawing the link's picture.
   */
  link?: ShareLinkInput | null;
};

export type Busy = "save" | "share" | "instagram" | "link" | null;

/** What the Share link row (useShareLink.tsx) needs from the card's export: the busy state and the link's picture. */
export type LinkTools = {
  card: Card;
  busy: Busy;
  setBusy: (busy: Busy) => void;
  /** The PNG of the card at a size; with `link`, its link drawing (linkSceneAt) where it has one. */
  makePng: (at: ShareSize, link?: boolean) => Promise<string>;
};

/** Draws a row under the share buttons from the export's tools. A hook: the same one on every render of a screen. */
export type LinkRowHook = (tools: LinkTools | null) => ReactNode;

const noLinkRow: LinkRowHook = () => null;

/**
 * `buttons` go at the foot of the sheet; `picture` goes anywhere in it and is never seen. `useLinkRow` adds a row under
 * the buttons (useLinkCardExport passes Share link); left out, the sheet has none.
 */
export function useCardExport(card: Card | null, useLinkRow: LinkRowHook = noLinkRow): { buttons: ReactNode; picture: ReactNode } {
  const toast = useToast();
  const [busy, setBusy] = useState<Busy>(null);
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

  const loadedOf = (n: string) => [...loaded.current].filter((k) => k.startsWith(`${n}-`)).length;

  const makePng = async (at: ShareSize, link = false) => {
    if (!card) throw new Error("No card");
    const drawLink = link && card.linkSceneAt !== undefined;
    const want = nameAt(at, drawLink);
    const picture = drawLink && card.linkSceneAt ? card.linkSceneAt(at) : card.sceneAt(at);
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

  const linkRow = useLinkRow(card ? { card, busy, setBusy, makePng } : null);

  if (!card) return { buttons: null, picture: null };
  const disabled = card.disabled === true;
  const photo = card.photo ?? null;
  // The card is still being drawn, or its picture is being made: the buttons say so rather than fading.
  const preparing = !disabled && (busy !== null || slow);
  const sceneFor = (at: ShareSize, link: boolean) => (link && card.linkSceneAt ? card.linkSceneAt(at) : card.sceneAt(at));
  const scene = sceneFor(size, forLink);
  const markReady = () => {
    const at = drawn.current;
    if (at === name && loadedOf(at) >= imagesIn(scene)) setReady(at);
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

  return {
    buttons: (
      <ShareButtons instagram={instagram} preparing={preparing} disabled={disabled} onInstagram={() => void run("instagram")} onSave={() => void run("save")} onShare={() => void run("share")}>
        {linkRow}
      </ShareButtons>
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
