// The profile photo: take, choose or remove it. Used by Profile (tap the photo) and Edit profile.
import { t } from "@/lib/i18n";
import { removeProfilePhoto, setProfilePhoto } from "@4core/api";
import { ageOn } from "@4core/core/game-replay";
import { PHOTOS_MIN_AGE } from "@4core/core/moderation";
import { ownErrorWords } from "@4core/core/own-words";
import { useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { ActionSheetIOS, Alert, Platform } from "react-native";
import { queryKeys, useProfile } from "@/data/queries";
import { useAuth } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { reportError } from "@/lib/monitoring";
import { db } from "@/lib/supabase";
import { useToast } from "@/ui";

/** Square, 640 px, saved again as a plain JPEG: no place or camera details. The server strips it too. */
async function squarePhoto(uri: string): Promise<ArrayBuffer> {
  const image = await ImageManipulator.manipulate(uri).renderAsync();
  const side = Math.min(image.width, image.height);
  const cropped = await ImageManipulator.manipulate(image).crop({ originX: (image.width - side) / 2, originY: (image.height - side) / 2, width: side, height: side }).resize({ width: Math.min(640, side) }).renderAsync();
  const saved = await cropped.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
  const file = new File(saved.uri);
  const bytes = await file.arrayBuffer();
  file.delete();
  return bytes;
}

export function useProfilePhoto() {
  const toast = useToast();
  const client = useQueryClient();
  const uid = useAuth().session?.user.id ?? "-";
  const profile = useProfile().data;
  const [busy, setBusy] = useState(false);
  const canPhoto = profile ? ageOn(profile.date_of_birth, Date.now()) >= PHOTOS_MIN_AGE : false;
  const refresh = () => client.invalidateQueries({ queryKey: queryKeys.profile(uid) });

  const save = async (uri: string) => {
    setBusy(true);
    try {
      const r = await setProfilePhoto(db, randomUUID(), await squarePhoto(uri));
      if (!r.ok) return toast(r.reason, "error");
      haptic.success();
      toast(t("screens:lib.profilePhoto.photoSaved"));
      await refresh();
    } catch (e) {
      // Only our own words reach the member, never a raw network or storage message (A-010): a MemberError's words,
      // or the plain Error words setProfilePhoto throws today (profile.ts). memberMessage(e) once those are MemberErrors.
      const ours = [t("errors:api.photoNotUploaded"), t("errors:api.tryAgain")];
      const fallback = t("errors:lib.profilePhoto.thatDidnTWorkTry");
      const words = ownErrorWords(e, ours, fallback);
      // Anything not ours is unexpected: reported without personal data (the error only, never the photo).
      if (words === fallback) reportError(e);
      toast(words, "error");
    } finally {
      setBusy(false);
    }
  };
  const take = async () => {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) return toast(t("errors:lib.profilePhoto.allowTheCameraInSettings"), "error");
    const shot = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.9, cameraType: ImagePicker.CameraType.front });
    if (!shot.canceled && shot.assets[0]) await save(shot.assets[0].uri);
  };
  const choose = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.9, exif: false });
    if (!picked.canceled && picked.assets[0]) await save(picked.assets[0].uri);
  };
  const remove = async () => {
    setBusy(true);
    try {
      client.setQueryData(queryKeys.profile(uid), await removeProfilePhoto(db));
      toast(t("screens:lib.profilePhoto.photoRemoved"));
    } catch {
      toast(t("errors:lib.profilePhoto.couldNotRemoveItCheck"), "error");
    } finally {
      setBusy(false);
    }
  };
  /** Take, choose or remove: an action sheet on iOS, an alert on Android. */
  const options = () => {
    if (!canPhoto) return Alert.alert(t("screens:lib.profilePhoto.profilePhotos"), t("screens:lib.profilePhoto.photosCanBeAddedFrom", { PHOTOS_MIN_AGE }));
    const has = !!profile?.avatar_path;
    const choices = [t("screens:lib.profilePhoto.takePhoto"), t("screens:lib.profilePhoto.chooseFromLibrary"), ...(has ? [t("screens:lib.profilePhoto.removePhoto")] : []), t("screens:lib.choose.cancel")];
    const run = (i: number) => {
      if (i === 0) void take();
      if (i === 1) void choose();
      if (has && i === 2) void remove();
    };
    if (Platform.OS === "ios") return ActionSheetIOS.showActionSheetWithOptions({ options: choices, cancelButtonIndex: choices.length - 1, ...(has ? { destructiveButtonIndex: 2 } : {}) }, run);
    Alert.alert(t("screens:lib.profilePhoto.profilePhoto"), undefined, choices.slice(0, -1).map((text, i) => ({ text, onPress: () => run(i) })).concat({ text: t("screens:lib.profilePhoto.cancel"), onPress: () => undefined }));
  };
  return { busy, options };
}
