// Shared links (Profile > Privacy and safety): the public links the member has made, to share again or delete.
// A deleted link's page says the link isn't working. Rules in packages/core (share-links.ts). Behind
// FEATURES.publicShareLinks, and for 18 and over (mayMakePublicLink): otherwise it goes back to Privacy and safety.
import { t } from "@/lib/i18n";
import type { SharedLink } from "@4core/api";
import { Redirect, router } from "expo-router";
import { Alert, View } from "react-native";
import { SharedLinksList } from "@/components/share/SharedLinksList";
import { useDeleteShareLink, useShareLinks } from "@/data/share-links";
import { useProfile } from "@/data/queries";
import { ageOn } from "@4core/core/game-replay";
import { mayMakePublicLink } from "@4core/core/share-links";
import { publicShareLinksOn } from "@/lib/features";
import { shareAddress } from "@/lib/share-address";
import { haptic } from "@/lib/haptics";
import { Bone, Button, ChevronLeft, Header, IconButton, Screen, Skeleton, SkeletonCard, space, Text, useColours, useToast } from "@/ui";

export default function SharedLinksScreen() {
  const profile = useProfile();
  if (!publicShareLinksOn()) return <Redirect href="/settings/privacy" />;
  // Reached by a deep link: only for those who may make links, the same rule as the row in Privacy and safety.
  if (profile.isPending) return null;
  if (!mayMakePublicLink(ageOn(profile.data?.date_of_birth, Date.now()))) return <Redirect href="/settings/privacy" />;
  return <SharedLinks />;
}

function SharedLinks() {
  const c = useColours();
  const toast = useToast();
  const links = useShareLinks();
  const remove = useDeleteShareLink();

  const share = (l: SharedLink) => {
    haptic.tap();
    void shareAddress(l.url);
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
              haptic.success();
              toast(t("links:list.deleted"));
            },
            onError: () => toast(t("links:list.deleteFailed"), "error"),
          }),
      },
    ], { cancelable: true });

  return (
    <Screen header={<Header title={t("links:list.title")} left={<IconButton icon={<ChevronLeft size={24} color={c.text} />} label={t("screens:settings.privacy.back")} onPress={() => router.back()} />} />}>
      <Text tone="muted" style={{ paddingHorizontal: space.xs }}>{t("links:list.intro")}</Text>
      {links.data ? (
        <SharedLinksList links={links.data} onShare={share} onDelete={confirmDelete} />
      ) : links.isError ? (
        <View style={{ gap: space.md, paddingHorizontal: space.xs }}>
          <Text tone="muted">{t("links:list.loadFailed")}</Text>
          <Button label={t("links:list.retry")} variant="secondary" onPress={() => void links.refetch()} waiting={links.isFetching} />
        </View>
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
