import { t } from "@/lib/i18n";
import { router } from "expo-router";
import { Users } from "lucide-react-native";
import { useFeed, useSquadPeople } from "@/data/squad";
import { usePostTogetherLabels } from "@/data/together";
import { feedEmpty } from "@4core/core/squad";
import { trainedWithLabel } from "@4core/core/together";
import { Button, EmptyState, useColours } from "@/ui";
import { PostCard } from "./PostCard";
import { FeedSkeleton } from "../Skeletons";

export function FeedTab() {
  const c = useColours();
  const feed = useFeed();
  const posts = feed.data?.pages.flat() ?? [];
  const labels = usePostTogetherLabels(posts.map((p) => p.id)).data;
  const people = useSquadPeople();
  // Null while the friends list is loading, so the empty state is not chosen on a count of 0 that is only pending.
  // Offline (paused) or failed, it falls back to what main showed: the Add friends state.
  const friends = people.isPending && people.fetchStatus === "fetching" ? null : (people.data ?? []).filter((p) => p.relation === "friend").length;
  if (!posts.length) {
    if (feed.isPending) return <FeedSkeleton />;
    if (feed.isError) return <EmptyState title={t("screens:squad.feedTab.couldNotLoadYourFeed")} body={t("screens:squad.feedTab.checkYourConnection")} action={{ label: t("screens:squad.feedTab.tryAgain"), onPress: () => void feed.refetch() }} />;
    // With a friend who has not posted, say so rather than ask for friends again (feedEmpty in core).
    const empty = feedEmpty(friends);
    if (empty.kind === "loading") return <FeedSkeleton />;
    if (empty.kind === "friendsQuiet") return <EmptyState icon={<Users size={40} color={c.accentText} />} title={empty.title} body={empty.body} />;
    return <EmptyState icon={<Users size={40} color={c.accentText} />} title={t("screens:squad.feedTab.noPostsYet")} body={t("screens:squad.feedTab.workoutsYouAndYourFriends")} action={{ label: t("screens:squad.feedTab.addFriends"), onPress: () => router.push("/squad/add") }} />;
  }
  return (
    <>
      {posts.map((p) => <PostCard key={p.id} post={p} together={label(labels?.get(p.id))} onOpen={() => router.push({ pathname: "/squad/post/[id]", params: { id: p.id } })} />)}
      {feed.hasNextPage ? <Button label={t("screens:squad.feedTab.olderPosts")} variant="secondary" loading={feed.isFetchingNextPage} onPress={() => void feed.fetchNextPage()} /> : null}
    </>
  );
}

const label = (l: { names: string[]; others: number } | undefined) => (l ? trainedWithLabel(l.names, l.others) : null);
