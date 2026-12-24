// The buttons at the foot of a share sheet, drawn from props alone: no data, no navigation and no sharing here. The
// hooks that do the work (useCardExport, useLinkCardExport) hand these their state and handlers, and the development
// previews draw them with made-up ones.
import { Download, Link2, Share2 } from "lucide-react-native";
import type { ReactNode } from "react";
import { useWindowDimensions, View } from "react-native";
import { t } from "@/lib/i18n";
import { Button, space, Text, useColours } from "@/ui";

type ShareButtonsProps = {
  /** Instagram is on the phone (and set up): its button leads. */
  instagram: boolean;
  /** The card is still being drawn, or its picture is being made: the buttons say so rather than fading. */
  preparing: boolean;
  disabled: boolean;
  onInstagram: () => void;
  onSave: () => void;
  onShare: () => void;
  /** A row under the buttons, such as Share link. */
  children?: ReactNode;
};

export function ShareButtons({ instagram, preparing, disabled, onInstagram, onSave, onShare, children }: ShareButtonsProps) {
  const c = useColours();
  const { fontScale } = useWindowDimensions();
  // At large text sizes the two buttons stack, so "Save image" stays on one line beside its icon.
  const stacked = fontScale >= 1.35;
  const half = { flexGrow: 1, flexBasis: stacked ? "100%" : "40%", paddingHorizontal: space.md } as const;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
      {instagram ? <Button label={preparing ? t("screens:share.useCardExport.preparing") : t("screens:share.useCardExport.instagramStories")} onPress={onInstagram} waiting={preparing} disabled={disabled} style={{ flexGrow: 1, flexBasis: "100%" }} /> : null}
      <Button label={preparing ? t("screens:share.useCardExport.preparing") : t("screens:share.useCardExport.saveImage")} variant="secondary" icon={preparing ? undefined : <Download size={18} color={c.text} />} onPress={onSave} waiting={preparing} disabled={disabled} style={half} />
      <Button label={preparing ? t("screens:share.useCardExport.preparing") : t("screens:share.useCardExport.share")} variant={instagram ? "secondary" : "primary"} icon={preparing ? undefined : <Share2 size={18} color={instagram ? c.text : c.onAccent} />} onPress={onShare} waiting={preparing} disabled={disabled} style={half} />
      {children}
    </View>
  );
}

/** Share link and its one-line hint, a full-width row under the share buttons. */
export function ShareLinkRow({ making, disabled, onPress }: { making: boolean; disabled: boolean; onPress: () => void }) {
  const c = useColours();
  return (
    <View style={{ flexBasis: "100%", gap: space.xs }}>
      <Button label={making ? t("links:row.making") : t("links:row.shareLink")} variant="ghost" icon={making ? undefined : <Link2 size={18} color={c.text} />} onPress={onPress} waiting={making} disabled={disabled} />
      <Text variant="caption" tone="muted" align="center">{t("links:row.hint")}</Text>
    </View>
  );
}
