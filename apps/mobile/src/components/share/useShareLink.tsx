// Share link on a share sheet: makes a public link for the card on show and hands it to the share sheet. Kept apart
// from useCardExport so that sheets with no link (and the development previews) reach none of it.
import { SHARE_SIZES } from "@4core/core/share-cards";
import { confirmLinkWords, SHARE_LINK_REFUSALS, type ShareLinkInput } from "@4core/core/share-links";
import { useRouter } from "expo-router";
import { useRef } from "react";
import { Alert } from "react-native";
import { deletedShareLinks, useMakeShareLink } from "@/data/share-links";
import { useSettings } from "@/data/settings";
import { publicShareLinksOn } from "@/lib/features";
import { haptic } from "@/lib/haptics";
import { t } from "@/lib/i18n";
import { shareAddress } from "@/lib/share-address";
import { cardJpegBase64 } from "@/lib/share-image";
import { useToast } from "@/ui";
import { ShareLinkRow } from "./ShareButtons";
import { useCardExport, type Card, type LinkTools } from "./useCardExport";

/** useCardExport with Share link under the buttons, for a card that carries `link`. */
export function useLinkCardExport(card: Card | null) {
  return useCardExport(card, useShareLinkRow);
}

function useShareLinkRow(tools: LinkTools | null) {
  const toast = useToast();
  const makeLink = useMakeShareLink();
  const router = useRouter();
  // The friend-request line only while the page will carry the invite (they can be found). Unknown: say it.
  const findable = useSettings().data?.findable !== false;
  /** Links already made on this screen, by card and size, so a second tap shares the same link. */
  const made = useRef(new Map<string, string>());

  if (!tools?.card.link || !publicShareLinksOn()) return null;
  const { card, busy, setBusy, makePng } = tools;
  const linkKey = `${card.id}-${card.size}`;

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
    ], { cancelable: true });
  };

  return <ShareLinkRow making={busy === "link"} disabled={card.disabled === true || (busy !== null && busy !== "link")} onPress={shareLink} />;
}
