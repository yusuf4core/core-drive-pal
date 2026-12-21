// Shared links (Profile > Privacy and safety): the public links the member has made, to copy again or delete.
// A deleted link's page says it has been removed. Rules in packages/core (share-links.ts).
import { t } from "@/lib/i18n";
import type { SharedLink } from "@4core/api";
import { router } from "expo-router";
import { Alert } from "react-native";
import { SharedLinksList } from "@/components/share/SharedLinksList";
import { useDeleteShareLink, useShareLinks } from "@/data/share-links";
import { copyText } from "@/lib/clipboard";
import { haptic } from "@/lib/haptics";
import { Bone, ChevronLeft, Header, IconButton, Screen, Skeleton, SkeletonCard, space, Text, useColours, useToast } from "@/ui";

export default function SharedLinksScreen() {
  const c = useColours();
  const toast = useToast();
  const links = useShareLinks();
  const remove = useDeleteShareLink();

  const copy = async (l: SharedLink) => {
    if (await copyText(l.url)) {
      haptic.success();
      toast(t("links:row.copied"));
    }
  };
  const confirmDelete = (l: SharedLink) =>
    Alert.alert(t("links:list.deleteTitle"), t("links:list.deleteBody"), [
      { text: t("screens:settings.privacy.cancel"), style: "cancel" },
      {
        text: t("links:list.delete"),
        style: "destructive",
        onPress: () =>
          remove.mutate(l.id, {
            onSuccess: () => {
              haptic.warning();
              toast(t("links:list.deleted"));
            },
            onError: () => toast(t("links:list.deleteFailed"), "error"),
          }),
      },
    ]);

  return (
    <Screen header={<Header title={t("links:list.title")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.privacy.back")} onPress={() => router.back()} />} />}>
      <Text tone="muted" style={{ paddingHorizontal: space.xs }}>{t("links:list.intro")}</Text>
      {links.data ? (
        <SharedLinksList links={links.data} onCopy={(l) => void copy(l)} onDelete={confirmDelete} />
      ) : links.isError ? (
        <Text tone="muted" style={{ paddingHorizontal: space.xs }}>{t("links:list.loadFailed")}</Text>
      ) : (
        <Skeleton>
          <SkeletonCard>
            <Bone height={80} />
            <Bone height={80} />
          </SkeletonCard>
        </Skeleton>
      )}
    </Screen>
  );
}
