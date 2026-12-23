import { t } from "@/lib/i18n";
import { memberMessage } from "@4core/api";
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
import { WorkoutLookup } from "@/components/train/WorkoutLookup";
import { useHistoryWorkout } from "@/data/train";
import { getFinished } from "@/lib/live-workout";
import { Button, fixed, IconButton, ListGroup, ListRow, EmptyState, radius, space, useColours, useToast, Text, TextField, useFieldChain } from "@/ui";

/** Post to Squad, after a workout or from any past one. */
export default function NewPost() {
  const c = useColours();
  const toast = useToast();
  const { workoutId } = useLocalSearchParams<{ workoutId: string }>();
  const history = useHistoryWorkout(workoutId);
  const settings = useSettings().data;
  const update = useUpdateSettings();
  const on = useSquadOn();
  const already = useWorkoutPost(workoutId);
  const create = useCreatePost();
  // Title, then caption; the caption takes new lines.
  const field = useFieldChain(2, () => undefined);
  const finished = getFinished()?.entry;
  const workout = history.data?.workouts.find((w) => w.id === workoutId) ?? (finished?.id === workoutId ? finished : null);
  const shared = useMemo(() => (workout ? sharedWorkout(workout) : null), [workout]);
  const [title, setTitle] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [visibility, setVisibility] = useState<PostVisibility>(DEFAULT_POST_VISIBILITY);
  const [photos, setPhotos] = useState<string[]>([]);

  if (on === false) return <SheetScreen title={t("screens:squad.newPost.postToSquad")}><SquadOff /></SheetScreen>;
  if (settings && !settings.posts_on) {
    return (
      <SheetScreen title={t("screens:squad.newPost.postToSquad")}>
        <EmptyState title={t("screens:squad.newPost.postingIsOff")} body={t("screens:squad.newPost.ifYouTurnItOn")} action={{ label: t("screens:squad.newPost.turnOnPosting"), onPress: () => update.mutate({ posts_on: true }, { onError: () => toast(t("errors:squad.newPost.couldNotSaveCheckYour"), "error") }) }} />
      </SheetScreen>
    );
  }
  if (!workout || !shared) return <SheetScreen title={t("screens:squad.newPost.postToSquad")}><WorkoutLookup state={workout || history.state === "shown" ? "not-found" : history.state} onRetry={history.retry} /></SheetScreen>;
  if (already.data && !create.isPending && !create.isSuccess) {
    const id = already.data;
    return <SheetScreen title={t("screens:squad.newPost.postToSquad")}><EmptyState title={t("screens:squad.newPost.alreadyPosted")} body={t("screens:squad.newPost.youVePostedThisWorkout")} action={{ label: t("screens:squad.newPost.seeThePost"), onPress: () => { router.back(); router.push({ pathname: "/squad/post/[id]", params: { id } }); } }} /></SheetScreen>;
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
        toast(POST_VISIBILITIES.find((v) => v.id === visibility)?.done ?? t("screens:squad.newPost.posted"));
        router.back();
        if (r.support) showSupport(r.support);
      },
      onError: (e) => toast(memberMessage(e), "error"),
    });

  return (
    <SheetScreen title={t("screens:squad.newPost.postToSquad")} footer={<Button label={t("screens:squad.newPost.post")} loading={create.isPending} onPress={post} />}>
      <TextField label={t("screens:squad.newPost.title")} value={title ?? workout.title} onChangeText={setTitle} maxLength={TITLE_MAX} {...field(0)} />
      <TextField label={t("screens:squad.newPost.caption")} {...field(1)} returnKeyType="default" submitBehavior="newline" value={caption} onChangeText={setCaption} maxLength={CAPTION_MAX} multiline placeholder={t("screens:squad.newPost.howDidItGo")} style={{ minHeight: 96, paddingTop: space.md, textAlignVertical: "top" }} />
      <View style={{ gap: space.sm }}>
        <SectionLabel>{t("screens:squad.newPost.photos")}</SectionLabel>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {photos.map((uri, i) => (
            <View key={uri} style={{ width: 88, height: 88, borderRadius: radius.inner, overflow: "hidden", backgroundColor: c.surface2 }}>
              <Image source={{ uri }} accessibilityLabel={t("screens:squad.newPost.photo", { value: i + 1 })} style={{ flex: 1 }} contentFit="cover" />
              <IconButton icon={<X size={16} color={fixed.white} />} label={t("screens:squad.newPost.removePhoto", { value: i + 1 })} size={28} onPress={() => setPhotos((p) => p.filter((x) => x !== uri))} style={{ position: "absolute", top: 10, end: 10, backgroundColor: fixed.scrim }} />
            </View>
          ))}
          {photos.length < MAX_POST_PHOTOS ? (
            <Pressable onPress={() => void pick()} accessibilityRole="button" accessibilityLabel={t("screens:squad.newPost.addPhotos")} style={({ pressed }) => ({ width: 88, height: 88, borderRadius: radius.inner, borderWidth: 1, borderStyle: "dashed", borderColor: c.borderStrong, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
              <ImagePlus size={24} color={c.text} />
            </Pressable>
          ) : null}
        </View>
        <Text variant="caption" tone="muted">{t("screens:squad.newPost.upToWhereTheyWere", { MAX_POST_PHOTOS })}</Text>
      </View>
      <ListGroup title={t("screens:squad.newPost.whoCanSeeIt")}>
        {POST_VISIBILITIES.map((v) => <ListRow key={v.id} label={v.label} selected={visibility === v.id} onPress={() => setVisibility(v.id)} />)}
      </ListGroup>
      <View style={{ gap: space.md }}>
        <SectionLabel>{t("screens:squad.newPost.fromYourWorkout")}</SectionLabel>
        <PostStats workout={shared} />
        <Muscles muscles={shared.muscles} />
        <Text variant="caption" tone="muted">{t("screens:squad.newPost.yourSetsWeightsAndPersonal")}</Text>
      </View>
    </SheetScreen>
  );
}
