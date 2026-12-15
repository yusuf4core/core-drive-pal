import { CAPTION_MAX, TITLE_MAX } from "@4core/core/moderation";
import { DEFAULT_POST_VISIBILITY, MAX_POST_PHOTOS, POST_VISIBILITIES, sharedWorkout, type PostVisibility } from "@4core/core/squad";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { ImagePlus, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { SectionLabel, SheetScreen } from "@/components/fuel/SheetScreen";
import { Muscles, PostStats } from "@/components/squad/PostCard";
import { SquadOff } from "@/components/squad/SquadOff";
import { showSupport } from "@/components/squad/support";
import { useSettings, useUpdateSettings } from "@/data/progress";
import { useCreatePost, useSquadOn, useWorkoutPost } from "@/data/squad";
import { useWorkoutHistory } from "@/data/train";
import { getFinished } from "@/lib/live-workout";
import { Button, fixed, IconButton, ListGroup, ListRow, EmptyState, radius, space, useColours, useToast, Text, TextField, useFieldChain } from "@/ui";

/** Post to Squad, after a workout or from any past one. */
export default function NewPost() {
  const c = useColours();
  const toast = useToast();
  const { workoutId } = useLocalSearchParams<{ workoutId: string }>();
  const history = useWorkoutHistory();
  const settings = useSettings().data;
  const update = useUpdateSettings();
  const on = useSquadOn();
  const already = useWorkoutPost(workoutId);
  const create = useCreatePost();
  // Title, then caption; the caption takes new lines.
  const field = useFieldChain(2, () => undefined);
  const finished = getFinished()?.entry;
  const workout = history.data?.find((w) => w.id === workoutId) ?? (finished?.id === workoutId ? finished : null);
  const shared = useMemo(() => (workout ? sharedWorkout(workout) : null), [workout]);
  const [title, setTitle] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [visibility, setVisibility] = useState<PostVisibility>(DEFAULT_POST_VISIBILITY);
  const [photos, setPhotos] = useState<string[]>([]);

  if (on === false) return <SheetScreen title="Post to Squad"><SquadOff /></SheetScreen>;
  if (settings && !settings.posts_on) {
    return (
      <SheetScreen title="Post to Squad">
        <EmptyState title="Posting is off" body="If you turn it on, friends can see the workouts you post and comment on them. You choose which ones." action={{ label: "Turn on posting", onPress: () => update.mutate({ posts_on: true }, { onError: () => toast("Could not save. Check your connection.", "error") }) }} />
      </SheetScreen>
    );
  }
  if (!workout || !shared) return <SheetScreen title="Post to Squad">{history.isPending ? null : <EmptyState title="Workout not found" body="Pull to refresh on Train and try again." />}</SheetScreen>;
  if (already.data && !create.isPending && !create.isSuccess) {
    const id = already.data;
    return <SheetScreen title="Post to Squad"><EmptyState title="Already posted" body="You’ve posted this workout." action={{ label: "See the post", onPress: () => { router.back(); router.push({ pathname: "/squad/post/[id]", params: { id } }); } }} /></SheetScreen>;
  }

  const pick = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: true, selectionLimit: MAX_POST_PHOTOS - photos.length, exif: false });
    if (!picked.canceled) setPhotos((p) => [...p, ...picked.assets.map((a) => a.uri)].slice(0, MAX_POST_PHOTOS));
  };
  const post = () =>
    create.mutate({ workoutId, title: (title ?? workout.title).trim() || workout.title, caption, visibility, photos }, {
      onSuccess: (r) => {
        if (!r.ok) {
          toast(r.reason, "error");
          if (r.support) showSupport(r.support);
          return;
        }
        toast(POST_VISIBILITIES.find((v) => v.id === visibility)?.done ?? "Posted.");
        router.back();
        if (r.support) showSupport(r.support);
      },
      onError: (e) => toast(e.message, "error"),
    });

  return (
    <SheetScreen title="Post to Squad" footer={<Button label="Post" loading={create.isPending} onPress={post} />}>
      <TextField label="Title" value={title ?? workout.title} onChangeText={setTitle} maxLength={TITLE_MAX} {...field(0)} />
      <TextField label="Caption" {...field(1)} returnKeyType="default" submitBehavior="newline" value={caption} onChangeText={setCaption} maxLength={CAPTION_MAX} multiline placeholder="How did it go?" style={{ minHeight: 96, paddingTop: space.md, textAlignVertical: "top" }} />
      <View style={{ gap: space.sm }}>
        <SectionLabel>Photos</SectionLabel>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {photos.map((uri, i) => (
            <View key={uri} style={{ width: 88, height: 88, borderRadius: radius.inner, overflow: "hidden", backgroundColor: c.surface2 }}>
              <Image source={{ uri }} accessibilityLabel={`Photo ${i + 1}`} style={{ flex: 1 }} contentFit="cover" />
              <IconButton icon={<X size={16} color={fixed.white} />} label={`Remove photo ${i + 1}`} size={28} onPress={() => setPhotos((p) => p.filter((x) => x !== uri))} style={{ position: "absolute", top: 4, right: 4, backgroundColor: "rgba(0,0,0,0.6)" }} />
            </View>
          ))}
          {photos.length < MAX_POST_PHOTOS ? (
            <Pressable onPress={() => void pick()} accessibilityRole="button" accessibilityLabel="Add photos" style={({ pressed }) => ({ width: 88, height: 88, borderRadius: radius.inner, borderWidth: 1, borderStyle: "dashed", borderColor: c.borderStrong, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
              <ImagePlus size={24} color={c.text} />
            </Pressable>
          ) : null}
        </View>
        <Text variant="caption" tone="muted">Up to {MAX_POST_PHOTOS}. Where they were taken is removed.</Text>
      </View>
      <ListGroup title="Who can see it">
        {POST_VISIBILITIES.map((v) => <ListRow key={v.id} label={v.label} selected={visibility === v.id} onPress={() => setVisibility(v.id)} />)}
      </ListGroup>
      <View style={{ gap: space.md }}>
        <SectionLabel>From your workout</SectionLabel>
        <PostStats workout={shared} />
        <Muscles muscles={shared.muscles} />
        <Text variant="caption" tone="muted">Your sets, weights and personal bests are shown too. Never your food, body or health.</Text>
      </View>
    </SheetScreen>
  );
}
