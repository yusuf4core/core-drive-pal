import { router } from "expo-router";
import { Users } from "lucide-react-native";
import { useFeed } from "@/data/squad";
import { Button, EmptyState, useColours } from "@/ui";
import { PostCard } from "./PostCard";
import { FeedSkeleton } from "../Skeletons";

export function FeedTab() {
  const c = useColours();
  const feed = useFeed();
  const posts = feed.data?.pages.flat() ?? [];
  if (!posts.length) {
    if (feed.isPending) return <FeedSkeleton />;
    if (feed.isError) return <EmptyState title="Could not load your feed" body="Check your connection." action={{ label: "Try again", onPress: () => void feed.refetch() }} />;
    return <EmptyState icon={<Users size={40} color={c.accentText} />} title="No posts yet" body="Workouts you and your friends post show up here." action={{ label: "Add friends", onPress: () => router.push("/squad/add") }} />;
  }
  return (
    <>
      {posts.map((p) => <PostCard key={p.id} post={p} onOpen={() => router.push({ pathname: "/squad/post/[id]", params: { id: p.id } })} />)}
      {feed.hasNextPage ? <Button label="Older posts" variant="secondary" loading={feed.isFetchingNextPage} onPress={() => void feed.fetchNextPage()} /> : null}
    </>
  );
}
