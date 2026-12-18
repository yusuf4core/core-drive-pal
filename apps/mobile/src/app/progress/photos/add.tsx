// Take progress photos: front, side and back, each with an outline to line up against, so every month's set
// matches the last. Photos can come from the library too. Saved with today's date and bodyweight.
import { t } from "@/lib/i18n";
import { POSES, POSE_HINTS, POSE_LABELS, type Pose } from "@4core/core/progress-photos";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { ImageUp, RefreshCw, X } from "lucide-react-native";
import { useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Line, Path } from "react-native-svg";
import Body from "react-native-body-highlighter";
import { useBodyMap, useSavePhotos, useSettings } from "@/data/progress";
import { Button, fixed, IconButton, immersive, radius, space, useToast, Text } from "@/ui";
import { trackPrompt } from "@/lib/analytics";

const WHITE = immersive.text;
const GUIDE = "rgba(255,255,255,0.8)";
/** Keeps white text readable over a bright photo or camera feed. */
const SCRIM = "rgba(0,0,0,0.55)";

/** The outline to stand inside. Front and back follow the body diagram; side is a simple profile. */
function Outline({ pose, gender }: { pose: Pose; gender: "male" | "female" }) {
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center" }}>
      {pose === "side" ? (
        <Svg width="60%" height="100%" viewBox="0 0 100 300">
          <Circle cx="52" cy="22" r="16" stroke={GUIDE} strokeWidth="1.5" fill="none" strokeDasharray="5 4" />
          <Path d="M46 38 C40 50 34 60 36 80 C38 100 34 120 38 140 C40 160 36 170 40 190 C42 220 40 250 42 284 L62 284 C62 250 64 220 62 190 C66 170 64 150 66 130 C70 110 66 90 66 70 C66 56 60 46 58 38" stroke={GUIDE} strokeWidth="1.5" fill="none" strokeDasharray="5 4" />
          <Line x1="50" y1="0" x2="50" y2="300" stroke="rgba(255,255,255,0.35)" strokeWidth="0.8" />
          <Line x1="10" y1="292" x2="90" y2="292" stroke={GUIDE} strokeWidth="1.5" />
        </Svg>
      ) : (
        <View style={{ opacity: 0.85 }}>
          <Body data={[]} side={pose} gender={gender} scale={1.35} border={GUIDE} defaultFill="transparent" defaultStroke={GUIDE} defaultStrokeWidth={1} hiddenParts={pose === "front" ? ["hair"] : []} />
        </View>
      )}
    </View>
  );
}

export default function AddPhotos() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const gender = useBodyMap();
  const settings = useSettings();
  const save = useSavePhotos();
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [index, setIndex] = useState(0);
  const [shots, setShots] = useState<Partial<Record<Pose, string>>>({});
  const [reviewing, setReviewing] = useState(false);
  const pose = POSES[index]!;
  const current = shots[pose];
  const phoneOnly = settings.data?.photos_on_phone_only ?? false;
  const done = POSES.filter((p) => shots[p]);

  const keep = (uri: string) => setShots((s) => ({ ...s, [pose]: uri }));
  const next = () => (index < POSES.length - 1 ? setIndex(index + 1) : setReviewing(true));

  const shoot = async () => {
    try {
      const photo = await camera.current?.takePictureAsync({ quality: 0.8, skipProcessing: false });
      if (photo?.uri) keep(photo.uri);
    } catch {
      toast(t("errors:progress.photosAdd.couldNotTakeThePhoto"), "error");
    }
  };

  const fromLibrary = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8, allowsEditing: true, aspect: [3, 4] });
    if (!picked.canceled && picked.assets[0]) keep(picked.assets[0].uri);
  };

  const finish = () => {
    const list = POSES.flatMap((p) => (shots[p] ? [{ pose: p, uri: shots[p]! }] : []));
    save.mutate(list, {
      onSuccess: () => {
        toast(phoneOnly ? t("screens:progress.photosAdd.savedOnThisPhoneOnly") : t("screens:progress.photosAdd.savedOnlyYouCanSee"));
        router.back();
      },
      onError: () => toast(t("errors:progress.photosAdd.couldNotSaveThePhotos"), "error"),
    });
  };

  if (reviewing) {
    return (
      <View style={{ flex: 1, backgroundColor: immersive.bg, paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.lg, paddingHorizontal: space.lg, gap: space.lg }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Text variant="title" style={{ color: WHITE, flex: 1 }}>{t("screens:progress.photosAdd.todaySSet")}</Text>
          <IconButton icon={<X size={22} color={WHITE} />} label={t("screens:progress.photosAdd.closeWithoutSaving")} onPress={() => router.back()} />
        </View>
        <View style={{ flexDirection: "row", gap: space.sm }}>
          {POSES.map((p, i) => (
            <Pressable key={p} style={{ flex: 1, gap: space.xs }} onPress={() => { setIndex(i); setReviewing(false); }} accessibilityRole="button" accessibilityLabel={t(shots[p] ? "screens:progress.photosAdd.poseRetake" : "screens:progress.photosAdd.poseTake", { pose: POSE_LABELS[p] })}>
              <View style={{ aspectRatio: 3 / 4, borderRadius: radius.inner, overflow: "hidden", backgroundColor: immersive.ground, alignItems: "center", justifyContent: "center" }}>
                {shots[p] ? <Image source={{ uri: shots[p] }} style={{ width: "100%", height: "100%" }} contentFit="cover" /> : <Text variant="caption" style={{ color: immersive.muted }}>{t("screens:progress.photosAdd.skipped")}</Text>}
              </View>
              <Text variant="caption" align="center" style={{ color: immersive.muted }}>{POSE_LABELS[p]}</Text>
            </Pressable>
          ))}
        </View>
        <Text variant="caption" style={{ color: immersive.muted }}>{phoneOnly ? t("screens:progress.photosAdd.keptOnThisPhoneOnly") : t("screens:progress.photosAdd.storedPrivatelyOnlyYouCan")}</Text>
        <View style={{ flex: 1 }} />
        <Button label={t("screens:progress.photosAdd.savePhoto", { count: done.length })} onPress={finish} loading={save.isPending} disabled={done.length === 0} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: immersive.bg }}>
      {current ? (
        <Image source={{ uri: current }} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }} contentFit="cover" accessibilityLabel={t("screens:progress.photosAdd.photo", { value: POSE_LABELS[pose] })} />
      ) : permission?.granted ? (
        <CameraView ref={camera} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }} facing="back" accessibilityLabel={t("screens:progress.photosAdd.camera", { value: POSE_HINTS[pose] })} />
      ) : null}
      <View style={{ paddingTop: insets.top + space.sm, paddingBottom: space.sm, paddingHorizontal: space.lg, flexDirection: "row", alignItems: "center", gap: space.md, backgroundColor: SCRIM }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="heading" style={{ color: WHITE }}>{t("screens:progress.photosAdd.poseOf", { pose: POSE_LABELS[pose], index: index + 1, total: POSES.length })}</Text>
          <Text variant="caption" style={{ color: immersive.dim }}>{POSE_HINTS[pose]}</Text>
        </View>
        <IconButton icon={<X size={22} color={WHITE} />} label={t("screens:progress.photosAdd.close")} onPress={() => router.back()} />
      </View>
      <View style={{ flex: 1, margin: space.md }}>
        <Outline pose={pose} gender={gender} />
      </View>
      {!permission?.granted && !current ? (
        <View style={{ marginHorizontal: space.lg, marginBottom: space.md, padding: space.md, gap: space.sm, borderRadius: radius.card, backgroundColor: SCRIM }}>
          <Text style={{ color: WHITE }} align="center">{t("screens:progress.photosAdd.allowTheCameraToTake")}</Text>
          <Button label={t("screens:progress.photosAdd.allowCamera")} onPress={() => void requestPermission().then((p) => trackPrompt("camera", p.granted))} disabled={!permission} />
        </View>
      ) : null}
      <View style={{ paddingTop: space.md, paddingBottom: insets.bottom + space.lg, paddingHorizontal: space.lg, gap: space.md, backgroundColor: SCRIM }}>
        {current ? (
          <View style={{ flexDirection: "row", gap: space.sm }}>
            <Pressable onPress={() => setShots((s) => ({ ...s, [pose]: undefined }))} accessibilityRole="button" style={{ flex: 1, minHeight: 52, borderRadius: radius.pill, backgroundColor: WHITE, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm }}>
              <RefreshCw size={18} color={fixed.black} />
              <Text variant="bodyStrong" style={{ color: fixed.black }}>{t("screens:progress.photosAdd.retake")}</Text>
            </Pressable>
            <Button label={index < POSES.length - 1 ? t("screens:progress.photosAdd.nextPose") : t("screens:progress.photosAdd.review")} onPress={next} style={{ flex: 1 }} />
          </View>
        ) : (
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <IconButton icon={<ImageUp size={24} color={WHITE} />} label={t("screens:progress.photosAdd.chooseFromLibrary")} onPress={fromLibrary} />
            <Pressable onPress={shoot} disabled={!permission?.granted} accessibilityRole="button" accessibilityLabel={t("screens:progress.photosAdd.takeThePhoto", { value: POSE_LABELS[pose].toLowerCase() })} style={{ width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: WHITE, alignItems: "center", justifyContent: "center", opacity: permission?.granted ? 1 : 0.4 }}>
              <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: WHITE }} />
            </Pressable>
            <Pressable onPress={next} accessibilityRole="button" style={{ minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center" }}>
              <Text variant="bodyStrong" style={{ color: WHITE }}>{t("screens:progress.photosAdd.skip")}</Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}
