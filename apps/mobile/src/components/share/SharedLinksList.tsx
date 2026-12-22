// The member's public share links: each card's picture, its title and when it was made, with Share link and Delete.
// Drawn from plain data so the preview (fourcore://dev/shared-links) shows it without an account.
import { t } from "@/lib/i18n";
import type { SharedLink } from "@4core/api";
import { formatDate } from "@4core/core/i18n";
import { Image } from "expo-image";
import { Link2, Trash2 } from "lucide-react-native";
import type { ReactNode } from "react";
import { useWindowDimensions, View } from "react-native";
import { EmptyState, IconButton, ListGroup, ListItem, ListItems, radius, space, Text, useColours } from "@/ui";

const madeOn = (iso: string) => formatDate(new Date(iso), { day: "numeric", month: "short", year: "numeric" });

type Props = {
  links: SharedLink[];
  onShare: (l: SharedLink) => void;
  onDelete: (l: SharedLink) => void;
  /** In place of the saved picture: the preview draws its cards on the phone. */
  picture?: (l: SharedLink) => ReactNode;
};

export function SharedLinksList({ links, onShare, onDelete, picture }: Props) {
  const c = useColours();
  // At large text the buttons go under the words, so a title is never cut short.
  const stacked = useWindowDimensions().fontScale >= 1.35;
  if (!links.length) return <EmptyState title={t("links:list.emptyTitle")} body={t("links:list.emptyBody")} />;
  return (
    <ListItems>
      <ListGroup>
        {links.map((l) => (
          <ListItem key={l.id}>
            <View style={{ minHeight: 88, paddingHorizontal: space.lg, paddingVertical: space.md, flexDirection: stacked ? "column" : "row", alignItems: stacked ? "stretch" : "center", gap: space.md }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, flex: stacked ? undefined : 1, minWidth: 0 }}>
                <View style={{ width: 45, height: 80, borderRadius: radius.inner, overflow: "hidden", backgroundColor: c.surface2 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                  {picture ? picture(l) : <Image source={{ uri: l.imageUrl }} style={{ width: 45, height: 80 }} contentFit="cover" />}
                </View>
                <View style={{ flex: 1, minWidth: 0 }} accessible accessibilityLabel={t("links:list.cardLabel", { title: l.title, date: madeOn(l.createdAt) })}>
                  <Text variant="bodyStrong" numberOfLines={stacked ? undefined : 2}>{l.title}</Text>
                  <Text variant="caption" tone="muted">{t("links:list.made", { date: madeOn(l.createdAt) })}</Text>
                </View>
              </View>
              <View style={{ flexDirection: "row", gap: space.md, justifyContent: stacked ? "flex-end" : undefined }}>
                <IconButton icon={<Link2 size={18} color={c.text} />} label={t("links:list.shareFor", { title: l.title })} onPress={() => onShare(l)} />
                <IconButton icon={<Trash2 size={18} color={c.danger} />} label={t("links:list.deleteFor", { title: l.title })} onPress={() => onDelete(l)} />
              </View>
            </View>
          </ListItem>
        ))}
      </ListGroup>
    </ListItems>
  );
}
