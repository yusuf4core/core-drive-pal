import { router } from "expo-router";
import { Users } from "lucide-react-native";
import { useFeed } from "@/data/squad";
import { usePostTogetherLabels } from "@/data/together";
import { trainedWithLabel } from "@4core/core/together";
import { Button, EmptyState, useColours } from "@/ui";
import { PostCard } from "./PostCard";
import { FeedSkeleton } from "../Skeletons";

export function FeedTab() {
  const c = useColours();
  const feed = useFeed();
  const posts = feed.data?.pages.flat() ?? [];
  const labels = usePostTogetherLabels(posts.map((p) => p.id)).data;
  if (!posts.length) {
    if (feed.isPending) return <FeedSkeleton />;
    if (feed.isError) return <EmptyState title="Could not load your feed" body="Check your connection." action={{ label: "Try again", onPress: () => void feed.refetch() }} />;
    return <EmptyState icon={<Users size={40} color={c.accentText} />} title="No posts yet" body="Workouts you and your friends post show up here." action={{ label: "Add friends", onPress: () => router.push("/squad/add") }} />;
  }
  return (
    <>
      {posts.map((p) => <PostCard key={p.id} post={p} together={label(labels?.get(p.id))} onOpen={() => router.push({ pathname: "/squad/post/[id]", params: { id: p.id } })} />)}
      {feed.hasNextPage ? <Button label="Older posts" variant="secondary" loading={feed.isFetchingNextPage} onPress={() => void feed.fetchNextPage()} /> : null}
    </>
  );
}

const label = (l: { names: string[]; others: number } | undefined) => (l ? trainedWithLabel(l.names, l.others) : null);
